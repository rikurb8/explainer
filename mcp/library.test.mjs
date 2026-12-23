import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { CHROME } from "../lib/onepager-check.mjs";
import { idOf, Library } from "./library.mjs";

function stage(t) {
	const root = mkdtempSync(path.join(tmpdir(), "explainer-library-"));
	const sources = path.join(root, "project");
	mkdirSync(sources);
	const library = new Library({ folder: path.join(root, "library"), sources });
	t.after(() => {
		library.close();
		rmSync(root, { recursive: true, force: true });
	});
	return { root, sources, library, at: (...parts) => path.join(root, "library", ...parts) };
}

const book = (title, body = "Text.") => `---\ntitle: ${title}\n---\n# One\n${body}\n`;
const brief = (title, body = "Text.") => `---\ntitle: ${title}\nkind: onepager\ncolophon: c\n---\n# One\n${body}\n`;

test("ids come from titles", () => {
	assert.equal(idOf("Yön äänet: a guide!"), "yon-aanet-a-guide");
	assert.equal(idOf("夜"), "explainer");
	assert.equal(idOf(undefined), "explainer");
});

test("every version is kept, as plain files", async (t) => {
	const { library, at } = stage(t);
	const first = await library.write({ markdown: book("Coming Back") });
	assert.deepEqual([first.id, first.version, first.format], ["coming-back", 1, "book"]);
	assert.equal((await library.write({ markdown: book("Coming Back") })).id, "coming-back-2");

	const second = await library.edit({ id: first.id, edits: [{ old: "Text.", new: "More text." }] });
	assert.equal(second.version, 2);
	assert.match(readFileSync(second.page, "utf8"), /More text\./);
	assert.equal(readFileSync(second.source, "utf8"), readFileSync(at("coming-back", "versions", "2.md"), "utf8"));
	assert.match((await library.read(first.id, 1)).markdown, /\nText\./);
	await assert.rejects(library.read(first.id, 9), /no version 9; its newest is 2/);

	// The same text again is no new version.
	assert.equal((await library.write({ id: first.id, markdown: readFileSync(second.source, "utf8") })).version, 2);
	assert.deepEqual((await library.list()).map(({ id, version, format }) => [id, version, format]), [["coming-back", 2, "book"], ["coming-back-2", 1, "book"]]);
});

test("what doesn't build or apply changes nothing", async (t) => {
	const { library, at } = stage(t);
	await assert.rejects(library.write({ markdown: "# A\n:::nope\nx\n:::\n" }), /unknown directive :::nope/);
	await assert.rejects(library.write({ markdown: "---\nkind: song\n---\n# A\n" }), /unknown "song"/);
	assert.equal(existsSync(at()), false);
	const { id } = await library.write({ markdown: book("A", "again again") });
	await assert.rejects(library.edit({ id, edits: [{ old: "again", new: "x" }] }), /more than once/);
	await assert.rejects(library.edit({ id, edits: [{ old: "never", new: "x" }] }), /not in the explainer/);
	await assert.rejects(library.write({ id, markdown: "# A\n:::nope\nx\n:::\n" }), /nope/);
	assert.deepEqual(readdirSync(at(id, "versions")), ["1.md"]);
	await assert.rejects(library.write({ id: "missing", markdown: book("A") }), /no explainer missing/);
	for (const bad of ["../a", "a/b", "", ".lock"]) await assert.rejects(library.read(bad), /not an explainer's id/);
});

test("an edit by hand becomes a version of its own", async (t) => {
	const { library, at } = stage(t);
	const { id, source, page } = await library.write({ markdown: book("A") });
	writeFileSync(source, book("A", "By hand."));
	assert.deepEqual(await library.read(id), { id, version: 2, markdown: book("A", "By hand.") });
	assert.match(readFileSync(page, "utf8"), /By hand\./);
	writeFileSync(source, "# A\n:::nope\nx\n:::\n");
	assert.match((await library.read(id)).problem, /edited by hand, does not build: unknown directive/);
	assert.match(readFileSync(page, "utf8"), /By hand\./);
	assert.equal((await library.write({ id, markdown: book("A", "Fixed.") })).version, 4);
	assert.match(readFileSync(at(id, "versions", "3.md"), "utf8"), /nope/);
});

test("changes from two servers at once are all kept", async (t) => {
	const { library, sources } = stage(t);
	const other = new Library({ folder: library.folder, sources });
	const { id } = await library.write({ markdown: book("A", "start") });
	const edits = Array.from({ length: 12 }, (_, n) => (n % 2 ? library : other).edit({ id, edits: [{ old: "start", new: `start ${n}` }] }));
	const versions = (await Promise.all(edits)).map(({ version }) => version).sort((a, b) => a - b);
	assert.deepEqual(versions, Array.from({ length: 12 }, (_, n) => n + 2));
	const { markdown } = await library.read(id);
	for (let n = 0; n < 12; n++) assert.match(markdown, new RegExp(` ${n}\\b`));
});

test("the lock of a server that died is taken over", async (t) => {
	const { library, at } = stage(t);
	const { id } = await library.write({ markdown: book("A") });
	mkdirSync(at(id, ".lock"));
	const old = new Date(Date.now() - 120_000);
	utimesSync(at(id, ".lock"), old, old);
	assert.equal((await library.read(id)).version, 1);
});

test("a walkthrough bundles files of the project and no others", async (t) => {
	const { root, library, sources } = stage(t);
	const course = (source) => `---\ntitle: Course\nkind: walkthrough\nsources:\n  - ${source}\n---\n# First\nNotes.\n:::check\n1. Why?\n+++ answers\n1. So.\n:::\n`;
	writeFileSync(path.join(sources, "a.md"), "from the project");
	writeFileSync(path.join(root, "private.md"), "private");
	symlinkSync(path.join(root, "private.md"), path.join(sources, "link.md"));
	const { page, notes } = await library.write({ markdown: course("a.md") });
	assert.match(readFileSync(page, "utf8"), /from the project/);
	assert.match(notes[0], /1 concepts, 1 check questions, 1 source files/);
	for (const outside of ["../private.md", path.join(root, "private.md"), "link.md"]) {
		await assert.rejects(library.write({ markdown: course(outside) }), /is outside/);
	}
	const homeless = new Library({ folder: library.folder, sources: "/" });
	await assert.rejects(homeless.write({ markdown: course("a.md") }), /--sources <project folder>/);
});

test("a render ends, is not repeated, and says why it failed", { skip: !existsSync(CHROME) && "Chrome not installed" }, async (t) => {
	const { library, at } = stage(t);
	await assert.rejects(library.render((await library.write({ markdown: book("B") })).id), /only one-pagers and videos/);
	const { id } = await library.write({ markdown: brief("A") });
	await assert.rejects(library.look(id, "page.png"), /no render yet/);
	const wait = 60_000;
	const done = await library.render(id, { wait });
	assert.equal(done.status, "done", done.detail);
	assert.deepEqual(done.files.map(({ name }) => name), ["page.png", "page.pdf"]);
	assert.ok(done.files.every((file) => existsSync(file.path)));
	const started = Date.now();
	assert.deepEqual(await library.render(id, { wait }), done);
	assert.ok(Date.now() - started < 1_000);
	assert.equal(Buffer.from((await library.look(id, "page.png")).data, "base64").subarray(1, 4).toString(), "PNG");
	await assert.rejects(library.look(id, "../page.png"), /a picture is/);

	await library.edit({ id, edits: [{ old: "Text.", new: "A long sentence that keeps going. ".repeat(400) }] });
	const failed = await library.render(id, { wait });
	assert.equal(failed.status, "failed");
	assert.match(failed.detail, /does not fit the page: "One"/);
	assert.equal((await library.look(id, "page.png")).version, 2);
	assert.deepEqual(readdirSync(at(id, "render")), ["v2"]);
});

test("a render whose server died has failed, and starts anew", { skip: !existsSync(CHROME) && "Chrome not installed" }, async (t) => {
	const { library, at } = stage(t);
	const { id } = await library.write({ markdown: brief("A") });
	mkdirSync(at(id, "render", "v1"), { recursive: true });
	// No process has this number: it is over every platform's highest.
	writeFileSync(at(id, "render", "v1", "status.json"), JSON.stringify({ status: "running", detail: "", files: [], server: 2 ** 30, at: new Date().toISOString() }));
	assert.equal((await library.render(id, { wait: 60_000 })).status, "done");
});
