import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { isName, listRuns, readRun, stepsOf } from "./runs.mjs";

const SOURCE = "---\ntitle: Hi\ntts-provider: say\n---\n# One\nText\n:::narration\nHello.\n:::\n";
const event = (event, rest = {}) => JSON.stringify({ at: "2026-01-01T00:00:00Z", event, ...rest });
const ran = (command, args, end = { event: "command.completed", elapsedMs: 100 }) => [event("command.started", { command, args }), ...(end === null ? [] : [event(end.event, end)])];
const TRACE = [
	event("run.started"),
	...ran("ffmpeg", ["-version"]),
	...ran("say", ["-v", "?"]),
	...ran("say", ["-v", "Samantha", "-o", "a/000.aiff", "--", "Hello."]),
	...ran("ffprobe", ["a/000.aiff"]),
	...ran("/Applications/Google Chrome", ["--headless"]),
	...ran("ffmpeg", ["-i", "a/000.png"]),
	...ran("curl", ["https://api.mistral.ai/"], { event: "command.failed", elapsedMs: 7, stderr: "500" }),
];

function stage(t) {
	const folder = mkdtempSync(path.join(tmpdir(), "explainer-runs-"));
	t.after(() => rmSync(folder, { recursive: true, force: true }));
	const run = (name, manifest, { source = SOURCE, trace = TRACE.join("\n") } = {}) => {
		mkdirSync(path.join(folder, name, "assets"), { recursive: true });
		if (manifest !== undefined) writeFileSync(path.join(folder, name, "manifest.json"), typeof manifest === "string" ? manifest : JSON.stringify(manifest));
		if (source !== undefined && source !== null) writeFileSync(path.join(folder, name, "source.md"), source);
		if (trace !== undefined) writeFileSync(path.join(folder, name, "trace.jsonl"), trace);
		return path.join(folder, name);
	};
	return { folder, run };
}

const MANIFEST = { formatVersion: 1, status: "completed", title: "Hi", startedAt: "2026-01-02T00:00:00Z", finishedAt: "2026-01-02T00:00:09Z", durationSeconds: 3, settings: { tts: { provider: "say", voice: "Samantha", rate: 155, speed: 1 } }, renderer: { "video.mjs": "old", "../etc/passwd": "x" }, beats: [{ id: "000", title: "One", narration: "Hello.", status: "completed", startSeconds: 0, durationSeconds: 3, assets: { frame: "assets/000.png" } }] };

test("commands find their stage and beat, and what was cut short or failed shows", () => {
	const { steps, bad } = stepsOf([...TRACE, "{broken", event("gpu.warmed"), ...ran("say", ["-o", "x", "--", "x"], null)].join("\n"));
	assert.deepEqual(steps.map(({ stage, beat, status }) => [stage, beat, status]), [
		["setup", undefined, "done"],
		["setup", undefined, "done"],
		["speech", 0, "done"],
		["measure", 0, "done"],
		["frame", 0, "done"],
		["encode", 0, "done"],
		["speech", 1, "failed"],
		["other", undefined, "done"],
		["speech", 2, "unfinished"],
	]);
	assert.equal(steps[6].error, "500");
	assert.equal(bad, 1);
});

test("runs are listed newest first, and folders that are none are left out", async (t) => {
	const { folder, run } = stage(t);
	run("old", { ...MANIFEST, startedAt: "2026-01-01T00:00:00Z" });
	run("new", MANIFEST);
	run("bad", "{", {});
	run("loop", undefined);
	writeFileSync(path.join(folder, "new", "assets", "000.png"), "png");
	const rows = await listRuns(folder);
	assert.deepEqual(rows.map(({ name, status, picture }) => [name, status, picture]), [["bad", "unknown", undefined], ["new", "completed", "000.png"], ["old", "completed", undefined]]);
	assert.deepEqual(await listRuns(path.join(folder, "nowhere")), []);
});

test("a run reads whole, and its folder stays as it was", async (t) => {
	const { run } = stage(t);
	const folder = run("one", MANIFEST);
	writeFileSync(path.join(folder, "assets", "000.png"), "png");
	writeFileSync(path.join(folder, "video.mp4"), "mp4");
	const before = readdirSync(folder, { recursive: true });
	const read = await readRun(folder);
	assert.deepEqual([read.status, read.seconds, read.video, read.captions, read.beats[0].frame], ["completed", 3, true, false, "000.png"]);
	assert.deepEqual(read.changed, ["video.mjs"]);
	assert.deepEqual(read.warnings, []);
	assert.deepEqual(readdirSync(folder, { recursive: true }), before);
});

test("missing files and unknown formats are warnings", async (t) => {
	const { run } = stage(t);
	const { warnings, recipe } = await readRun(run("a", { ...MANIFEST, formatVersion: 9 }, { source: null, trace: "{\n" }));
	assert.deepEqual(warnings.length, 4, warnings.join("\n"));
	assert.equal(recipe.command, undefined);
	assert.match((await readRun(run("b", "nonsense"))).warnings.join(), /manifest\.json cannot be read/);
	assert.equal((await readRun(run("c", { beats: [null, 3, { assets: { frame: "../../secret.png" } }], settings: [], tools: 4 }))).beats[2].frame, undefined);
	assert.equal(await readRun(run("d", undefined)), undefined);
});

test("the recipe keeps the voice, quotes the path and never writes over the run", async (t) => {
	const { folder, run } = stage(t);
	const odd = run("it's $(here)", MANIFEST);
	const { recipe } = await readRun(odd);
	assert.ok(recipe.command.includes(`'${path.join(folder, "it'\\''s $(here)", "source.md")}'`), recipe.command);
	assert.ok(recipe.command.endsWith(`-o '${path.join(folder, "it'\\''s $(here)-again")}'`));
	// The storyboard asks for Mistral, but the Mac's voice spoke, as there was no key.
	const fell = await readRun(run("fell", MANIFEST, { source: SOURCE.replace("tts-provider: say\n", "") }));
	assert.match(fell.recipe.command, /^env -u MISTRAL_API_KEY node /);
	const other = await readRun(run("other", { ...MANIFEST, settings: { tts: { provider: "mistral", voice: "someone", speed: 1.4 } } }));
	assert.match(other.recipe.notes[0], /tts-provider: mistral, tts-voice: someone, tts-speed: 1\.4/);
	assert.match((await readRun(run("mute", { ...MANIFEST, settings: {} }))).recipe.notes[0], /did not note its voice/);
});

test("a run's name is one step down", () => {
	for (const name of ["", ".", "..", "a/b", "a\\b", "a\0"]) assert.equal(isName(name), false);
	assert.equal(isName("20261029 it's"), true);
});
