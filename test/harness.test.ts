// The whole plugin on a real server: an agent makes, renders and tutors through its tools; a page that goes takes its
// files along.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import {
	TEST_MODEL_PROVIDER,
	type TestHarness,
	type TestServer,
	testHarness,
	testServer,
} from "@earendil-works/pi-roam/v1/testing";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-roam/v1/worker";
import { ROOT } from "./stage.ts";
import { shortTools } from "./tools.ts";

let t: TestServer;
let h: TestHarness;
beforeEach(async () => {
	t = await testServer({ plugins: [ROOT, TEST_MODEL_PROVIDER] }, context);
	h = await testHarness(t, { plugins: [ROOT] }, context);
});
afterEach(async () => {
	try {
		await h?.close(context);
	} finally {
		await t?.close(context);
	}
});

/** Runs `code` as the agent; answers what it returned, or the error it threw as text. */
async function script(code: string): Promise<string> {
	h.respond([
		fauxAssistantMessage([fauxToolCall("codemode", { code: `${shortTools} ${code}` })], {
			stopReason: "toolUse",
		}),
		fauxAssistantMessage([fauxText("Done.")]),
	]);
	assert.equal((await h.ask("Go.", context)).status, "done");
	return h.results().at(-1)!.text;
}
const json = (text: string) => JSON.parse(text.slice(text.indexOf("{")));

it("makes, edits and refuses what doesn't build", { timeout: 120_000 }, async () => {
	const made = json(
		await script(
			'const { page } = await make({ name: "B", markdown: "# One\\nHello." }); const e = await edit({ page, edits: [{ old: "Hello", new: "Bye" }] }); return { page, e, r: await read({ page }), guide: (await guide({ topic: "format" })).match(/^# .*/gm).slice(0, 2) };',
		),
	);
	assert.deepEqual(made.e, { version: 2, format: "book", notes: [] });
	assert.equal(made.r.markdown, "# One\nBye.");
	assert.deepEqual(made.guide, ["# Explainer", "# The Markdown"]);
	assert.match(
		await script(`return await write({ page: ${JSON.stringify(made.page)}, markdown: "# A\\n:::nope\\n:::" });`),
		/unknown directive :::nope/,
	);
});

it("renders a one-pager on the server, and removes its files with it", { timeout: 120_000 }, async () => {
	const { page, render } = json(
		await script(
			'const { page } = await make({ name: "P", markdown: "---\\ntitle: T\\nkind: onepager\\ncolophon: c\\n---\\n# One\\nHello." }); return { page, render: await render({ page }) };',
		),
	);
	assert.equal(render.status, "done", render.detail);
	assert.deepEqual(
		render.files.map(({ name }: { name: string }) => name),
		["page.png", "page.pdf"],
	);
	assert.ok(!render.detail.includes(t.dataDir));
	const picture = json(
		await script(
			`const { dataUrl } = await look({ page: ${JSON.stringify(page)}, name: "page.png" }); return { head: dataUrl.slice(0, 26) };`,
		),
	);
	assert.equal(picture.head, "data:image/png;base64,iVBO");
	const folder = join(t.dataDir, "goodrnd.explainer", encodeURIComponent(page));
	assert.ok(existsSync(folder));
	await script(`await tools.pi__things__workspace__remove({ thing: ${JSON.stringify(page)} }); return {};`);
	for (let i = 0; existsSync(folder) && i < 50; i++) await new Promise((resolve) => setTimeout(resolve, 100));
	assert.ok(!existsSync(folder));
});

it("tutors: teaches, refuses a grade without an answer, finishes a concept", { timeout: 120_000 }, async () => {
	const course =
		"---\\ntitle: T\\nkind: walkthrough\\n---\\n# First {#first}\\nNotes.\\n:::check\\n1. Why?\\n+++ answers\\n1. Because.\\n:::\\n";
	const { page, outlined } = json(
		await script(
			`const { page } = await make({ name: "W", markdown: "${course}" }); const outlined = await outline({ page }); await teach({ page, concept: "first", markdown: "Hi", question: "Why?" }); await finish({ page, concept: "first" }); return { page, outlined };`,
		),
	);
	assert.deepEqual(outlined.concepts[0].checks, [{ question: "Why?", answer: "Because." }]);
	const id = JSON.stringify(page);
	const { course: now } = json(await script(`return await status({ page: ${id} });`));
	assert.deepEqual(now, { lessons: [{ lesson: 1, concept: "first", question: "Why?" }], done: ["first"] });
	assert.match(
		await script(`return await grade({ page: ${id}, lesson: 1, verdict: "correct", feedback: "x" });`),
		/no answer yet/,
	);
	assert.match(
		await script(`return await teach({ page: ${id}, concept: "nope", markdown: "x" });`),
		/no concept nope/,
	);
});
