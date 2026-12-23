// Markdown to pages, by format. A page is built when it is shown, so a changed design reaches every version.
import { invalid } from "@earendil-works/pi-roam/v1";
import { buildBook } from "../lib/book.mjs";
import { buildOnepager } from "../lib/onepager.mjs";
import { activate, Book, encode, frontMatter } from "../lib/render.mjs";
import { paceReport, parseVideo, storyboardPage } from "../lib/storyboard.mjs";
import { parseWalkthrough } from "../lib/walkthrough.mjs";
import type { Concept, Format, Outline } from "./contract.ts";
import { messages } from "./messages.ts";

export type Styles = { readonly book: string; readonly onepager: string };
export type Built = { format: Format; html: string; notes: string[]; concepts: Concept[] };

export function formatOf(markdown: string): Format {
	const { kind } = frontMatter(markdown).meta;
	if (kind === undefined || kind === "book") return "book";
	if (kind === "onepager" || kind === "walkthrough" || kind === "video") return kind;
	throw new Error(`kind: unknown "${String(kind)}"; use book, onepager, walkthrough or video`);
}

/** Builds `source`; refuses one that doesn't build with the builder's own words. */
export function built(source: string, styles: Styles): Built {
	try {
		const markdown = source.replace(/\r\n/g, "\n");
		const format = formatOf(markdown);
		switch (format) {
			case "book":
				return { format, html: buildBook(markdown, styles.book), notes: [], concepts: [] };
			case "onepager": {
				const { html, warnings, words } = buildOnepager(markdown, styles.book + styles.onepager);
				return { format, html: fitted(html), notes: [`${words} words`, ...warnings], concepts: [] };
			}
			case "video": {
				const video = parseVideo(markdown);
				return { format, html: fitted(storyboardPage(video, styles.book)), notes: [pace(video)], concepts: [] };
			}
			case "walkthrough": {
				const { meta, intro, concepts } = parseWalkthrough(markdown);
				const ids = new Set(concepts.map(({ id }) => id));
				if (ids.size !== concepts.length) throw new Error("two concepts have the same id");
				const title = `<h1>${encode(text(meta.title) ?? "Walkthrough")}</h1>`;
				const subtitle = meta.subtitle === undefined ? "" : `<p class="lede">${encode(String(meta.subtitle))}</p>`;
				const list = concepts.map((concept) => `<li>${encode(concept.title)}</li>`).join("");
				return {
					format,
					html: card(`${title}${subtitle}${new Book().blocks(intro)}<h3>Concepts</h3><ol>${list}</ol>`, styles),
					notes: [],
					concepts: concepts.map(({ id, title, part }) => ({
						id,
						title,
						...(part === undefined ? {} : { part }),
					})),
				};
			}
		}
	} catch (error) {
		const why = error instanceof Error ? error.message : String(error);
		throw invalid("args", `explainer: ${why}`, { message: messages.message("notBuilt") });
	}
}

/** A lesson's page; refuses Markdown that doesn't build. */
export function lessonPage(markdown: string, lesson: number, styles: Styles): string {
	try {
		return card(new Book({ prefix: `l${lesson}-` }).blocks(markdown), styles);
	} catch (error) {
		const why = error instanceof Error ? error.message : String(error);
		throw invalid("args", `explainer: ${why}`, { message: messages.message("notBuilt") });
	}
}

export function outlineOf(markdown: string): Omit<Outline, "lessons" | "concepts"> & {
	concepts: Omit<Outline["concepts"][number], "done">[];
} {
	const { meta, tutor, intro, concepts } = parseWalkthrough(markdown.replace(/\r\n/g, "\n"));
	const truth = text(meta.truth);
	return {
		title: text(meta.title) ?? "Walkthrough",
		tutor,
		intro,
		...(truth === undefined ? {} : { truth }),
		sources: Array.isArray(meta.sources) ? meta.sources : [],
		concepts: concepts.map(({ part, ...concept }) => ({ ...concept, ...(part === undefined ? {} : { part }) })),
	};
}

/** The pace report needs a voice the server can speak with; without one the storyboard still shows. */
function pace(video: ReturnType<typeof parseVideo>): string {
	try {
		return paceReport(video);
	} catch (error) {
		return `This server can't speak it: ${error instanceof Error ? error.message : String(error)}`;
	}
}

const text = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);

function card(body: string, styles: Styles): string {
	return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${styles.book}
.book{box-shadow:none;padding-block:24px}.fig.wide{margin-inline:0}</style></head><body><main class="book"><div class="inner">${body}</div></main><script>(${activate.toString()})(document)</script></body></html>`;
}

/** A page of fixed width scaled down to a narrower pane. */
function fitted(html: string): string {
	const script = `<script>(() => {
const fit = () => { const root = document.documentElement; root.style.zoom = ""; const page = document.querySelector(".page, .scene"); if (page) root.style.zoom = Math.min(1, innerWidth / page.offsetWidth); };
addEventListener("resize", fit); fit();
})()</script>`;
	const end = html.lastIndexOf("</html>");
	return `${html.slice(0, end)}${script}${html.slice(end)}`;
}
