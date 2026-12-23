// The explainers' rows: versions, the newest render of each, a walkthrough's lessons and finished concepts. It checks
// no caller: the things layer admits them.
import { rm } from "node:fs/promises";
import { join } from "node:path";
import {
	arr,
	bool,
	EpochMs,
	epochNow,
	eq,
	type FacetHost,
	int,
	invalid,
	json,
	method,
	nul,
	obj,
	opt,
	type PiRoamPrincipal,
	queries,
	query,
	SessionId,
	str,
	type Tx,
	union,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { ServerRuntime } from "@earendil-works/pi-roam/v1/server";
import {
	Brief,
	Concept,
	Format,
	Lesson,
	PageId,
	Render,
	RenderFiles,
	RenderStatus,
	Verdict,
	Version,
	VersionRow,
} from "./contract.ts";
import { messages } from "./messages.ts";
import { explainerPlugin } from "./plugin.ts";

/** A render to run: its page, version and Markdown, its folder's name. */
export const Job = obj({
	page: PageId,
	version: Version,
	format: Format,
	markdown: str(),
	run: str(),
});

/** Where a page's renders are, each in a folder of its own. */
export const pageFolder = (dataDir: string, page: PageId) =>
	join(dataDir, explainerPlugin.name, encodeURIComponent(page));
/** Where render `run` of a page is. */
export const runFolder = (dataDir: string, page: PageId, run: string) => join(pageFolder(dataDir, page), run);

const LessonText = obj({ markdown: str() });
const ofPage = obj({ page: PageId });

export const PagesStore = explainerPlugin.local("store", {
	version: 3,
	params: {},
	members: {
		versions: queries(VersionRow, { ofPage }),
		renders: queries(Render, { ofPage }),
		queued: queries(obj({ page: PageId }), { all: obj({}) }),
		lessons: queries(Lesson, { ofPage }),
		done: queries(obj({ concept: str() }), { ofPage }),
		drafts: queries(obj({ brief: Brief, asked: bool(), maker: str() }), { ofPage }),
		desks: queries(obj({ desk: WorkspaceId }), { ofPage }),
		/** Keeps a new page's brief and who made it (`""`: no person). */
		draft: method(obj({ page: PageId, brief: Brief, maker: str() })),
		/** Notes that an agent was asked to write the draft. */
		asked: method(ofPage),
		/** Keeps the session that writes the page. */
		seat: method(obj({ page: PageId, desk: WorkspaceId })),
		/** Writes the version after `after`; refused when another was written meanwhile. */
		write: method(
			obj({ page: PageId, after: int({ min: 0 }), markdown: str(), format: Format, concepts: arr(Concept) }),
			Version,
		),
		read: method(
			obj({ page: PageId, version: opt(Version) }),
			obj({ version: Version, format: Format, markdown: str() }),
		),
		queue: method(obj({ page: PageId, run: str(), session: opt(SessionId) }), Render),
		/** Takes a queued render to run it; `null` when it is gone. */
		take: method(ofPage, union([Job, nul()])),
		/** Says how render `run` stands; `null` when the page is gone or renders anew, else whom to tell of its end. */
		rendered: method(
			obj({ page: PageId, run: str(), status: RenderStatus, detail: str(), files: RenderFiles }),
			union([obj({ session: opt(SessionId) }), nul()]),
		),
		/** Has `session` told of the end of the render under way; answers the render, whose end is known once it ended. */
		tell: method(obj({ page: PageId, session: SessionId }), union([Render, nul()])),
		/** The folder of the newest render, `null` for none. */
		run: method(ofPage, union([obj({ run: str(), files: RenderFiles }), nul()])),
		/** Fails the renders a stopped server left running. */
		interrupted: method(obj({ detail: str() })),
		teach: method(
			obj({ page: PageId, concept: str(), markdown: str(), question: opt(str()) }),
			obj({ lesson: int({ min: 1 }) }),
		),
		lesson: method(obj({ page: PageId, lesson: int() }), LessonText),
		answer: method(obj({ page: PageId, lesson: int(), text: str(), by: str() })),
		grade: method(obj({ page: PageId, lesson: int(), verdict: Verdict, feedback: str() })),
		finish: method(obj({ page: PageId, concept: str() })),
		startOver: method(ofPage),
		/** Removes all of a page, its rendered files too. Safe to repeat. */
		clear: method(ofPage),
	},
});

const Versions = explainerPlugin.table("versions", {
	version: 1,
	columns: {
		page: PageId,
		version: int(),
		format: str<Format>(),
		markdown: str(),
		concepts: json(arr(Concept), { version: 1 }),
		writtenAt: EpochMs,
	},
	key: ["page", "version"],
});

const Renders = explainerPlugin.table("renders", {
	version: 1,
	columns: {
		page: PageId,
		run: str(),
		version: int(),
		status: str<RenderStatus>(),
		detail: str(),
		files: json(RenderFiles, { version: 1 }),
		at: EpochMs,
		session: opt(SessionId),
	},
	key: ["page"],
	indexes: { by_status: ["status", "at"] },
});

const Lessons = explainerPlugin.table("lessons", {
	version: 1,
	columns: { page: PageId, lesson: int(), markdown: str(), said: json(Lesson, { version: 1 }) },
	key: ["page", "lesson"],
});

const Done = explainerPlugin.table("done", {
	version: 1,
	columns: { page: PageId, concept: str() },
	key: ["page", "concept"],
});

const Drafts = explainerPlugin.table("drafts", {
	version: 1,
	columns: { page: PageId, brief: json(Brief, { version: 1 }), asked: bool(), maker: str() },
	key: ["page"],
});

const Desks = explainerPlugin.table("desks", {
	version: 1,
	columns: { page: PageId, desk: WorkspaceId },
	key: ["page"],
});

type OfPage = { page: PageId };

export function serveStore(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(PagesStore, (_params, self) => {
		const versions = self.table(Versions);
		const renders = self.table(Renders);
		const lessons = self.table(Lessons);
		const done = self.table(Done);
		const drafts = self.table(Drafts);
		const desks = self.table(Desks);
		const runtime = self.registry(ServerRuntime);
		const newestFirst = (page: PageId) =>
			query(Versions)
				.where((row) => eq(row.page, page))
				.orderBy((row) => row.version, "desc");
		const newestIn = async (tx: Tx, page: PageId) => (await tx.page(versions, newestFirst(page), 1)).items[0];
		const lessonIn = async (tx: Tx, page: PageId, lesson: number) => {
			const row = await tx.get(lessons, { page, lesson });
			if (row === undefined)
				throw invalid("args", `explainer: no lesson ${lesson}`, { message: messages.message("noLesson") });
			return row;
		};
		return {
			versions: self.queries(
				versions,
				{
					map: ({ version, format, writtenAt, concepts }) => ({ version, format, writtenAt, concepts }),
					reads: ["version", "format", "writtenAt", "concepts"],
				},
				{ ofPage: ({ page }: OfPage) => newestFirst(page) },
			),
			renders: self.queries(
				renders,
				{
					map: ({ version, status, detail, files, at }) => ({ version, status, detail, files, at }),
					reads: ["version", "status", "detail", "files", "at"],
				},
				{ ofPage: ({ page }: OfPage) => query(Renders).where((row) => eq(row.page, page)) },
			),
			queued: self.queries(
				renders,
				{ map: ({ page }) => ({ page }), reads: ["page"] },
				{
					all: (_args: Record<string, never>) =>
						query(Renders)
							.where((row) => eq(row.status, "queued"))
							.orderBy((row) => row.at, "asc"),
				},
			),
			lessons: self.queries(
				lessons,
				{ map: ({ said }) => said, reads: ["said"] },
				{
					ofPage: ({ page }: OfPage) =>
						query(Lessons)
							.where((row) => eq(row.page, page))
							.orderBy((row) => row.lesson, "asc"),
				},
			),
			done: self.queries(
				done,
				{ map: ({ concept }) => ({ concept }), reads: ["concept"] },
				{ ofPage: ({ page }: OfPage) => query(Done).where((row) => eq(row.page, page)) },
			),
			drafts: self.queries(
				drafts,
				{ map: ({ brief, asked, maker }) => ({ brief, asked, maker }), reads: ["brief", "asked", "maker"] },
				{ ofPage: ({ page }: OfPage) => query(Drafts).where((row) => eq(row.page, page)) },
			),
			desks: self.queries(
				desks,
				{ map: ({ desk }) => ({ desk }), reads: ["desk"] },
				{ ofPage: ({ page }: OfPage) => query(Desks).where((row) => eq(row.page, page)) },
			),
			draft: (row, ctx) =>
				self.tx(async (tx) => {
					tx.put(drafts, { ...row, asked: false });
					return null;
				}, ctx),
			asked: ({ page }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(drafts, { page });
					if (row !== undefined) tx.put(drafts, { ...row, asked: true });
					return null;
				}, ctx),
			seat: (row, ctx) =>
				self.tx(async (tx) => {
					tx.put(desks, row);
					return null;
				}, ctx),
			write: ({ page, after, ...row }, ctx) =>
				self.tx(async (tx) => {
					const newest = (await newestIn(tx, page))?.version ?? 0;
					if (newest !== after)
						throw invalid("args", `explainer: version ${newest} was written meanwhile; read it and try again`);
					tx.put(versions, { page, version: newest + 1, writtenAt: epochNow(), ...row });
					return newest + 1;
				}, ctx),
			read: ({ page, version }, ctx) =>
				self.tx(async (tx) => {
					const row = version === undefined ? await newestIn(tx, page) : await tx.get(versions, { page, version });
					if (row === undefined)
						throw invalid("args", `explainer: no version ${version ?? ""}`, {
							message: messages.message("noVersion"),
						});
					return { version: row.version, format: row.format, markdown: row.markdown };
				}, ctx),
			queue: ({ page, run, session }, ctx) =>
				self.tx(async (tx) => {
					const newest = await newestIn(tx, page);
					if (newest === undefined || (newest.format !== "onepager" && newest.format !== "video"))
						throw invalid("args", "explainer: only one-pagers and videos render to files", {
							message: messages.message("noRender"),
						});
					const now = await tx.get(renders, { page });
					if (now?.status === "queued" || now?.status === "running")
						throw invalid("args", "explainer: a render is under way", { message: messages.message("rendering") });
					const row = {
						version: newest.version,
						status: "queued" as const,
						detail: "",
						files: [],
						at: epochNow(),
					};
					tx.put(renders, { page, run, ...row, ...(session === undefined ? {} : { session }) });
					return row;
				}, ctx),
			take: ({ page }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(renders, { page });
					if (row?.status !== "queued") return null;
					const source = await tx.get(versions, { page, version: row.version });
					if (source === undefined) return null;
					tx.put(renders, { ...row, status: "running" });
					const { version, format, markdown } = source;
					return {
						page,
						version,
						format,
						markdown,
						run: row.run,
					};
				}, ctx),
			rendered: ({ page, run, status, detail, files }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(renders, { page });
					if (row?.run !== run) return null;
					tx.put(renders, { ...row, status, detail, files });
					return row.session === undefined ? {} : { session: row.session };
				}, ctx),
			tell: ({ page, session }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(renders, { page });
					if (row === undefined) return null;
					const { version, status, detail, files, at } = row;
					// In one step with the end's write: either this sees the end, or the end sees whom to tell.
					if (status === "queued" || status === "running") tx.put(renders, { ...row, session });
					return { version, status, detail, files, at };
				}, ctx),
			run: ({ page }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(renders, { page });
					return row === undefined ? null : { run: row.run, files: row.files };
				}, ctx),
			interrupted: ({ detail }, ctx) =>
				self.tx(async (tx) => {
					const running = query(Renders).where((row) => eq(row.status, "running"));
					for (const row of (await tx.page(renders, running, 100)).items)
						tx.put(renders, { ...row, status: "failed", detail });
					return null;
				}, ctx),
			teach: ({ page, concept, markdown, question }, ctx) =>
				self.tx(async (tx) => {
					const newest = await newestIn(tx, page);
					if (newest?.concepts.some(({ id }) => id === concept) !== true)
						throw invalid("args", `explainer: no concept ${concept}; outline lists them`, {
							message: messages.message("notWalkthrough"),
						});
					const last = query(Lessons)
						.where((row) => eq(row.page, page))
						.orderBy((row) => row.lesson, "desc");
					const lesson = ((await tx.page(lessons, last, 1)).items[0]?.lesson ?? 0) + 1;
					tx.put(lessons, {
						page,
						lesson,
						markdown,
						said: { lesson, concept, ...(question === undefined ? {} : { question }) },
					});
					return { lesson };
				}, ctx),
			lesson: ({ page, lesson }, ctx) =>
				self.tx(async (tx) => ({ markdown: (await lessonIn(tx, page, lesson)).markdown }), ctx),
			answer: ({ page, lesson, text, by }, ctx) =>
				self.tx(async (tx) => {
					const row = await lessonIn(tx, page, lesson);
					// A partial or wrong answer may be followed by a better one; a waiting or right one stands.
					if (row.said.answer !== undefined && (row.said.verdict === undefined || row.said.verdict === "correct"))
						throw invalid("args", "explainer: answered already", { message: messages.message("answered") });
					const { verdict: _verdict, feedback: _feedback, ...said } = row.said;
					tx.put(lessons, { ...row, said: { ...said, answer: text, answeredBy: by } });
					return null;
				}, ctx),
			grade: ({ page, lesson, verdict, feedback }, ctx) =>
				self.tx(async (tx) => {
					const row = await lessonIn(tx, page, lesson);
					if (row.said.answer === undefined)
						throw invalid("args", `explainer: lesson ${lesson} has no answer yet`);
					tx.put(lessons, { ...row, said: { ...row.said, verdict, feedback } });
					return null;
				}, ctx),
			finish: ({ page, concept }, ctx) =>
				self.tx(async (tx) => {
					if ((await newestIn(tx, page))?.concepts.some(({ id }) => id === concept) !== true)
						throw invalid("args", `explainer: no concept ${concept}`);
					tx.put(done, { page, concept });
					return null;
				}, ctx),
			startOver: ({ page }, ctx) =>
				self.tx(async (tx) => {
					tx.deleteWhere(lessons, (row) => eq(row.page, page));
					tx.deleteWhere(done, (row) => eq(row.page, page));
					return null;
				}, ctx),
			clear: ({ page }, ctx) =>
				self
					.tx(async (tx) => {
						tx.deleteWhere(versions, (row) => eq(row.page, page));
						tx.deleteWhere(lessons, (row) => eq(row.page, page));
						tx.deleteWhere(done, (row) => eq(row.page, page));
						tx.delete(renders, { page });
						tx.delete(drafts, { page });
						tx.delete(desks, { page });
						return null;
					}, ctx)
					.then(async () => {
						await rm(pageFolder(runtime.value.dataDir, page), { recursive: true, force: true });
						return null;
					}),
		};
	});
}
