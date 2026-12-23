// What a person asks of the agent that writes or teaches a page: its first version, a change, or a word to the tutor.
// It goes to the main agent of the page's desk as that person's message: the session that was started for it, else the
// session it is seen in, else a new session, made as the person where they see the page. Who asks is the call's
// principal, never the frame, or for a page just made its maker; their Send on the agent is checked first.
import {
	type Ctx,
	type FacetHost,
	forbidden,
	invalid,
	method,
	obj,
	PersonId,
	type PiRoamPrincipal,
	type Reference,
	sessionOf,
	until,
	uuidv7,
	Workspace,
	WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import {
	callerKey,
	makeWorkspace,
	People,
	ServerRuntime,
	SessionAccess,
	Things,
	WorkspaceKindOf,
} from "@earendil-works/pi-roam/v1/server";
import { SessionControl, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { type Brief, PageId, Said } from "./contract.ts";
import { messages } from "./messages.ts";
import { explainerPlugin } from "./plugin.ts";
import { PagesStore } from "./store.ts";

export type Place = {
	readonly runtime: ServerRuntime;
	readonly store: Reference<typeof PagesStore>;
	/** Where the asking person sees the page. */
	readonly workspace: WorkspaceId;
	readonly page: PageId;
};

export type Saying = {
	readonly kind: "start" | "answer" | "ask";
	readonly lesson?: number;
	readonly text: string;
	readonly requestId: string;
};

export type Person = Extract<PiRoamPrincipal, { kind: "person" }>;

/** One request at a time per page, so two tabs never start two sessions for it. */
const waiting = new Map<PageId, Promise<unknown>>();
function inTurn<T>(page: PageId, fn: () => Promise<T>): Promise<T> {
	const run = (waiting.get(page) ?? Promise.resolve()).then(fn);
	const settled = run
		.catch(() => {})
		.then(() => {
			if (waiting.get(page) === settled) waiting.delete(page);
		});
	waiting.set(page, settled);
	return run;
}

const escaped = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const quoted = (text: string) => escaped(text).replaceAll('"', "&quot;");

/** The calling person; anyone else is refused. */
function personOf(ctx: Ctx<PiRoamPrincipal>): Person {
	if (ctx.principal?.kind !== "person") throw forbidden("explainer: only a person asks the agent");
	return ctx.principal;
}

type Message = { readonly text: (name: string) => string; readonly shown: string; readonly requestId: string };

/** Tells the page's agent `message` as `person`, after `first`; the transcript shows `shown`. In the page's turn. */
async function told(
	at: Place,
	person: Person,
	message: Message,
	first: () => Promise<unknown>,
	ctx: Ctx<PiRoamPrincipal>,
): Promise<void> {
	const { runtime, page } = at;
	const name = (await (await ctx.get(Things, {})).nameOf({ thing: page }, ctx)) ?? "Explainer";
	const session = sessionOf(await deskOf(at, person, name, ctx));
	const access = await ctx.get(SessionAccess, { session, callerKey: callerKey(person) });
	try {
		const now = await until(access.answer, (value) => value !== undefined, ctx);
		if (now?.ticks.includes("send") !== true)
			throw forbidden("explainer: you may not send to this session's agent", {
				message: messages.message("mayNotSend"),
			});
	} finally {
		access.release();
	}
	await first();
	await runtime.host.root(
		async (root) =>
			(await root.get(SessionControl, { session })).send(
				{
					text: message.text(name),
					author: { kind: "person", person: person.person, name: person.name },
					entry: { kind: Said.kind, data: { page, name, text: message.shown } },
					requestId: `${page}:${message.requestId}`,
					whenBusy: "followUp",
				},
				root,
			),
		ctx,
	);
}

/** The session whose agent the page is with; made where the caller sees the page when there is none. */
async function deskOf(
	{ store, workspace, page }: Place,
	person: Person,
	name: string,
	ctx: Ctx<PiRoamPrincipal>,
): Promise<WorkspaceId> {
	const kept = (await store.desks.ofPage.page({ page }, 1, ctx)).items[0]?.desk;
	if (kept !== undefined) {
		// A removed workspace is left out of the answer.
		const [state] = await (await ctx.get(Things, {})).archivedOf({ workspaces: [kept] }, ctx);
		if (state?.archived === false) return kept;
	}
	const place = await ctx.get(WorkspaceKindOf, { workspace });
	if ((await until(place.kind, () => true, ctx)) === SessionWorkspace.name) return workspace;
	const desk = await sessionFor(person, workspace, name, ctx);
	await store.seat({ page, desk }, ctx);
	return desk;
}

async function sessionFor(
	person: Person,
	workspace: WorkspaceId,
	name: string,
	ctx: Ctx<PiRoamPrincipal>,
): Promise<WorkspaceId> {
	if (ctx.principal?.kind === "person") {
		// Through the person's own reference, so the place decides whether they may.
		const make = withTicks(await ctx.get(Workspace, { workspace }), "make");
		if (make === undefined)
			throw forbidden("explainer: you may not start a session here", { message: messages.message("mayNotStart") });
		return (await make.makeWorkspace({ kind: SessionWorkspace.name, name, input: {} }, ctx)).workspace;
	}
	// For the person who made the page here a moment ago: making a page and a session ask for the same role.
	const by = { kind: "person", person: person.person } as const;
	const made = await makeWorkspace(
		await ctx.get(Things, {}),
		SessionWorkspace,
		{ workspace, name, input: {}, by },
		ctx,
	);
	return made.workspace;
}

/** Asks for the draft's first version; see `PageKind.begin`. */
export async function begun(at: Place, again: boolean, ctx: Ctx<PiRoamPrincipal>): Promise<null> {
	const person = personOf(ctx);
	await briefed(at, person, again, ctx);
	return null;
}

/** Asks for the first version of a page `person` made just now, wherever it opens for them. */
export function briefed(at: Place, person: Person, again: boolean, ctx: Ctx<PiRoamPrincipal>): Promise<void> {
	const { store, page } = at;
	return inTurn(page, async () => {
		const draft = (await store.drafts.ofPage.page({ page }, 1, ctx)).items[0];
		if (draft === undefined) throw invalid("args", "explainer: not a draft");
		if (!again && (draft.asked || person.person !== draft.maker)) return;
		const { brief } = draft;
		const from = brief.from === undefined ? undefined : (brief.from as PageId);
		const message = {
			text: (name: string) => briefText(page, name, brief, from),
			shown: brief.topic,
			// The first ask is one message however often it is made.
			requestId: again ? `brief:${uuidv7()}` : "brief",
		};
		await told(at, person, message, async () => {}, ctx);
		await store.asked({ page }, ctx);
	});
}

function briefText(page: PageId, name: string, brief: Brief, from: PageId | undefined): string {
	const lines = [
		escaped(brief.topic),
		...(brief.audience ? [`For: ${escaped(brief.audience)}`] : []),
		...(brief.sources ? [`Use: ${escaped(brief.sources)}`] : []),
		...(from === undefined ? [] : [`Made from explainer ${escaped(from)}: read it first, and leave it as it is.`]),
	];
	return `<explainer-brief page="${page}" name="${quoted(name)}" format="${brief.format}">\n${lines.join("\n")}\n</explainer-brief>`;
}

export async function changeAsked(
	at: Place,
	text: string,
	requestId: string,
	ctx: Ctx<PiRoamPrincipal>,
): Promise<null> {
	const person = personOf(ctx);
	const message = {
		text: (name: string) =>
			`<explainer-change page="${at.page}" name="${quoted(name)}">${escaped(text)}</explainer-change>`,
		shown: text,
		requestId: `change:${requestId}`,
	};
	await inTurn(at.page, () => told(at, person, message, async () => {}, ctx));
	return null;
}

/** Tells the tutor what the reader said; `first` keeps an answer before it goes. */
export async function said(
	at: Place,
	{ kind, lesson, text, requestId }: Saying,
	first: (name: string) => Promise<unknown>,
	ctx: Ctx<PiRoamPrincipal>,
): Promise<null> {
	const person = personOf(ctx);
	const attributes = `page="${at.page}" kind="${kind}"${lesson === undefined ? "" : ` lesson="${lesson}"`}`;
	const shown = kind === "start" ? "Start the walkthrough." : text;
	const message = { text: () => `<walkthrough ${attributes}>${escaped(shown)}</walkthrough>`, shown, requestId };
	await inTurn(at.page, () => told(at, person, message, () => first(person.name), ctx));
	return null;
}

/** Starts the first version of new pages, as the server (the kind's `made`), so it needs no open page. */
export const Starter = explainerPlugin.local("starter", {
	version: 1,
	params: {},
	members: { start: method(obj({ page: PageId, workspace: WorkspaceId, person: PersonId })) },
});

export function serveStarter(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(Starter, (_params, self) => {
		const store = self.get(PagesStore, {});
		const runtime = self.registry(ServerRuntime);
		return {
			start: async ({ page, workspace, person }, ctx) => {
				const named = await (await ctx.get(People, {})).named({ person }, ctx);
				if (named === null) return null;
				const at = { runtime: runtime.value, store, workspace, page };
				await briefed(at, { kind: "person", ...named }, false, ctx);
				return null;
			},
		};
	});
}
