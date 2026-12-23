// The playground's preview: the repository's own builder, in the browser.
import { buildExplainer, fitted, type Format, type Styles } from "../../lib/explainer.mjs";

/** Nothing but the page's own code runs or loads in the preview, which also has an origin of its own (its sandbox). */
const POLICY = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'";

export type Preview = { readonly format: Format; readonly html: string; readonly notes: readonly string[] };

/** Builds `markdown`; throws with the builder's words. */
export function preview(markdown: string, styles: Styles): Preview {
	const { format, html, notes } = buildExplainer(markdown, styles, { anyVoice: true });
	const fixed = format === "onepager" || format === "video";
	const page = (fixed ? fitted(html) : html).replace(/^<!doctype html>/i, `<!doctype html><meta http-equiv="Content-Security-Policy" content="${POLICY}">`);
	return { format, html: page, notes };
}
