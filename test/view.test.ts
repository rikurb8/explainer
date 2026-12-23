// The view in a browser: a book in its frame, a video rendered and played.
import { afterEach, beforeEach } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import {
	type OpenedPage,
	openPage,
	owner,
	TEST_MODEL_PROVIDER,
	type TestHarness,
	testHarness,
} from "@earendil-works/pi-roam/v1/testing";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-roam/v1/worker";
import { button, chromium, click, shot, shows } from "./browser.ts";
import { ROOT } from "./stage.ts";
import { shortTools } from "./tools.ts";

let p: OpenedPage;
let h: TestHarness;
beforeEach(async () => {
	if (process.env.CHROMIUM_BIN === undefined) return;
	p = await openPage(
		{ plugins: [ROOT, TEST_MODEL_PROVIDER], as: owner, viewport: { width: 1200, height: 900, phone: false } },
		context,
	);
	h = await testHarness(p.server, { plugins: [ROOT] }, context);
});
afterEach(async () => {
	try {
		await h?.close(context);
	} finally {
		await p?.close(context);
	}
});

const calls = (code: string) => [
	fauxAssistantMessage([fauxToolCall("codemode", { code: `${shortTools} ${code}` })], { stopReason: "toolUse" }),
	fauxAssistantMessage([fauxText("Done.")]),
];
async function make(markdown: string): Promise<string> {
	h.respond(calls(`return await make({ name: "Shown", markdown: ${JSON.stringify(markdown)} });`));
	await h.ask("Go.", context);
	const { text } = h.results().at(-1)!;
	const { page } = JSON.parse(text.slice(text.indexOf("{")));
	await p.open(`/at/w/${h.workspace}/t/${page}`);
	return page;
}
chromium("shows a book in its frame", { timeout: 120_000 }, async () => {
	await make(
		'---\ntitle: A Small Book\nkicker: Test\n---\n# One\nHello there.\n\n:::flow animate | A figure\nrow\nbox a "A"\nbox b "B"\narrow a -> b "go"\n:::\n',
	);
	await shows(p.browser, 'document.querySelector("[data-explainer-frame]")');
	await shows(p.browser, button("Download HTML"));
	await shot(p.browser, "book");
});

chromium("renders a video and plays it", { timeout: 120_000, skip: process.platform !== "darwin" }, async () => {
	await make(
		"---\ntitle: V\nkind: video\ntts-provider: say\npause: 0.1\n---\n# A\n:::flash\nMarkdown in\nVideo out\n:::\n:::narration\nHi there.\n:::\n",
	);
	await shows(p.browser, 'document.querySelector("[data-explainer-frame]")');
	await shot(p.browser, "storyboard");
	await click(p.browser, "Render video");
	await shows(p.browser, 'document.querySelector("video[data-explainer-video]")?.duration > 0.5');
	await shot(p.browser, "video");
});
