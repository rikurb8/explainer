// Builds the gallery's pages with the real builders and puts them, their Markdown and their files into
// public/examples/<id>/. Runs before every dev server and build, so the site always shows what the code makes now.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildExplainer } from "../../lib/explainer.mjs";
import { buildWalkthrough } from "../../lib/walkthrough-page.mjs";
import { EXAMPLES } from "../gallery.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const FROM = path.join(ROOT, "examples");
const TO = fileURLToPath(new URL("../public/examples", import.meta.url));
const shipped = (file) => readFileSync(path.join(ROOT, file), "utf8");
const styles = { book: shipped("book.css"), onepager: shipped("onepager.css") };

function page(example, markdown) {
	if (example.format !== "walkthrough") return buildExplainer(markdown, styles).html;
	return buildWalkthrough(markdown, {
		cwd: path.dirname(path.join(FROM, example.source)),
		confined: true,
		css: styles.book + shipped("walkthrough/walkthrough.css"),
		runtime: shipped("walkthrough/dist/runtime.js"),
	}).html;
}

rmSync(TO, { recursive: true, force: true });
for (const example of EXAMPLES) {
	const folder = path.join(TO, example.id);
	const copy = (file, name) => cpSync(path.join(FROM, file), path.join(folder, name));
	mkdirSync(folder, { recursive: true });
	const markdown = readFileSync(path.join(FROM, example.source), "utf8");
	writeFileSync(path.join(folder, "source.md"), markdown);
	if (example.video) {
		copy(example.video, "video.mp4");
		if (example.captions) copy(example.captions, "captions.vtt");
	} else {
		writeFileSync(path.join(folder, "index.html"), page(example, markdown));
	}
	if (example.files) for (const kind of ["png", "pdf"]) copy(`${example.files}.${kind}`, `page.${kind}`);
}
console.log(`gallery: ${EXAMPLES.length} examples in public/examples`);
