// Markdown to the pages the plugin shows. A page is built when it is shown, so a changed design reaches every version.
import { invalid } from "@earendil-works/pi-roam/v1";
import { applyEdits, type Built, buildExplainer, lessonPage as lesson, type Styles } from "../lib/explainer.mjs";
import type { Edits } from "./contract.ts";
import { messages } from "./messages.ts";

export { formatOf, outlineOf, type Styles } from "../lib/explainer.mjs";

/** Builds `source`; refuses one that doesn't build with the builder's own words. */
export function built(source: string, styles: Styles): Built {
	const page = refusing("notBuilt", () => buildExplainer(source, styles));
	return page.format === "onepager" || page.format === "video" ? { ...page, html: fitted(page.html) } : page;
}

/** A lesson's page; refuses Markdown that doesn't build. */
export const lessonPage = (markdown: string, number: number, styles: Styles): string =>
	refusing("notBuilt", () => lesson(markdown, number, styles));

export const edited = (markdown: string, edits: Edits): string =>
	refusing("editRefused", () => applyEdits(markdown, edits));

function refusing<T>(message: "notBuilt" | "editRefused", make: () => T): T {
	try {
		return make();
	} catch (error) {
		const why = error instanceof Error ? error.message : String(error);
		throw invalid("args", `explainer: ${why}`, { message: messages.message(message) });
	}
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
