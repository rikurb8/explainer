// A walkthrough end to end: what a person presses and types in the browser reaches the session's own agent, in its own
// worker process, and what that agent teaches and grades shows on the page. Only the model's words are scripted, and
// nothing but the page's messages ever starts the agent.
import assert from "node:assert/strict";
import { afterEach } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import { callAnswer, type OpenedPage, openPage, owner, TEST_MODEL_PROVIDER } from "@earendil-works/pi-roam/v1/testing";
import { chromium, click, shot, shows } from "./browser.ts";
import { pageIn, sessionWith } from "./place.ts";
import { ROOT } from "./stage.ts";
import { shortTools } from "./tools.ts";

const COURSE = `---
title: Coming Back
kind: walkthrough
subtitle: A course
---
:::intro
What this is about.
:::
# First {#first}
Notes.
:::check
1. Why?
+++ answers
1. Because.
:::
# Second {#second}
More.
`;

/** A turn's script: the page is found as an agent finds it, since the script is set before the page exists. */
const turn = (code: string) =>
	callAnswer("codemode", {
		code: `${shortTools} const page = (await tools.pi__things__workspace__things({ kind: "goodrnd__explainer__page" }))[0].thing; ${code}`,
	});

let p: OpenedPage | undefined;
afterEach(async () => {
	await p?.close(context);
	p = undefined;
});

chromium("start, lesson, answer, verdict, next lesson", { timeout: 120_000 }, async () => {
	p = await openPage(
		{ plugins: [ROOT, TEST_MODEL_PROVIDER], as: owner, viewport: { width: 1200, height: 900, phone: false } },
		context,
	);
	const { browser, server } = p;
	const { workspace, session } = await sessionWith(server, [
		turn(
			'const { concepts } = await outline({ page }); await teach({ page, concept: concepts[0].id, markdown: "A **lesson**.", question: concepts[0].checks[0].question });',
		),
		"Taught the first.",
		turn(
			'const { course } = await status({ page }); await grade({ page, lesson: 1, verdict: "correct", feedback: "You said: " + course.lessons[0].answer }); await finish({ page, concept: "first" }); await teach({ page, concept: "second", markdown: "Another." });',
		),
		"Graded it.",
	]);
	const page = await pageIn(server, workspace, COURSE);
	const answers = () =>
		server.host.root(
			async (ctx) => (await (await ctx.get(SessionControl, { session })).answer({ entries: 50 }, ctx)).answers,
			context,
		);

	await p.open(`/at/w/${workspace}/t/${page}`);
	await shows(browser, 'document.querySelector("[data-explainer-frame]")');
	await shot(browser, "walkthrough");
	await click(browser, "Start");
	await shows(browser, 'document.body.innerText.includes("Lesson 1 of 1")');
	await shows(browser, 'document.body.innerText.includes("Why?")');

	await browser.type("[data-explainer-reply]", "Because it is.");
	await click(browser, "Send");
	await shows(browser, 'document.body.innerText.includes("Lesson 2 of 2")');
	await shows(browser, 'document.body.innerText.includes("1 of 2 concepts done")');
	await browser.evaluate(`document.querySelector('[aria-label="Previous lesson"]').click()`);
	await shows(browser, 'document.querySelector("[data-explainer-verdict=correct]")');
	await shows(browser, 'document.body.innerText.includes("You said: Because it is.")');
	await shot(browser, "graded");

	// The agent took both as the reader's own messages.
	let told = await answers();
	for (let i = 0; i < 50 && told.length < 2; i++) {
		await new Promise((resolve) => setTimeout(resolve, 100));
		told = await answers();
	}
	assert.deepEqual(told.map(({ text }) => text).sort(), ["Graded it.", "Taught the first."]);
	for (const { author } of told) assert.deepEqual(author, { kind: "person", person: p.as.person, name: p.as.name });
	assert.deepEqual(server.errors, []);
});
