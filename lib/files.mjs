// Files from Markdown: a one-pager's PNG and PDF, a video's MP4 and captions. The CLI makes them in a process of its
// own, as it blocks for the whole render, and sealed (lib/seal.mjs), as what agents write opens in Chrome from file://
// and must not show this machine's files.
import { spawn } from "node:child_process";
import { mkdir, realpath, stat, writeFile } from "node:fs/promises";
import { delimiter, join } from "node:path";

const RENDER_MS = 20 * 60_000;
/** Where ffmpeg usually is when the app over this started without a login shell's PATH. */
const TOOLS = ["/opt/homebrew/bin", "/usr/local/bin"];

/** The files a render leaves; a beat's frame is `<nnn>.png`. */
export const RENDERED_FILE = /^(page\.png|page\.pdf|video\.mp4|captions\.vtt|[0-9]{3}\.png)$/;
export const renders = (format) => format === "onepager" || format === "video";

/** Where the file `name` of a render into `folder` is: a video's in its archive, a beat's frame in the archive's assets. */
export function renderedPath(folder, name) {
	if (name.startsWith("page.")) return join(folder, name);
	return /^\d/.test(name) ? join(folder, "video", "assets", name) : join(folder, "video", name);
}

/** The finished files of a render into `folder`. */
export async function renderedFiles(folder, format) {
	const files = [];
	for (const name of format === "video" ? ["video.mp4", "captions.vtt"] : ["page.png", "page.pdf"]) {
		const found = await stat(renderedPath(folder, name)).catch(() => undefined);
		if (found !== undefined && found.size > 0) files.push({ name, bytes: found.size });
	}
	return files;
}

/**
 * Renders `markdown` into `folder` with the CLI at `cli` (the folder of build.mjs and video.mjs), telling `line` each
 * line it prints. Answers what it printed; rejects with what it said. `folder` stays out of both.
 */
export async function renderFiles({ cli, format, markdown, folder, signal, line = () => {} }) {
	await mkdir(folder, { recursive: true, mode: 0o700 });
	await writeFile(join(folder, "source.md"), markdown);
	const args = format === "video" ? [join(cli, "video.mjs"), "source.md", "-o", "video"] : [join(cli, "build.mjs"), "source.md", "-o", "page.html"];
	// The folder's path is this machine's, not the reader's; the CLI says it with links followed.
	const real = await realpath(folder);
	const quiet = (said) => said.replaceAll(real, "").replaceAll(folder, "").trim().slice(-4_000);
	try {
		return quiet(await program(args, folder, signal, line));
	} catch (error) {
		throw new Error(quiet(error.message));
	}
}

function program(args, cwd, signal, line) {
	return new Promise((resolve, reject) => {
		const child = spawn(process.execPath, args, {
			cwd,
			env: { ...process.env, PATH: [process.env.PATH ?? "", ...TOOLS].join(delimiter), NODE_OPTIONS: "", EXPLAINER_SEALED: "1" },
			stdio: ["ignore", "pipe", "pipe"],
			// A group of its own: Chrome and ffmpeg end with it.
			detached: true,
		});
		let output = "";
		let late = false;
		const kill = () => {
			try {
				if (child.pid !== undefined) process.kill(-child.pid, "SIGKILL");
			} catch {
				// Gone already.
			}
		};
		const timer = setTimeout(() => {
			late = true;
			kill();
		}, RENDER_MS);
		signal?.addEventListener("abort", kill, { once: true });
		const heard = (chunk) => {
			output = (output + chunk).slice(-16_000);
		};
		child.stdout.setEncoding("utf8").on("data", (chunk) => {
			heard(chunk);
			const last = chunk.trim().split("\n").at(-1);
			if (last) line(last.slice(0, 200));
		});
		child.stderr.setEncoding("utf8").on("data", heard);
		child.on("error", reject);
		child.on("close", (code) => {
			clearTimeout(timer);
			signal?.removeEventListener("abort", kill);
			if (code === 0) resolve(output);
			else reject(new Error(late ? "The render took longer than 20 minutes." : output || `exit ${code}`));
		});
		if (signal?.aborted === true) kill();
	});
}
