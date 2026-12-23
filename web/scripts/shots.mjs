// Makes the gallery's pictures, src/shots/<id>.png, from what scripts/gallery.mjs built. The pictures are committed:
// run it (npm run shots) after changing an example or the design. Needs Chrome, and ffmpeg for the videos.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { findChrome, relaunched } from "../../lib/chrome.mjs";
import { EXAMPLES } from "../gallery.mjs";

const FROM = fileURLToPath(new URL("../public/examples", import.meta.url));
const TO = fileURLToPath(new URL("../src/shots", import.meta.url));
const quiet = { stdio: ["ignore", "ignore", "pipe"] };
const work = mkdtempSync(path.join(tmpdir(), "shots-"));

mkdirSync(TO, { recursive: true });
try {
	for (const { id, files, video, still } of EXAMPLES) {
		const picture = path.join(TO, `${id}.png`);
		if (files) cpSync(path.join(FROM, id, "page.png"), picture);
		else if (video) execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(still), "-i", path.join(FROM, id, "video.mp4"), "-frames:v", "1", "-vf", "scale=1280:-2", picture], quiet);
		else {
			// A walkthrough's tutor doesn't load from a file; the picture leaves its "Loading" line out.
			const page = path.join(work, "page.html");
			writeFileSync(page, readFileSync(path.join(FROM, id, "index.html"), "utf8").replace("</head>", "<style>#wt-boot{display:none}</style></head>"));
			const url = pathToFileURL(page).href;
			const args = ["--headless", "--disable-gpu", "--no-first-run", "--hide-scrollbars", `--user-data-dir=${path.join(work, "chrome")}`, "--force-device-scale-factor=1.5", "--window-size=1080,810", "--virtual-time-budget=3000", `--screenshot=${picture}`, url];
			relaunched(() => execFileSync(findChrome(), args, quiet));
		}
		console.log(`shots: ${id}`);
	}
} finally {
	rmSync(work, { recursive: true, force: true });
}
