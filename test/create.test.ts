// Making explainers as a person does, end to end: a project with no session, the "+ New" form, the draft, and what the
// agent of the session started for it writes; then a change, and another format made from it.
import assert from "node:assert/strict";
import { afterEach } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { callAnswer, type OpenedPage, openPage, owner, TEST_MODEL_PROVIDER } from "@earendil-works/pi-roam/v1/testing";
import { button, chromium, click, shot, shows } from "./browser.ts";
import { projectWith } from "./place.ts";
import { ROOT } from "./stage.ts";
import { shortTools } from "./tools.ts";

let p: OpenedPage | undefined;
afterEach(async () => {
	await p?.close(context);
	p = undefined;
});

/** A turn's script, which finds the explainers as an agent finds them: `pages`, the newest last. */
const turn = (code: string) =>
	callAnswer("codemode", {
		code: `${shortTools} const pages = (await tools.pi__things__workspace__things({ kind: "goodrnd__explainer__page" })).map((row) => row.thing).sort(); ${code}`,
	});

chromium("a brief becomes a book, changes, and becomes a one-pager", { timeout: 180_000 }, async () => {
	p = await openPage(
		{ plugins: [ROOT, TEST_MODEL_PROVIDER], as: owner, viewport: { width: 1200, height: 900, phone: false } },
		context,
	);
	const { browser, server } = p;
	// Every session's agent starts at the script's first answer.
	const project = await projectWith(server, [
		turn(
			`const page = pages.at(-1); const { brief } = (await status({ page })).draft;
			const text = brief.from === undefined ? brief.topic : "From " + (await read({ page: brief.from })).markdown.length;
			const kind = brief.format === "book" ? "" : "\\nkind: " + brief.format;
			await write({ page, markdown: "---\\ntitle: Written" + kind + "\\ncolophon: c\\n---\\n# One\\n" + text });`,
		),
		"Wrote it.",
		turn('await edit({ page: pages[0], edits: [{ old: "# One", new: "# Shorter" }] });'),
		"Changed it.",
	]);
	await p.open(`/at/w/${project}/settings`);
	await click(browser, "New here");
	const row = `[...document.querySelectorAll("button, [role=option]")].find((b) => b.textContent.trim().startsWith("Explainer"))`;
	await shows(browser, row);
	await browser.evaluate(`${row}.click()`);
	await shows(browser, 'document.querySelector("[data-explainer-topic]")');
	await browser.type("[data-explainer-topic]", "How sign-in works. All of it.");
	await shot(browser, "form");
	await click(browser, "Make");

	// Its Settings show, not its page: the agent is asked all the same.
	await shows(browser, "/[/]t[/][^/]+[/]settings/.test(location.pathname)");
	const page = String(await browser.evaluate("location.pathname"))
		.split("/t/")[1]!
		.split("/")[0];
	await p.open(`/at/w/${project}/t/${page}`);
	await shows(browser, 'document.querySelector("[data-explainer-view=book]")');
	await shows(browser, button("Open the session"));
	await shows(browser, 'document.body.innerText.includes("Version 1")');
	await shot(browser, "written");

	const desk = 'document.querySelector("[data-explainer-desk]")?.dataset.explainerDesk';
	const first = await browser.evaluate(desk);
	await browser.type("[data-explainer-change]", "Shorter, please");
	await click(browser, "Send");
	await shows(browser, 'document.body.innerText.includes("Version 2")');

	assert.equal(await browser.evaluate(desk), first);

	await click(browser, "Turn into…");
	await shows(browser, 'document.querySelector("[data-explainer-turn]")');
	assert.equal(await browser.evaluate('document.querySelector("[data-explainer-format=book]")'), null);
	await click(browser, "Create");
	await shows(browser, 'document.querySelector("[data-explainer-view=onepager]")');
	await shot(browser, "turned");

	// The second explainer got a session of its own; both changes of the first went to the one it had.
	const second = await browser.evaluate(desk);
	assert.ok(first && second && first !== second);
	assert.deepEqual(server.errors, []);
	assert.deepEqual(server.pageErrors, []);
});
