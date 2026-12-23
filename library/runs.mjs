// Reads the archives video.mjs leaves: a run's folder with manifest.json, trace.jsonl, its source and its assets. Runs
// may have failed, be under way or come from an older renderer, so what is missing or unknown becomes a warning, never
// an error. Nothing is written.
import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseVideo } from "../lib/storyboard.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const TEXT_MAX = 4_000;
const missing = (error) => {
	if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
	return undefined;
};
const readText = (file) => readFile(file, "utf8").catch(missing);
const string = (value) => (typeof value === "string" ? value : undefined);
const number = (value) => (Number.isFinite(value) ? value : undefined);
const object = (value) => (typeof value === "object" && value !== null && !Array.isArray(value) ? value : {});
const sha256 = (data) => createHash("sha256").update(data).digest("hex");

/** A folder's name that is one step down and no link's way out. */
export const isName = (name) => name !== "" && name !== "." && name !== ".." && !/[/\\\0]/.test(name);

async function manifestOf(folder) {
	const text = await readText(path.join(folder, "manifest.json"));
	if (text === undefined) return undefined;
	try {
		return object(JSON.parse(text));
	} catch {
		return { broken: true };
	}
}

/** The runs right below `folder`, the newest first. Folders that hold no run are left out. */
export async function listRuns(folder) {
	const names = (await readdir(folder, { withFileTypes: true }).catch(missing)) ?? [];
	const rows = await Promise.all(
		names
			.filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
			.map(async ({ name }) => {
				const manifest = await manifestOf(path.join(folder, name));
				if (manifest === undefined) return undefined;
				const first = Array.isArray(manifest.beats) ? manifest.beats.map((beat) => frameOf(beat)).find(Boolean) : undefined;
				const picture = first !== undefined && (await stat(path.join(folder, name, "assets", first)).catch(missing)) !== undefined ? first : undefined;
				return {
					name,
					title: string(manifest.title) ?? name,
					status: string(manifest.status) ?? "unknown",
					at: string(manifest.startedAt) ?? (await stat(path.join(folder, name))).mtime.toISOString(),
					seconds: number(manifest.durationSeconds),
					picture,
				};
			}),
	);
	return rows.filter((row) => row !== undefined).sort((a, b) => b.at.localeCompare(a.at));
}

/** A beat's frame by the only name the renderer gives one, so that no manifest can name another file. */
const frameOf = (beat) => /^assets\/(\d{3}\.png)$/.exec(string(object(object(beat).assets).frame) ?? "")?.[1];

/** One run, whole. `undefined` when there is none. */
export async function readRun(folder) {
	const manifest = await manifestOf(folder);
	if (manifest === undefined) return undefined;
	const warnings = [];
	if (manifest.broken) warnings.push("manifest.json cannot be read.");
	else if (manifest.formatVersion !== 1) warnings.push(`This run's format, ${JSON.stringify(manifest.formatVersion)}, is not known here; some of it may be missing.`);
	const markdown = await readText(path.join(folder, "source.md"));
	if (markdown === undefined) warnings.push("The storyboard, source.md, is missing.");
	const has = async (file) => ((await stat(path.join(folder, file)).catch(missing))?.size ?? 0) > 0;
	const beats = await Promise.all(
		(Array.isArray(manifest.beats) ? manifest.beats : []).map(object).map(async (beat, index) => {
			const frame = frameOf(beat);
			return {
				id: string(beat.id) ?? String(index).padStart(3, "0"),
				title: string(beat.title) ?? "",
				narration: string(beat.narration) ?? "",
				status: string(beat.status) ?? "unknown",
				start: number(beat.startSeconds),
				seconds: number(beat.durationSeconds),
				hold: number(beat.hold),
				frame: frame !== undefined && (await has(`assets/${frame}`)) ? frame : undefined,
			};
		}),
	);
	const { steps, bad } = stepsOf((await readText(path.join(folder, "trace.jsonl"))) ?? "");
	if (bad > 0) warnings.push(`${bad} ${bad === 1 ? "line" : "lines"} of trace.jsonl cannot be read.`);
	const status = string(manifest.status) ?? "unknown";
	const video = await has("video.mp4");
	if (status === "completed" && !video) warnings.push("The video, video.mp4, is missing.");
	return {
		title: string(manifest.title) ?? path.basename(folder),
		status,
		error: string(manifest.error)?.trim().slice(-TEXT_MAX),
		startedAt: string(manifest.startedAt),
		finishedAt: string(manifest.finishedAt),
		seconds: number(manifest.durationSeconds),
		voice: voiceOf(object(manifest.settings)),
		tools: Object.fromEntries(Object.entries(object(manifest.tools)).filter(([, version]) => typeof version === "string")),
		changed: await changedSince(object(manifest.renderer)),
		markdown,
		video,
		captions: await has("captions.vtt"),
		beats,
		steps,
		recipe: recipeOf(folder, markdown, object(manifest.settings)),
		warnings,
	};
}

/** The voice a run spoke with; the first runs only noted the macOS voice's name. */
function voiceOf(settings) {
	const tts = object(settings.tts);
	const provider = string(tts.provider) ?? (string(settings.voice) ? "say" : undefined);
	if (provider === undefined) return undefined;
	return { provider, name: string(tts.voice) ?? string(settings.voice) ?? "", rate: number(tts.rate) ?? number(settings.wordsPerMinute), speed: number(tts.speed) ?? 1 };
}

/** The renderer's files that are not what they were for the run. */
async function changedSince(renderer) {
	const files = Object.entries(renderer).filter(([file, hash]) => typeof hash === "string" && /^(lib\/)?(vendor\/)?[\w-]+\.(mjs|css)$/.test(file.replace("lib/vendor/", "lib/")));
	const now = await Promise.all(files.map(async ([file, hash]) => ((await readFile(path.join(ROOT, file)).then(sha256, () => undefined)) === hash ? undefined : file)));
	return now.filter((file) => file !== undefined);
}

/**
 * The commands of a run in order, each with the stage it belongs to: "setup", "speech", "measure", "frame", "encode" or
 * "assembly", and its beat. The trace does not name them, so they are inferred from the commands; one that fits none is
 * "other". A command without an end was cut short, or is running.
 */
export function stepsOf(trace) {
	const steps = [];
	let bad = 0;
	let beat;
	let open;
	for (const line of trace.split("\n")) {
		if (line.trim() === "") continue;
		let event;
		try {
			event = object(JSON.parse(line));
		} catch {
			bad++;
			continue;
		}
		if (event.event === "command.started") {
			const args = Array.isArray(event.args) ? event.args.map(String) : [];
			const tool = path.basename(string(event.command) ?? "");
			const { stage, starts } = stageOf(tool, args);
			if (starts) beat = (beat ?? -1) + 1;
			open = { tool, stage, beat: stage === "setup" || stage === "assembly" ? undefined : beat, command: [tool, ...args].join(" ").slice(0, TEXT_MAX), at: string(event.at), status: "unfinished" };
			steps.push(open);
		} else if (event.event === "command.completed" || event.event === "command.failed") {
			// Commands run one after another, so an end belongs to the last start.
			if (open === undefined) continue;
			open.ms = number(event.elapsedMs);
			open.status = event.event === "command.completed" ? "done" : "failed";
			if (open.status === "failed") open.error = (string(event.stderr) || string(event.error) || "").trim().slice(-TEXT_MAX);
			open = undefined;
		} else if (typeof event.event === "string" && !event.event.startsWith("run.")) {
			steps.push({ tool: "", stage: "other", command: line.slice(0, TEXT_MAX), at: string(event.at), status: "done" });
		}
	}
	return { steps, bad };
}

function stageOf(tool, args) {
	if (args.length === 1 && /^-?-(version|productVersion)$/.test(args[0])) return { stage: "setup" };
	if (tool === "sw_vers" || (tool === "say" && args.includes("?"))) return { stage: "setup" };
	if (tool === "say" || tool === "curl") return { stage: "speech", starts: true };
	if (tool === "ffprobe") return { stage: "measure" };
	if (/chrom/i.test(tool)) return { stage: "frame" };
	if (tool === "ffmpeg") return { stage: args.includes("concat") ? "assembly" : "encode" };
	return { stage: "other" };
}

const quoted = (text) => (/^[\w@%+=:,./-]+$/.test(text) ? text : `'${text.replaceAll("'", "'\\''")}'`);

/** A command that renders the run's storyboard again beside it, with the voice it had, and what to know before. */
function recipeOf(folder, markdown, settings) {
	if (markdown === undefined) return { notes: ["Without its storyboard this run cannot be rendered again."] };
	const had = voiceOf(settings);
	const notes = [];
	let voice;
	try {
		voice = parseVideo(markdown).tts;
	} catch (error) {
		return { notes: [`The storyboard does not build any more: ${error.message}`] };
	}
	let before = "";
	if (had === undefined) notes.push("The run did not note its voice, so the new one may sound different.");
	else {
		if (had.provider === "say" && voice.provider !== "say") {
			// The voice a Mac falls back to without a key.
			before = "env -u MISTRAL_API_KEY ";
			voice = { ...voice, provider: "say", voice: "Samantha" };
		}
		const front = [
			["tts-provider", had.provider, voice.provider],
			["tts-voice", had.name, voice.voice],
			["tts-speed", had.speed, voice.speed],
			...(had.provider === "say" && had.rate !== undefined ? [["tts-rate", had.rate, voice.rate]] : []),
		].filter(([, was, is]) => was !== is);
		if (front.length > 0) notes.push(`The storyboard would speak differently now. Copy it, set ${front.map(([key, was]) => `${key}: ${was}`).join(", ")} in its front matter, and render the copy.`);
		notes.push(had.provider === "say" ? "Needs macOS, for its voice." : "Needs MISTRAL_API_KEY. The narration goes to Mistral's speech API, which costs money.");
	}
	notes.push("Needs Chrome, ffmpeg and ffprobe. The storyboard's own HTML runs in Chrome, so render only what you trust.");
	const command = `${before}node ${quoted(path.join(ROOT, "video.mjs"))} ${quoted(path.join(folder, "source.md"))} -o ${quoted(`${folder}-again`)}`;
	return { command, notes };
}
