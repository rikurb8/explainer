// Renders: the CLI (build.mjs, video.mjs) in a process of its own, as both block for the whole render. One at a time,
// oldest first. The process is sealed (lib/seal.mjs): what agents write opens in Chrome from file:// and must not show
// this machine's files.
import { spawn } from "node:child_process";
import { mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import { delimiter, join } from "node:path";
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
import type { PageId, Render } from "./contract.ts";
import { RENDERED_FILE } from "./own.ts";
import { explainerPlugin } from "./plugin.ts";
import { type Job, PagesStore, pageFolder } from "./store.ts";

const RENDER_MS = 20 * 60_000;
/** Where ffmpeg usually is when the Pi started without a login shell's PATH. */
const TOOLS = ["/opt/homebrew/bin", "/usr/local/bin"];

/** Where a render's file is: a video's in its archive, a beat's frame in the archive's assets. */
export function renderedPath(dataDir: string, page: PageId, run: string, name: string): string {
	const folder = join(pageFolder(dataDir, page), run);
	if (name.startsWith("page.")) return join(folder, name);
	return /^\d/.test(name) ? join(folder, "video", "assets", name) : join(folder, "video", name);
}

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
	const folder = join(pageFolder(runtime.dataDir, page), run);
	let status: Render["status"] = "done";
	let detail: string;
	try {
		await mkdir(folder, { recursive: true, mode: 0o700 });
		await writeFile(join(folder, "source.md"), job.markdown);
		const args =
			job.format === "video"
				? [pluginFile("video.mjs"), "source.md", "-o", "video"]
				: [pluginFile("build.mjs"), "source.md", "-o", "page.html"];
		detail = await program(args, folder, ctx.abortSignal, (line) => {
			store.rendered({ page, run, status: "running", detail: line, files: [] }, ctx).catch(() => {});
		});
	} catch (error) {
		if (ctx.abortSignal?.aborted === true) throw error;
		status = "failed";
		detail = error instanceof Error ? error.message : String(error);
	}
	// A page that does not fit still leaves its picture, which shows why.
	const files = await filesOf(runtime.dataDir, page, run, job.format === "video");
	// The folder's path is this machine's, not the reader's.
	detail = detail.replaceAll(folder, "").trim().slice(-4_000);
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

async function filesOf(dataDir: string, page: PageId, run: string, video: boolean): Promise<Render["files"]> {
	const names = video ? ["video.mp4", "captions.vtt"] : ["page.png", "page.pdf"];
	const files: Render["files"] = [];
	for (const name of names.filter((one) => RENDERED_FILE.test(one))) {
		const found = await stat(renderedPath(dataDir, page, run, name)).catch(() => undefined);
		if (found !== undefined && found.size > 0) files.push({ name, bytes: found.size });
	}
	return files;
}

/** Runs the CLI with `args` in `cwd`, telling each line; answers what it printed, rejects with what it said. */
function program(
	args: readonly string[],
	cwd: string,
	signal: AbortSignal | undefined,
	line: (text: string) => void,
): Promise<string> {
	return new Promise((resolve, reject) => {
		const child = spawn(process.execPath, args, {
			cwd,
			env: {
				...process.env,
				PATH: [process.env.PATH ?? "", ...TOOLS].join(delimiter),
				NODE_OPTIONS: "",
				EXPLAINER_SEALED: "1",
			},
			stdio: ["ignore", "pipe", "pipe"],
			// A group of its own: Chrome and ffmpeg end with it.
			detached: true,
		});
		let output = "";
		let late = false;
		const kill = () => {
			try {
				if (child.pid !== undefined) process.kill(-child.pid, "SIGKILL");
			} catch {
				// Gone already.
			}
		};
		const timer = setTimeout(() => {
			late = true;
			kill();
		}, RENDER_MS);
		signal?.addEventListener("abort", kill, { once: true });
		const heard = (chunk: string) => {
			output = (output + chunk).slice(-16_000);
		};
		child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
			heard(chunk);
			const last = chunk.trim().split("\n").at(-1);
			if (last) line(last.slice(0, 200));
		});
		child.stderr.setEncoding("utf8").on("data", heard);
		child.on("error", reject);
		child.on("close", (code) => {
			clearTimeout(timer);
			signal?.removeEventListener("abort", kill);
			if (code === 0) resolve(output);
			else reject(new Error(late ? "The render took longer than 20 minutes." : output || `exit ${code}`));
		});
		if (signal?.aborted === true) kill();
	});
}
