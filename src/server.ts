// The explainer kind on the server: its rows, its renders, and the routes of its sandboxed frame and its files.
import { readFileSync } from "node:fs";
import { open, readFile } from "node:fs/promises";
import { pluginFile } from "@earendil-works/chord/plugins";
import {
	type Ctx,
	checkValue,
	contribute,
	defineFacet,
	type FacetHost,
	forbidden,
	invalid,
	isChordError,
	NO_TIME,
	type PiRoamPrincipal,
	type Reference,
	reportError,
	untilAborted,
	uuidv7,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import {
	Http,
	type HttpRequest,
	type HttpResponse,
	ServerRuntime,
	thingServer,
} from "@earendil-works/pi-roam/v1/server";
import { SignIns } from "@earendil-works/pi-roam/v1/server/sign-in";
import { type Edits, PageId, PageKind, type VersionRow, type Written } from "./contract.ts";
import { messages } from "./messages.ts";
import { FILE_PATH, FRAME_PATH, HTML_FILE, pathOf, RENDERED_FILE } from "./own.ts";
import { built, lessonPage, outlineOf, type Styles } from "./pages.ts";
import { explainerPlugin } from "./plugin.ts";
import { renderedPath, runRenders } from "./render.ts";
import { begun, changeAsked, Starter, said, serveStarter } from "./said.ts";
import { PagesStore, serveStore } from "./store.ts";

const NO_VERSION: VersionRow = { version: 1, format: "book", writtenAt: NO_TIME, concepts: [] };
const PICTURE_MAX = 6 * 1024 * 1024;

let sheets: Styles | undefined;
/** The design's stylesheets, read once from the plugin's folder. */
const styles = (): Styles => {
	sheets ??= {
		book: readFileSync(pluginFile("book.css"), "utf8"),
		onepager: readFileSync(pluginFile("onepager.css"), "utf8"),
	};
	return sheets;
};

const noFile = () => invalid("args", "explainer: no such file", { message: messages.message("noFile") });

export default defineFacet((host) => {
	serveStore(host);
	serveStarter(host);
	thingServer(host, PageKind, {
		implement: ({ thing: page, workspace, self }) => {
			const store = self.get(PagesStore, {});
			const runtime = self.registry(ServerRuntime);
			const versions = self.liveQuery(store.versions.ofPage, { page }, { first: 1 });
			const renders = self.liveQuery(store.renders.ofPage, { page }, { first: 1 });
			const lessons = self.liveQuery(store.lessons.ofPage, { page }, { first: 500 });
			const done = self.liveQuery(store.done.ofPage, { page }, { first: 500 });
			const drafts = self.liveQuery(store.drafts.ofPage, { page }, { first: 1 });
			const desks = self.liveQuery(store.desks.ofPage, { page }, { first: 1 });
			const at = () => ({ runtime: runtime.value, store, workspace, page });
			const newestNow = async (ctx: Ctx<PiRoamPrincipal>) =>
				(await store.versions.ofPage.page({ page }, 1, ctx)).items[0]?.version ?? 0;
			const write = async (after: number, markdown: string, ctx: Ctx<PiRoamPrincipal>): Promise<Written> => {
				const { format, notes, concepts } = built(markdown, styles());
				return { version: await store.write({ page, after, markdown, format, concepts }, ctx), format, notes };
			};
			return {
				newest: () =>
					self.derive(
						[versions, drafts],
						([written, asked]) =>
							written.rows[0] ?? { ...NO_VERSION, format: asked.rows[0]?.brief.format ?? NO_VERSION.format },
					),
				draft: () =>
					self.derive([versions, drafts], ([written, { rows }]) => {
						const row = rows[0];
						return row === undefined
							? null
							: { brief: row.brief, asked: row.asked, written: written.rows.length > 0 };
					}),
				desk: () => self.derive([desks], ([{ rows }]) => rows[0]?.desk ?? null),
				begin: ({ again }, ctx) => begun(at(), again, ctx),
				ask: ({ text, requestId }, ctx) => changeAsked(at(), text, requestId, ctx),
				render: () => self.derive([renders], ([{ rows }]) => rows[0] ?? null),
				course: () =>
					self.derive([lessons, done], ([taught, finished]) => ({
						lessons: taught.rows,
						done: finished.rows.map(({ concept }) => concept),
					})),
				frame: async ({ version, lesson }, ctx) => {
					if (lesson !== undefined) await store.lesson({ page, lesson }, ctx);
					const name =
						lesson !== undefined
							? `l${lesson}`
							: `v${(await store.read({ page, ...(version === undefined ? {} : { version }) }, ctx)).version}`;
					return { url: await signedUrl(pathOf(FRAME_PATH, workspace, page, name), "once", ctx) };
				},
				file: async ({ name }, ctx) => {
					if (!HTML_FILE.test(name) && !RENDERED_FILE.test(name)) throw noFile();
					return { url: await signedUrl(pathOf(FILE_PATH, workspace, page, name), "day", ctx) };
				},
				say: (saying, ctx) =>
					said(
						at(),
						saying,
						async (by) => {
							if (saying.kind !== "answer") return;
							if (saying.lesson === undefined || saying.text.trim() === "")
								throw invalid("args", "explainer: an answer names its lesson and says something");
							await store.answer({ page, lesson: saying.lesson, text: saying.text, by }, ctx);
						},
						ctx,
					),
				readVersion: async ({ version }, ctx) => {
					const row = await store.read({ page, ...(version === undefined ? {} : { version }) }, ctx);
					return { version: row.version, markdown: row.markdown };
				},
				outline: async (_args, ctx) => {
					const { format, markdown } = await store.read({ page }, ctx);
					if (format !== "walkthrough")
						throw invalid("args", "explainer: not a walkthrough", {
							message: messages.message("notWalkthrough"),
						});
					const finished = new Set(
						(await store.done.ofPage.page({ page }, 500, ctx)).items.map((row) => row.concept),
					);
					const { concepts, ...outline } = outlineOf(markdown);
					return {
						...outline,
						concepts: concepts.map((concept) => ({ ...concept, done: finished.has(concept.id) ? "yes" : "no" })),
						lessons: (await store.lessons.ofPage.page({ page }, 500, ctx)).items,
					};
				},
				picture: async ({ name }, ctx) => {
					const now = await store.run({ page }, ctx);
					if (now === null) throw noFile();
					const bytes = await readFile(renderedPath(runtime.value.dataDir, page, now.run, name)).catch(
						() => undefined,
					);
					if (bytes === undefined) throw noFile();
					if (bytes.length > PICTURE_MAX) throw invalid("args", "explainer: the picture is too large to read");
					return { dataUrl: `data:image/png;base64,${bytes.toString("base64")}` };
				},
				writeVersion: async ({ markdown }, ctx) => write(await newestNow(ctx), markdown, ctx),
				edit: async ({ edits }, ctx) => {
					const now = await store.read({ page }, ctx);
					return write(now.version, edited(now.markdown, edits), ctx);
				},
				startRender: (_args, ctx) => {
					const asker = ctx.principal?.kind === "worker" ? { session: ctx.principal.session } : {};
					return store.queue({ page, run: uuidv7(), ...asker }, ctx);
				},
				renderQuietly: (_args, ctx) => store.queue({ page, run: uuidv7() }, ctx),
				tellRender: (_args, ctx) => {
					if (ctx.principal?.kind !== "worker") throw forbidden("explainer: only a session's agents are told");
					return store.tell({ page, session: ctx.principal.session }, ctx);
				},
				teach: async ({ concept, markdown, question }, ctx) => {
					lessonPage(markdown, 1, styles());
					return store.teach({ page, concept, markdown, ...(question === undefined ? {} : { question }) }, ctx);
				},
				grade: (args, ctx) => store.grade({ page, ...args }, ctx),
				finish: (args, ctx) => store.finish({ page, ...args }, ctx),
				startOver: (ctx) => store.startOver({ page }, ctx),
			};
		},
		making: async ({ thing: page, input: { markdown, brief }, by }, ctx) => {
			const store = await ctx.get(PagesStore, {});
			if (markdown !== undefined) {
				const { format, concepts } = built(markdown, styles());
				await store.write({ page, after: 0, markdown, format, concepts }, ctx);
			} else if (brief !== undefined) {
				await store.draft({ page, brief, maker: by.kind === "person" ? by.person : "" }, ctx);
			} else {
				throw invalid("args", "explainer: give its Markdown or a brief", {
					message: messages.message("makeMissing"),
				});
			}
		},
		made: async ({ thing: page, workspace, input: { brief }, by }, ctx) => {
			if (brief === undefined || by.kind !== "person") return;
			try {
				await (await ctx.get(Starter, {})).start({ page, workspace, person: by.person }, ctx);
			} catch (error) {
				ctx.abortSignal?.throwIfAborted();
				// The draft says that no agent was asked, and its page asks again as the person, showing them why not.
				reportError("explainer: a new explainer's agent was not asked", error);
			}
		},
		deleted: async (page, ctx) => {
			await (await ctx.get(PagesStore, {})).clear({ page }, ctx);
		},
	});
	serveRoutes(host);
});

function edited(markdown: string, edits: Edits): string {
	let text = markdown;
	for (const { old, new: replacement } of edits) {
		const at = text.indexOf(old);
		if (at < 0 || text.indexOf(old, at + 1) >= 0) {
			const times = at < 0 ? "not" : "more than once";
			throw invalid("args", `explainer: ${times} in the explainer: ${JSON.stringify(old.slice(0, 80))}`, {
				message: messages.message("editRefused"),
			});
		}
		text = text.slice(0, at) + replacement + text.slice(at + old.length);
	}
	return text;
}

/** `path` signed in as the calling person's sign-in: a frame and a video element carry no token of their own. */
async function signedUrl(path: string, lasts: "once" | "day", ctx: Ctx<PiRoamPrincipal>): Promise<string> {
	const principal = ctx.principal;
	if (principal?.kind !== "person" || principal.signIn === undefined)
		throw forbidden("explainer: needs a person's sign-in", { message: messages.message("noSignIn") });
	return (await (await ctx.get(SignIns, {})).urlToken({ signIn: principal.signIn, path, lasts }, ctx)).url;
}

/**
 * The frame's policy: inline code and https resources, as a book may load a library, in an origin of its own that
 * reaches nothing of the Pi. A copy of HTML widgets' rules.
 */
const FRAME_CSP = [
	"default-src 'none'",
	"script-src 'unsafe-inline' 'unsafe-eval' https:",
	"style-src 'unsafe-inline' https:",
	"img-src data: blob: https:",
	"font-src data: https:",
	"media-src data: blob: https:",
	"connect-src https:",
	"frame-src 'none'",
	"object-src 'none'",
	"base-uri 'none'",
	"form-action 'none'",
	"sandbox allow-scripts",
].join("; ");

function frameHeaders(framer: string | undefined): Readonly<Record<string, string>> {
	if (framer !== undefined) return { "Content-Security-Policy": `${FRAME_CSP}; frame-ancestors 'self' ${framer}` };
	return { "Content-Security-Policy": `${FRAME_CSP}; frame-ancestors 'self'`, "X-Frame-Options": "SAMEORIGIN" };
}

function serveRoutes(host: FacetHost<PiRoamPrincipal>): void {
	contribute(host, explainerPlugin.id("routes"), (self) => {
		const runtime = self.registry(ServerRuntime);
		self.contribute(Http, {
			csp: { "frame-src": ["'self'"], "media-src": ["'self'"] },
			routes: {
				[`GET ${FRAME_PATH}/:workspace/:page/:name`]: {
					handler: (request, ctx) => admitted(request, ctx, (page, name) => framed(request, page, name, ctx)),
				},
				[`GET ${FILE_PATH}/:workspace/:page/:name`]: {
					handler: (request, ctx) =>
						admitted(request, ctx, (page, name) => filed(page, name, runtime.value.dataDir, ctx)),
				},
			},
		});
		runRenders(self, runtime);
	});
}

/** Answers with `answer` when the request's person may read the page it names. */
async function admitted(
	request: HttpRequest,
	ctx: Ctx,
	answer: (page: PageId, name: string) => Promise<HttpResponse>,
): Promise<HttpResponse> {
	const { workspace, page, name } = request.params;
	if (checkValue(WorkspaceId, workspace) !== undefined || checkValue(PageId, page) !== undefined || name === undefined)
		return { kind: "error", status: 400 };
	let held: Reference<typeof PageKind.contract> | undefined;
	try {
		// Checked against their schemas just above.
		held = await ctx.get(PageKind.contract, { workspace: workspace as WorkspaceId, thing: page as PageId });
		if (held.frame === undefined) return { kind: "error", status: 403 };
		return await answer(page as PageId, name);
	} catch (error) {
		if (isChordError(error) && error.code === "forbidden") return { kind: "error", status: 403 };
		if (isChordError(error) && error.code === "invalid") return { kind: "error", status: 404 };
		throw error;
	} finally {
		held?.release();
	}
}

async function framed(request: HttpRequest, page: PageId, name: string, ctx: Ctx): Promise<HttpResponse> {
	const asked = /^([vl])([1-9][0-9]{0,8})$/.exec(name);
	if (asked === null) return { kind: "error", status: 400 };
	const number = Number(asked[2]);
	const store = await ctx.get(PagesStore, {});
	const body =
		asked[1] === "l"
			? lessonPage((await store.lesson({ page, lesson: number }, ctx)).markdown, number, styles())
			: built((await store.read({ page, version: number }, ctx)).markdown, styles()).html;
	return { kind: "html", body, headers: frameHeaders(request.framer) };
}

async function filed(page: PageId, name: string, dataDir: string, ctx: Ctx): Promise<HttpResponse> {
	const store = await ctx.get(PagesStore, {});
	const html = HTML_FILE.exec(name);
	if (html !== null) {
		const { markdown } = await store.read({ page, version: Number(html[1]) }, ctx);
		const bytes = Buffer.from(built(markdown, styles()).html);
		return {
			kind: "bytes",
			mime: "text/html",
			size: bytes.length,
			download: "explainer.html",
			read: async (offset, length) => bytes.subarray(offset, offset + length),
		};
	}
	const now = RENDERED_FILE.test(name) ? await store.run({ page }, ctx) : null;
	if (now === null) return { kind: "error", status: 404 };
	const file = await open(renderedPath(dataDir, page, now.run, name)).catch(() => undefined);
	if (file === undefined) return { kind: "error", status: 404 };
	// Closed at the request's end, a disconnect included.
	void untilAborted(ctx).finally(() => file.close());
	const { size } = await file.stat();
	return {
		kind: "bytes",
		mime: MIMES[name.slice(name.lastIndexOf(".") + 1)] ?? "application/octet-stream",
		size,
		ranges: true,
		download: name,
		read: async (offset, length) => {
			const bytes = new Uint8Array(length);
			return bytes.subarray(0, (await file.read(bytes, 0, length, offset)).bytesRead);
		},
	};
}

const MIMES: Readonly<Record<string, string>> = {
	png: "image/png",
	pdf: "application/pdf",
	mp4: "video/mp4",
	vtt: "text/vtt",
};
