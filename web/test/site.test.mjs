// The gallery's examples, the playground's starters and the docs' snippets go through the repository's own builder.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { build } from "../../build.mjs";
import { formatOf } from "../../lib/explainer.mjs";
import { parseVideo } from "../../lib/storyboard.mjs";
import { EXAMPLES } from "../gallery.mjs";
import { preview } from "../src/preview.ts";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const styles = { book: read("../../book.css"), onepager: read("../../onepager.css") };

test("every example has its files, its picture and the format it says", () => {
	assert.equal(new Set(EXAMPLES.map(({ id }) => id)).size, EXAMPLES.length);
	for (const { id, format, source, files, video, captions } of EXAMPLES) {
		const markdown = read(`../../examples/${source}`);
		// A video's storyboard needs no kind on the command line.
		if (format === "video") assert.ok(parseVideo(markdown).scenes.length > 0, id);
		else assert.equal(formatOf(markdown), format, id);
		for (const file of [video, captions, files && `${files}.png`, files && `${files}.pdf`].filter(Boolean)) {
			assert.ok(existsSync(new URL(`../../examples/${file}`, import.meta.url)), file);
		}
		assert.ok(existsSync(new URL(`../src/shots/${id}.png`, import.meta.url)), `the picture of ${id}`);
	}
});

test("the playground builds every starter, sealed", () => {
	for (const format of ["book", "onepager", "walkthrough", "video"]) {
		const { format: built, html, notes } = preview(read(`../src/starters/${format}.md`), styles);
		assert.equal(built, format);
		assert.match(html, /^<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'/i);
		assert.ok(notes.every((note) => !/budget|no colophon/.test(note)), notes.join("\n"));
	}
	const course = preview(read("../src/starters/walkthrough.md"), styles).html;
	assert.ok(!course.includes("which a reader never sees") && !course.includes("Still in the page"));
});

test("the playground says what is wrong", () => {
	assert.throws(() => preview("# A\n:::nope\nx\n:::\n", styles), /unknown directive :::nope/);
	assert.throws(() => preview("# A\n:::flow\nbox a", styles), /not closed/);
});

test("the playground's frame has no way to the site", () => {
	const source = read("../src/ui/Playground.tsx");
	assert.match(source, /sandbox="allow-scripts"/);
	assert.doesNotMatch(source, /allow-same-origin|dangerouslySetInnerHTML|innerHTML/);
});

test("the docs' snippets build, and their links lead somewhere", () => {
	const folder = new URL("../src/content/docs/", import.meta.url);
	const pages = readdirSync(folder);
	const snippet = (page) => read(`../src/content/docs/${page}`).match(/```markdown\n([\s\S]*?)\n```/)[1];
	assert.match(build(snippet("books.md")), /Saving a note/);
	assert.equal(parseVideo(snippet("videos.md")).scenes.length, 2);
	for (const page of pages) {
		for (const [, link] of read(`../src/content/docs/${page}`).matchAll(/\]\((?!https?:)([^)]+)\)/g)) {
			const doc = /^\/docs\/([a-z-]+)\/$/.exec(link)?.[1];
			assert.ok(doc ? pages.includes(`${doc}.md`) : ["/playground/", "/gallery/"].includes(link), `${page}: ${link}`);
		}
	}
});
