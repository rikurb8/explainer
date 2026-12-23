// Books: cover, contents, numbered chapters and appendices from Markdown.
import { activate, Book, encode, frontMatter, md, mdInline, ROMAN, sections, slug } from "./render.mjs";

/** A book page over `css` (book.css). */
export function buildBook(source, css) {
	const { meta, body } = frontMatter(source);
	const book = new Book();
	const secs = sections(body);
	let chapter = 0;
	let appendix = 0;
	for (const s of secs) {
		s.id ??= slug(s.title);
		if (s.kind === "chapter") s.numeral = ROMAN[chapter++];
		else if (s.kind === "appendix") s.numeral = String.fromCharCode(65 + appendix++);
		else if (s.kind === "epilogue") s.numeral = "∴";
		s.html = book.blocks(s.text);
		if (!s.nodrop && s.kind !== "appendix" && s.html.trimStart().startsWith("<p>")) s.html = s.html.replace("<p>", '<p class="dropcap">');
	}

	const title = meta.title ?? "Untitled";
	const coverLines = (meta.cover ?? title).split(" / ").map(encode).join("<br>");
	const stats = Array.isArray(meta.stats) && meta.stats.length ? `<div class="cover-stats">${book.stats(meta.stats.join("\n"))}</div>` : "";
	const toc = secs
		.map((s) => {
			const label =
				s.kind === "chapter" ? `${s.numeral}. ${mdInline(s.title)}` : s.kind === "appendix" ? `Appendix ${s.numeral}: ${mdInline(s.title)}` : mdInline(s.title);
			return `<li><a href="#${s.id}">${label}</a></li>`;
		})
		.join("\n");
	const sectionHtml = secs
		.map((s) => {
			if (s.kind === "preface") return `<section class="preface" id="${s.id}">\n<h2>${mdInline(s.title)}</h2>\n${s.html}</section>`;
			const cls = s.kind === "chapter" ? "chapter" : `chapter ${s.kind}`;
			const lede = s.lede ? `<p class="lede">${mdInline(s.lede)}</p>` : "";
			return `<section class="${cls}" id="${s.id}"><header class="opener"><div class="numeral">${s.numeral}</div><h2>${mdInline(s.title)}</h2>${lede}</header>\n${s.html}</section>`;
		})
		.join("\n\n");
	const scripts = Array.isArray(meta.scripts) ? meta.scripts.map((u) => `<script src="${encode(u)}"></script>`).join("\n") : "";

	return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${encode(meta["page-title"] ?? title)}</title>
<style>
${css}</style>
${scripts}
${meta.head ?? ""}
</head>
<body><div class="book">
<section class="cover">
  <div class="kicker">${mdInline(meta.kicker ?? "")}</div>
  <h1>${coverLines}</h1>
  ${meta.subtitle ? `<p class="subtitle">${mdInline(meta.subtitle)}</p>` : ""}
  ${stats}
  ${meta.note ? `<div class="cover-note">${md(meta.note)}</div>` : ""}
</section><div class="inner">
${meta.toc === "false" ? "" : `<nav class="toc"><h2>Contents</h2><ol>\n${toc}\n</ol></nav>`}

${sectionHtml}

${meta.colophon ? `<p class="colophon">${mdInline(meta.colophon)}</p>` : ""}
</div></div>
${book.usesRuntime ? `<script>(${activate.toString()})(document)</script>` : ""}
</body></html>
`;
}
