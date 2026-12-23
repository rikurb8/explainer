// Lays a one-pager out in headless Chrome: whether it fits, its PNG and its PDF.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { findChrome, relaunched } from "./chrome.mjs";
import { NONCE } from "./seal.mjs";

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

export const CHROME = findChrome();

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
