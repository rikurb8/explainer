// One-pagers: a fixed canvas (brief, poster, cheatsheet) from the same Markdown and directives as books.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { relaunched } from "./chrome.mjs";
import { Book, encode, frontMatter, md, mdInline, sections, slug } from "./render.mjs";
import { NONCE } from "./seal.mjs";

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

// Runs in Chrome after the page and its assets have loaded.
function measure() {
	const page = document.querySelector(".page").getBoundingClientRect();
	const area = document.querySelector(".panels");
	const bounds = area.getBoundingClientRect();
	const over = [];
	let bottom = bounds.top;
	for (const el of document.querySelectorAll(".op-head, .op-stats, .panel, .op-foot")) {
		const panel = el.classList.contains("panel");
		const limit = panel ? bounds : page;
		const rect = el.getBoundingClientRect();
		if (panel) bottom = Math.max(bottom, rect.bottom);
		if (
			rect.bottom > limit.bottom + 1 || rect.right > limit.right + 1 ||
			el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1 ||
			el.getClientRects().length > 1
		) {
			over.push(panel ? el.querySelector("h2").textContent : el.className);
		}
	}
	const fill = bounds.height ? Math.round(100 * (bottom - bounds.top) / bounds.height) : 0;
	document.body.dataset.fit = encodeURIComponent(JSON.stringify({ over, fill }));
}

export const CHROME = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

/** Lays the page out in headless Chrome: names overflowing panels, writes a PNG and a PDF next to `output`. */
export function checkOnepager(html, size, output, chrome = CHROME) {
	if (!existsSync(chrome)) throw new Error("Chrome not found; set CHROME_PATH to its executable or use --no-check for HTML only.");
	const work = mkdtempSync(path.join(tmpdir(), "onepager-"));
	const base = output.replace(/\.html$/, "");
	const flags = ["--headless", "--disable-gpu", "--no-first-run", "--no-default-browser-check", `--user-data-dir=${path.join(work, "chrome")}`, "--hide-scrollbars", "--virtual-time-budget=1000"];
	try {
		const probe = path.join(work, "check.html");
		const url = pathToFileURL(output).href;
		const measured = html.replace("<head>", `<head><base href="${url}">`)
			.replace("</body>", () => `<script nonce="${NONCE}">addEventListener("load", ${measure.toString()})</script></body>`);
		writeFileSync(probe, measured);
		const run = (args) => relaunched(() => execFileSync(chrome, [...flags, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 << 20 }));
		const windowSize = `--window-size=${size.px.join(",")}`;
		const dom = run(["--dump-dom", windowSize, pathToFileURL(probe).href]);
		const data = dom.match(/data-fit="([^"]*)"/)?.[1];
		if (!data) throw new Error("Chrome did not measure the page");
		const fit = JSON.parse(decodeURIComponent(data));

		// Stage both exports so a previous build cannot pass the output checks.
		const png = path.join(work, "page.png");
		const pdf = path.join(work, "page.pdf");
		run([`--screenshot=${png}`, "--force-device-scale-factor=2", windowSize, url]);
		run([`--print-to-pdf=${pdf}`, "--no-pdf-header-footer", url]);
		for (const file of [png, pdf]) {
			if (!statSync(file, { throwIfNoEntry: false })?.size) throw new Error(`Chrome did not produce ${path.basename(file)}`);
		}
		copyFileSync(png, `${base}.png`);
		copyFileSync(pdf, `${base}.pdf`);
		return { ...fit, png: `${base}.png`, pdf: `${base}.pdf` };
	} finally {
		rmSync(work, { recursive: true, force: true });
	}
}
