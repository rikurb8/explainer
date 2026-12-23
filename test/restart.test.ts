// The server stops in the middle of a render: its browser is killed, the render says it was interrupted and can be
// started again, and one that waited behind it runs after the start.
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { owner, TEST_MODEL_PROVIDER, type TestServer, testServer } from "@earendil-works/pi-roam/v1/testing";
import { type PageId, PageKind, type Render } from "../src/contract.ts";
import { pageIn, sessionWith } from "./place.ts";
import { ROOT } from "./stage.ts";

const BRIEF = "---\ntitle: T\nkind: onepager\ncolophon: c\n---\n# One\nHello.\n";
const chrome = process.env.CHROME_PATH;
let folder: string;
let t: TestServer;
beforeEach(async () => {
	folder = mkdtempSync(join(tmpdir(), "explainer-restart-"));
	t = await testServer({ plugins: [ROOT, TEST_MODEL_PROVIDER] }, context);
});
afterEach(async () => {
	useChrome(chrome);
	await t?.close(context);
	rmSync(folder, { recursive: true, force: true });
});

/** The browser the renders start from now on. */
function useChrome(path: string | undefined): void {
	if (path === undefined) delete process.env.CHROME_PATH;
	else process.env.CHROME_PATH = path;
}

async function waited<T>(what: string, probe: () => T | undefined | Promise<T | undefined>): Promise<T> {
	for (let i = 0; i < 300; i++) {
		const value = await probe();
		if (value !== undefined) return value;
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
	return assert.fail(`never: ${what}`);
}

const alive = (pid: number) => {
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
};

it("a render cut by a restart fails, starts again, and holds up none behind it", { timeout: 120_000 }, async () => {
	const { workspace } = await sessionWith(t, []);
	const cut = await pageIn(t, workspace, BRIEF);
	const behind = await pageIn(t, workspace, BRIEF);
	const start = async (page: PageId) =>
		(await t.client(await owner(t, context), context)).root(
			async (ctx) => (await ctx.get(PageKind.contract, { workspace, thing: page })).startRender!({}, ctx),
			context,
		);
	/** The render once it ended, which must be as `status` says. */
	const settled = async (page: PageId, status: Render["status"]) => {
		const now = await waited(status, async () => {
			const render = await renderOf(workspace, page);
			return render?.status === "done" || render?.status === "failed" ? render : undefined;
		});
		assert.equal(now.status, status, now.detail);
		return now;
	};

	const pidFile = join(folder, "pid");
	const hanging = join(folder, "chrome");
	writeFileSync(hanging, `#!/bin/sh\necho $$ > '${pidFile}'\nexec sleep 300\n`);
	chmodSync(hanging, 0o755);
	useChrome(hanging);
	await start(cut);
	const pid = await waited("the browser started", () => {
		const text = existsSync(pidFile) ? readFileSync(pidFile, "utf8") : "";
		return text.endsWith("\n") ? Number(text) : undefined;
	});
	await start(behind);
	assert.equal((await renderOf(workspace, cut))?.status, "running");
	assert.equal((await renderOf(workspace, behind))?.status, "queued");
	assert.ok(alive(pid));

	useChrome(chrome);
	t = await t.restart(context);
	await waited("the browser is gone", () => (alive(pid) ? undefined : true));
	const interrupted = await settled(cut, "failed");
	assert.match(interrupted.detail, /interrupted/);
	assert.deepEqual(interrupted.files, []);
	await settled(behind, "done");

	await start(cut);
	assert.deepEqual(
		(await settled(cut, "done")).files.map(({ name }) => name),
		["page.png", "page.pdf"],
	);
	// The cut render's half-made files went with the next one.
	await waited("one render's files", () =>
		readdirSync(join(t.dataDir, "goodrnd.explainer", encodeURIComponent(cut))).length === 1 ? true : undefined,
	);
	assert.deepEqual(t.errors, []);
});

async function renderOf(workspace: WorkspaceId, page: PageId): Promise<Render | null | undefined> {
	return (await t.client(await owner(t, context), context)).root(
		async (ctx) => (await ctx.get(PageKind.contract, { workspace, thing: page })).render?.value,
		context,
	);
}
