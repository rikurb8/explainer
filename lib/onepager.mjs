// One-pagers: a fixed canvas (brief, poster, cheatsheet) from the same Markdown and directives as books.
import { Book, encode, frontMatter, md, mdInline, sections, slug } from "./render.mjs";

// cols: grid columns (cheatsheet flows into CSS columns instead); words: soft budget for the whole page and per panel.
export const STYLES = {
	brief: { size: "a4", cols: 2, words: 450, panelWords: 110 },
	poster: { size: "a3", cols: 3, words: 150, panelWords: 45 },
	cheatsheet: { size: "a4-landscape", cols: 4, words: Infinity, panelWords: Infinity },
};

const PAPER = { a4: [210, 297, "mm"], a3: [297, 420, "mm"], letter: [8.5, 11, "in"] };
const PX = { mm: 96 / 25.4, in: 96, px: 1 };

/** "a4", "a3-landscape", "letter", "1080x1350" → { w, h, unit, px: [width, height] in CSS pixels }. */
export function pageSize(name) {
	const px = /^(\d+)x(\d+)$/.exec(name);
	let w, h, unit;
	if (px) [w, h, unit] = [Number(px[1]), Number(px[2]), "px"];
	else {
		const m = /^(a4|a3|letter)(-landscape)?$/.exec(name);
		if (!m) throw new Error(`size: unknown "${name}"; use a4, a3, letter (optionally -landscape) or WIDTHxHEIGHT in pixels`);
		[w, h, unit] = PAPER[m[1]];
		if (m[2]) [w, h] = [h, w];
	}
	return { w, h, unit, px: [Math.ceil(w * PX[unit]), Math.ceil(h * PX[unit])] };
}

const words = (html) => html.replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/<pre[\s\S]*?<\/pre>/g, " ").replace(/<[^>]+>/g, " ").split(/\s+/).filter((w) => /\w/.test(w)).length;

export function buildOnepager(source, css) {
	const { meta, body } = frontMatter(source);
	const style = meta.style ?? "brief";
	const spec = STYLES[style];
	if (!spec) throw new Error(`style: unknown "${style}"; use ${Object.keys(STYLES).join(", ")}`);
	const size = pageSize(meta.size ?? spec.size);
	const book = new Book();
	const warnings = [];
	const panels = sections(body).map((s) => {
		const html = book.blocks(s.text);
		const n = words(html);
		if (n > spec.panelWords) warnings.push(`panel "${s.title}": ${n} words, budget ${spec.panelWords} for ${style}`);
		if (style === "poster" && /<pre|<table/.test(html)) warnings.push(`panel "${s.title}": code and tables do not read on a poster`);
		if (/class="steps"/.test(html)) warnings.push(`panel "${s.title}": a stepper shows every step stacked on a page`);
		const span = s.kind === "hero" ? "hero" : s.span ? `span${Math.min(Number(s.span), spec.cols)}` : "";
		return { id: s.id ?? slug(s.title), title: s.title, html, words: n, cls: ["panel", span].filter(Boolean).join(" ") };
	});
	const total = panels.reduce((sum, p) => sum + p.words, 0) + words(`${meta.subtitle ?? ""}`);
	if (total > spec.words) warnings.push(`${total} words, budget ${spec.words} for ${style}`);
	if (!meta.colophon) warnings.push("no colophon: a one-pager travels without its context, so say where it comes from");

	const title = meta.title ?? "Untitled";
	const stats = Array.isArray(meta.stats) && meta.stats.length ? `<div class="op-stats">${book.stats(meta.stats.join("\n"))}</div>` : "";
	const pageCss = `@page{size:${size.w}${size.unit} ${size.h}${size.unit};margin:0}:root{--page-w:${size.w}${size.unit};--page-h:${size.h}${size.unit};--cols:${spec.cols}}`;
	const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${encode(meta["page-title"] ?? title)}</title>
<style>
${css}
${pageCss}</style>
${meta.head ?? ""}
</head>
<body class="onepager ${style}"><main class="page">
<header class="op-head">
  <div class="kicker">${mdInline(meta.kicker ?? "")}</div>
  <h1>${(meta.cover ?? title).split(" / ").map(encode).join("<br>")}</h1>
  ${meta.subtitle ? `<p class="subtitle">${mdInline(meta.subtitle)}</p>` : ""}
</header>
${stats}
<div class="panels">
${panels.map((p) => `<section class="${p.cls}" id="${p.id}"><h2>${mdInline(p.title)}</h2>\n${p.html}</section>`).join("\n")}
</div>
${meta.colophon ? `<footer class="op-foot">${md(meta.colophon)}</footer>` : ""}
</main></body></html>
`;
	return { html, warnings, size, style, words: total };
}
