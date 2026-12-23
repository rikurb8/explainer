// Renders, by lib/files.mjs. One at a time, oldest first.
import { readdir, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pluginFile } from "@earendil-works/chord/plugins";
import {
	type Ctx,
	type PiRoamPrincipal,
	type Reference,
	reportError,
	type SessionId,
	type Static,
	type StoreSelf,
	until,
} from "@earendil-works/pi-roam/v1";
import type { ServerRuntime } from "@earendil-works/pi-roam/v1/server";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import { renderedFiles, renderFiles } from "../lib/files.mjs";
import type { Render } from "./contract.ts";
import { explainerPlugin } from "./plugin.ts";
import { type Job, PagesStore, pageFolder, runFolder } from "./store.ts";

/** Runs the queued renders for as long as the server's object lives. */
export function runRenders(self: StoreSelf<PiRoamPrincipal>, runtime: { readonly value: ServerRuntime }): void {
	const store = self.get(PagesStore, {});
	const queued = self.liveQuery(store.queued.all, {}, { first: 1 });
	self.onLive(async (ctx) => {
		await store.interrupted({ detail: "The render was interrupted. Start it again." }, ctx);
		while (ctx.abortSignal?.aborted !== true) {
			const { rows } = await until(queued, (now) => now.rows.length > 0, ctx);
			const job = await store.take({ page: rows[0]!.page }, ctx);
			// The row just taken may still show for a moment.
			if (job === null) await new Promise((resolve) => setTimeout(resolve, 50));
			else await rendered(job, store, runtime.value, ctx as Ctx<PiRoamPrincipal>);
		}
	});
}

async function rendered(
	job: Static<typeof Job>,
	store: Reference<typeof PagesStore>,
	runtime: ServerRuntime,
	ctx: Ctx<PiRoamPrincipal>,
): Promise<void> {
	const { page, run } = job;
	const folder = runFolder(runtime.dataDir, page, run);
	let status: Render["status"] = "done";
	let detail: string;
	try {
		detail = await renderFiles({
			cli: dirname(pluginFile("build.mjs")),
			format: job.format,
			markdown: job.markdown,
			folder,
			signal: ctx.abortSignal,
			line: (text) => {
				store.rendered({ page, run, status: "running", detail: text, files: [] }, ctx).catch(() => {});
			},
		});
	} catch (error) {
		if (ctx.abortSignal?.aborted === true) throw error;
		status = "failed";
		detail = error instanceof Error ? error.message : String(error);
	}
	// A page that does not fit still leaves its picture, which shows why.
	const files = await renderedFiles(folder, job.format);
	const ended = await store.rendered({ page, run, status, detail, files }, ctx);
	if (ended === null) {
		await rm(folder, { recursive: true, force: true });
		return;
	}
	for (const old of await readdir(pageFolder(runtime.dataDir, page)))
		if (old !== run) await rm(join(pageFolder(runtime.dataDir, page), old), { recursive: true, force: true });
	if (ended.session !== undefined) await told(ended.session, job, status, detail, files, runtime, ctx);
}

/** Tells the agents that asked for the render how it ended; a render nobody hears of is still shown on the page. */
async function told(
	session: SessionId,
	{ page, run, version }: Static<typeof Job>,
	status: Render["status"],
	detail: string,
	files: Render["files"],
	runtime: ServerRuntime,
	ctx: Ctx<PiRoamPrincipal>,
): Promise<void> {
	const names = files.map(({ name }) => name).join(", ");
	try {
		await runtime.host.root(
			async (root) =>
				(await root.get(SessionControl, { session })).send(
					{
						text: `The render of explainer ${page} version ${version} ${status === "done" ? "is done" : "failed"}.\n${detail}\nFiles: ${names || "none"}`,
						author: { kind: "plugin", plugin: explainerPlugin.name, name: "Explainer" },
						requestId: `render:${run}`,
						whenBusy: "followUp",
					},
					root,
				),
			ctx,
		);
	} catch (error) {
		reportError("explainer: a render's end was not told", error);
	}
}
