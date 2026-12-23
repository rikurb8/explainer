import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { buildOnepager, pageSize } from "./lib/onepager.mjs";
import { CHROME, checkOnepager } from "./lib/onepager-check.mjs";

const css = readFileSync(new URL("./book.css", import.meta.url), "utf8") + readFileSync(new URL("./onepager.css", import.meta.url), "utf8");
const doc = (style, body, extra = "") => `---\ntitle: T\nkind: onepager\nstyle: ${style}\n${extra}colophon: from tests\n---\n${body}`;

test("the skill's one-pager example builds", () => {
	const skill = readFileSync(new URL("./reference/onepager.md", import.meta.url), "utf8");
	const source = skill.split("```markdown\n")[1].split("```")[0];
	assert.equal(buildOnepager(source, css).style, "brief");
});

test("checked builds require Chrome", () => {
	assert.throws(() => checkOnepager("", pageSize("a4"), "out.html", ""), /CHROME_PATH/);
});

test("page sizes", () => {
	assert.deepEqual(pageSize("a4").px, [794, 1123]);
	assert.deepEqual(pageSize("a4-landscape").px, [1123, 794]);
	assert.deepEqual(pageSize("1080x1350"), { w: 1080, h: 1350, unit: "px", px: [1080, 1350] });
	assert.throws(() => pageSize("b5"), /unknown "b5"/);
});

test("panels, spans and hero become grid cells; style and size reach the page", () => {
	const { html, style, size } = buildOnepager(doc("brief", "# Wide {span=\"2\"}\n\nText.\n\n# Big {.hero}\n\nMore.\n", "size: letter\n"), css);
	assert.equal(style, "brief");
	assert.equal(size.unit, "in");
	assert.match(html, /<body class="onepager brief">/);
	assert.match(html, /class="panel span2" id="wide"/);
	assert.match(html, /class="panel hero" id="big"/);
	assert.match(html, /@page\{size:8.5in 11in;margin:0\}/);
	assert.match(html, /<footer class="op-foot"><p>from tests/);
});

test("budgets warn per style, unknown styles fail", () => {
	const long = `# Lots\n\n${"word ".repeat(60)}\n`;
	assert.deepEqual(buildOnepager(doc("cheatsheet", long), css).warnings, []);
	const { warnings } = buildOnepager(doc("poster", `${long}\n\`\`\`ts\nx\n\`\`\`\n`), css);
	assert.ok(warnings.some((w) => /panel "Lots": 6\d words, budget 45/.test(w)));
	assert.ok(warnings.some((w) => /code and tables/.test(w)));
	assert.ok(buildOnepager("---\nkind: onepager\n---\n# A\n\nx\n", css).warnings.some((w) => /no colophon/.test(w)));
	assert.throws(() => buildOnepager(doc("flyer", "# A\n"), css), /unknown "flyer"/);
});

test("Chrome names the panel that overflows the page", { skip: !existsSync(CHROME) && "Chrome not installed" }, () => {
	const dir = mkdtempSync(path.join(tmpdir(), "onepager-test-"));
	try {
		const fits = buildOnepager(doc("brief", "# Short\n\nOne line.\n"), css);
		const out = path.join(dir, "fits #1.html");
		writeFileSync(out, fits.html);
		const ok = checkOnepager(fits.html, fits.size, out);
		assert.deepEqual(ok.over, []);
		assert.ok(existsSync(ok.png) && existsSync(ok.pdf));

		const over = buildOnepager(doc("brief", `# Local image\n\n![](large.svg)\n\n# Endless\n\n${"A long sentence that keeps going. ".repeat(400)}\n`), css);
		writeFileSync(path.join(dir, "large.svg"), '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="2000"></svg>');
		writeFileSync(out, over.html);
		assert.deepEqual(checkOnepager(over.html, over.size, out).over, ["Local image", "Endless"]);

		const narrow = buildOnepager(doc("brief", `# Prices\n\n| Price |\n| --- |\n| ${"9".repeat(80)} |\n`, "size: 600x900\n"), css);
		writeFileSync(out, narrow.html);
		assert.deepEqual(checkOnepager(narrow.html, narrow.size, out).over, ["Prices"]);

		const sheet = buildOnepager(doc("cheatsheet", `# A & B\n\n${"sentence of many words. ".repeat(140)}`,
			`cover: ${"long title ".repeat(20)}\nstats:\n  - ${"X".repeat(200)} | large\n`).replace("from tests", "X".repeat(300)), css);
		writeFileSync(out, sheet.html);
		assert.deepEqual(checkOnepager(sheet.html, sheet.size, out).over, ["op-head", "op-stats", "A & B", "op-foot"]);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
