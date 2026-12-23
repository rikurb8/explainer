// Seals a page this process will open in headless Chrome from file://, for Markdown whose author may not read this
// machine's files (the Pi Roam plugin renders what agents and people with Write make). Nothing outside the page loads,
// only the renderer's own scripts run, and the page cannot navigate away: a screenshot shows the page alone.
import { randomBytes } from "node:crypto";

/** Whether this run seals its pages. */
export const SEAL = process.env.EXPLAINER_SEALED === "1";
/** This run's nonce; the renderer's own scripts carry it. */
export const NONCE = randomBytes(18).toString("base64url");

// The renderer's own scripts, by how they begin; scripts from the Markdown get no nonce, so the policy blocks them.
const STORYBOARD = "<script>\nconst beatCounts = ";

/** Seals `html`; `storyboard`: a storyboard page, whose own script runs. */
export function sealed(html, { storyboard = false } = {}) {
	const policy = `default-src 'none'; script-src 'nonce-${NONCE}'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'`;
	// The storyboard's script is its last one: an earlier look-alike is the Markdown's.
	const own = storyboard ? html.lastIndexOf(STORYBOARD) : -1;
	const marked = own < 0 ? html : `${html.slice(0, own)}<script nonce="${NONCE}">${html.slice(own + "<script>".length)}`;
	// A policy does not stop <meta http-equiv="refresh">, so no meta of the page's own survives.
	const quiet = marked.replace(/<meta/gi, "<x-meta");
	return quiet.replace(/^<!doctype html>/i, `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}">`);
}
