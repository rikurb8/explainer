// Who hears of a render's end: agents that waited for it have its answer and get no message, those that stopped waiting
// get one.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { type Ctx, BACKGROUND_CONTEXT as context, type PiRoamPrincipal, until } from "@earendil-works/pi-roam/v1";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import { TEST_MODEL_PROVIDER, type TestServer, testServer } from "@earendil-works/pi-roam/v1/testing";
import { PageKind } from "../src/contract.ts";
import { explainerPlugin } from "../src/plugin.ts";
import { pageIn, sessionWith } from "./place.ts";
import { ROOT } from "./stage.ts";

let t: TestServer;
beforeEach(async () => {
	t = await testServer({ plugins: [ROOT, TEST_MODEL_PROVIDER] }, context);
});
afterEach(() => t?.close(context));

it("tells only the agents that stopped waiting, once", { timeout: 60_000 }, async () => {
	const { workspace, session } = await sessionWith(t, ["Heard."]);
	const page = await pageIn(t, workspace, "---\ntitle: T\nkind: onepager\ncolophon: c\n---\n# One\nHello.\n");
	const agents = await t.client({ kind: "worker", session }, context);
	const heard = () =>
		t.host.root(
			async (ctx) => (await (await ctx.get(SessionControl, { session })).answer({ entries: 20 }, ctx)).answers,
			context,
		);
	const render = (told: boolean) =>
		agents.root(async (ctx: Ctx<PiRoamPrincipal>) => {
			const held = await ctx.get(PageKind.contract, { workspace, thing: page });
			const { at } = await held.renderQuietly!({}, ctx);
			if (told) assert.notEqual((await held.tellRender!({}, ctx))?.status, "done");
			await until(held.render!, (now) => now?.at === at && now.status === "done", ctx);
			// Asked for after the end, it is only answered.
			if (!told) assert.equal((await held.tellRender!({}, ctx))?.status, "done");
		}, context);

	await render(false);
	await new Promise((resolve) => setTimeout(resolve, 1_000));
	assert.deepEqual(await heard(), []);

	await render(true);
	let answers = await heard();
	for (let i = 0; i < 100 && answers.length === 0; i++) {
		await new Promise((resolve) => setTimeout(resolve, 100));
		answers = await heard();
	}
	assert.deepEqual(
		answers.map(({ text, author }) => [text, author]),
		[["Heard.", { kind: "plugin", plugin: explainerPlugin.name, name: "Explainer" }]],
	);
});
