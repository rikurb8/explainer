// What every app over the renderer shares (build.mjs, the Pi Roam plugin in src/, the MCP server in mcp/): which format
// a Markdown text is, the page it becomes, a walkthrough's parts, and edits. All in memory.
import { buildBook } from "./book.mjs";
import { buildOnepager } from "./onepager.mjs";
import { activate, Book, encode, frontMatter } from "./render.mjs";
import { paceReport, parseVideo, storyboardPage } from "./storyboard.mjs";
import { parseWalkthrough } from "./walkthrough.mjs";

export const FORMATS = ["book", "onepager", "walkthrough", "video"];

const normal = (markdown) => markdown.replace(/\r\n/g, "\n");
const text = (value) => (typeof value === "string" ? value : undefined);

/** What the front matter's `kind` says: none is a book. */
export function formatOf(markdown) {
	const { kind } = frontMatter(normal(markdown)).meta;
	if (kind === undefined) return "book";
	if (FORMATS.includes(kind)) return kind;
	throw new Error(`kind: unknown "${String(kind)}"; use ${FORMATS.slice(0, -1).join(", ")} or ${FORMATS.at(-1)}`);
}

export const titleOf = (markdown) => text(frontMatter(normal(markdown)).meta.title);

/**
 * Builds `source` into a page a reader may see, over `styles` (the text of book.css and onepager.css), with the
 * build's findings as `notes`. A walkthrough's page is its introduction and its concepts' titles: the tutor's notes and
 * the expected answers stay out. `anyVoice`: estimates a video with the voice it asks for, where nothing will speak it. Throws, with the builder's own words, for a source that doesn't build.
 */
export function buildExplainer(source, styles, { anyVoice = false } = {}) {
	const markdown = normal(source);
	const format = formatOf(markdown);
	const page = { format, title: titleOf(markdown), notes: [], concepts: [] };
	switch (format) {
		case "book":
			return { ...page, html: buildBook(markdown, styles.book) };
		case "onepager": {
			const { html, warnings, words } = buildOnepager(markdown, styles.book + styles.onepager);
			return { ...page, html, notes: [`${words} words`, ...warnings] };
		}
		case "video": {
			const video = parseVideo(markdown);
			return { ...page, html: storyboardPage(video, styles.book), notes: [anyVoice ? paceReport(video, video.tts) : pace(video)] };
		}
		case "walkthrough": {
			const { meta, intro, concepts } = parseWalkthrough(markdown);
			if (new Set(concepts.map(({ id }) => id)).size !== concepts.length) throw new Error("two concepts have the same id");
			const title = `<h1>${encode(text(meta.title) ?? "Walkthrough")}</h1>`;
			const subtitle = meta.subtitle === undefined ? "" : `<p class="lede">${encode(String(meta.subtitle))}</p>`;
			const list = concepts.map((concept) => `<li>${encode(concept.title)}</li>`).join("");
			return {
				...page,
				html: card(`${title}${subtitle}${new Book().blocks(intro)}<h3>Concepts</h3><ol>${list}</ol>`, styles),
				concepts: concepts.map(({ id, title, part }) => ({ id, title, ...(part === undefined ? {} : { part }) })),
			};
		}
	}
}

/** A page of fixed width, a one-pager's or a storyboard's, scaled down to a narrower frame. */
export function fitted(html) {
	const script = `<script>(() => {
const fit = () => { const root = document.documentElement; root.style.zoom = ""; const page = document.querySelector(".page, .scene"); if (page) root.style.zoom = Math.min(1, innerWidth / page.offsetWidth); };
addEventListener("resize", fit); fit();
})()</script>`;
	const end = html.lastIndexOf("</html>");
	return `${html.slice(0, end)}${script}${html.slice(end)}`;
}

/** A lesson's page; its ids and figures are its own. */
export const lessonPage = (markdown, lesson, styles) => card(new Book({ prefix: `l${lesson}-` }).blocks(markdown), styles);

/** A walkthrough as its tutor reads it, expected answers included. */
export function outlineOf(markdown) {
	const { meta, tutor, intro, concepts } = parseWalkthrough(normal(markdown));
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

/** `markdown` with `edits` applied in order; each `old` must occur exactly once in the text it applies to. */
export function applyEdits(markdown, edits) {
	let result = markdown;
	for (const { old, new: replacement } of edits) {
		const at = result.indexOf(old);
		if (at < 0 || result.indexOf(old, at + 1) >= 0) {
			throw new Error(`${at < 0 ? "not" : "more than once"} in the explainer: ${JSON.stringify(old.slice(0, 80))}`);
		}
		result = result.slice(0, at) + replacement + result.slice(at + old.length);
	}
	return result;
}

/** The pace report needs a voice this machine can speak with; without one the storyboard still shows. */
function pace(video) {
	try {
		return paceReport(video);
	} catch (error) {
		return `This machine can't speak it: ${error.message}`;
	}
}

function card(body, styles) {
	return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${styles.book}
.book{box-shadow:none;padding-block:24px}.fig.wide{margin-inline:0}</style></head><body><main class="book"><div class="inner">${body}</div></main><script>(${activate.toString()})(document)</script></body></html>`;
}
