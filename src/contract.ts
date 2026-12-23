// The explainer kind (`goodrnd.explainer.page`): Markdown shown as a book, a one-pager, a walkthrough or a video's
// storyboard, every version kept, with the files rendered from it. Data only: every facet imports it.
import {
	arr,
	bool,
	EpochMs,
	editor,
	type IdOf,
	int,
	method,
	nul,
	obj,
	oneOf,
	opt,
	participant,
	type Static,
	str,
	union,
	viewer,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { explainerPlugin } from "./plugin.ts";

export const MARKDOWN_MAX = 1024 * 1024;
export const Markdown = str({ min: 1, max: MARKDOWN_MAX });
export const Version = int({ min: 1 });

/** What the front matter's `kind` says: none is a book. */
export const Format = oneOf("book", "onepager", "walkthrough", "video");
export type Format = Static<typeof Format>;

export const Concept = obj({ id: str(), title: str(), part: opt(str()) });
export type Concept = Static<typeof Concept>;

export const VersionRow = obj({ version: Version, format: Format, writtenAt: EpochMs, concepts: arr(Concept) });
export type VersionRow = Static<typeof VersionRow>;

/** What a write answers: the version, and what the build says about it (word budgets, a video's pace). */
export const Written = obj({ version: Version, format: Format, notes: arr(str()) });
export type Written = Static<typeof Written>;

export const Edits = arr(obj({ old: str({ min: 1, max: MARKDOWN_MAX }), new: str({ max: MARKDOWN_MAX }) }), {
	min: 1,
	max: 100,
});
export type Edits = Static<typeof Edits>;

export const RenderStatus = oneOf("queued", "running", "done", "failed");
export type RenderStatus = Static<typeof RenderStatus>;
export const RenderFiles = arr(obj({ name: str(), bytes: int({ min: 0 }) }));
/** The newest render: the version it is of, how it stands, and the files it left. */
export const Render = obj({
	version: Version,
	status: RenderStatus,
	detail: str(),
	files: RenderFiles,
	at: EpochMs,
});
export type Render = Static<typeof Render>;

export const Verdict = oneOf("correct", "partial", "wrong");
/** One lesson of a walkthrough without its text: the frame shows that. */
export const Lesson = obj({
	lesson: int({ min: 1 }),
	concept: str(),
	question: opt(str()),
	answer: opt(str()),
	answeredBy: opt(str()),
	verdict: opt(Verdict),
	feedback: opt(str()),
});
export type Lesson = Static<typeof Lesson>;

export const Course = obj({ lessons: arr(Lesson), done: arr(str()) });
export type Course = Static<typeof Course>;

export const TEXT_MAX = 8_000;

/** What the outline tool gives the tutor: the author's notes and the expected answers with it. */
export const Outline = obj({
	title: str(),
	tutor: str(),
	intro: str(),
	truth: opt(str()),
	sources: arr(str()),
	concepts: arr(
		obj({
			id: str(),
			title: str(),
			part: opt(str()),
			notes: str(),
			checks: arr(obj({ question: str(), answer: str() })),
			done: oneOf("yes", "no"),
		}),
	),
	lessons: arr(Lesson),
});
export type Outline = Static<typeof Outline>;

/** What a person said to the tutor, as the transcript draws it. */
export type SaidData = { readonly page: PageId; readonly name: string; readonly text: string };
export const Said = explainerPlugin.entry<SaidData>("said");

export const PageView = explainerPlugin.view("page");

const PageKindV1 = explainerPlugin.thing("page", {
	version: 1,
	make: { atLeast: editor },
	state: {
		newest: VersionRow,
		render: union([Render, nul()]),
		course: Course,
	},
	methods: {
		/** A one-time address showing a version (the newest when left out) or a lesson in a sandboxed frame. */
		frame: method(obj({ version: opt(Version), lesson: opt(int({ min: 1 })) }), obj({ url: str() })),
		/** An address, good for a day, of a rendered file or of `v<version>.html`. */
		file: method(obj({ name: str({ min: 1, max: 100 }) }), obj({ url: str() })),
		/** Tells the session's agent, the tutor: starts the walkthrough, answers a lesson's question, or asks. */
		say: method(
			obj({
				kind: oneOf("start", "answer", "ask"),
				lesson: opt(int({ min: 1 })),
				text: str({ max: TEXT_MAX }),
				requestId: str({ min: 1, max: 100 }),
			}),
		),
		readVersion: method(obj({ version: opt(Version) }), obj({ version: Version, markdown: str() })),
		outline: method(obj({}), Outline),
		/** A rendered picture as a data URL: `page.png`, or a video's beat (`000.png`). */
		picture: method(obj({ name: str({ pattern: "^(page|[0-9]{3})\\.png$" }) }), obj({ dataUrl: str() })),
		writeVersion: method(obj({ markdown: Markdown }), Written),
		edit: method(obj({ edits: Edits }), Written),
		startRender: method(obj({}), Render),
		teach: method(
			obj({
				concept: str({ min: 1, max: 200 }),
				markdown: str({ min: 1, max: 64 * 1024 }),
				question: opt(str({ min: 1, max: 2_000 })),
			}),
			obj({ lesson: int({ min: 1 }) }),
		),
		grade: method(obj({ lesson: int({ min: 1 }), verdict: Verdict, feedback: str({ min: 1, max: 4_000 }) })),
		finish: method(obj({ concept: str({ min: 1, max: 200 }) })),
		/** Deletes the lessons and the progress. */
		startOver: method(),
	},
	ticks: {
		read: {
			label: messages.message("tickRead"),
			gives: ["newest", "render", "course", "frame", "file", "say"],
			atLeast: viewer,
		},
		// The Markdown holds a walkthrough's expected answers, so people get only the page.
		source: {
			label: messages.message("tickSource"),
			for: "agents",
			gives: ["readVersion", "outline", "picture"],
			atLeast: viewer,
		},
		write: {
			label: messages.message("tickWrite"),
			gives: ["read", "writeVersion", "edit", "startRender", "teach", "grade", "finish", "startOver"],
			atLeast: participant,
		},
	},
	input: obj({ markdown: Markdown }),
});

/** What a person asks for: the agent writes the first version from it. */
export const Brief = obj({
	topic: str({ min: 1, max: 4_000 }),
	format: Format,
	audience: opt(str({ max: 1_000 })),
	/** Files, links or notes, in the person's words. */
	sources: opt(str({ max: 4_000 })),
	/** The explainer this one is made from. */
	from: opt(str({ min: 1, max: 200 })),
});
export type Brief = Static<typeof Brief>;

/** A page's brief: whether an agent was asked to write it, and whether a first version is there. */
export const Draft = obj({ brief: Brief, asked: bool(), written: bool() });
export type Draft = Static<typeof Draft>;

/** Version 2: a page starts from Markdown or from a brief, and takes requests for changes. */
const PageKindV2 = PageKindV1.evolve(
	(e) =>
		e
			/** `null` for a page made from Markdown. */
			.addState("draft", union([Draft, nul()]))
			/** The session whose agent writes it, once one was asked from outside a session. */
			.addState("desk", union([WorkspaceId, nul()]))
			/** Asks the agent to write the draft. Without `again`: once, and only for the person who made it. */
			.addMethod("begin", obj({ again: bool() }), nul())
			/** Asks the agent for a change. */
			.addMethod("ask", obj({ text: str({ min: 1, max: TEXT_MAX }), requestId: str({ min: 1, max: 100 }) }), nul())
			.changeTick("read", { gives: ["newest", "render", "course", "frame", "file", "say", "draft", "desk"] })
			.changeTick("write", {
				gives: [
					"read",
					"writeVersion",
					"edit",
					"startRender",
					"teach",
					"grade",
					"finish",
					"startOver",
					"begin",
					"ask",
				],
			}),
	{ input: obj({ markdown: opt(Markdown), brief: opt(Brief) }) },
);

/** Version 3: an agent may wait for its render, and be told of its end only when that takes too long. */
export const PageKind = PageKindV2.evolve((e) =>
	e
		/** Starts a render whose end nobody is told of. */
		.addMethod("renderQuietly", obj({}), Render)
		/** Has the calling agents told when the render under way ends; answers it as it is, ended or not. */
		.addMethod("tellRender", obj({}), union([Render, nul()]))
		.changeTick("write", {
			gives: [
				"read",
				"writeVersion",
				"edit",
				"startRender",
				"teach",
				"grade",
				"finish",
				"startOver",
				"begin",
				"ask",
				"renderQuietly",
				"tellRender",
			],
		}),
);

export type PageId = IdOf<typeof PageKind>;
export const PageId = str<PageId>();
