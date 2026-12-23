// The explainers as plain files in one folder, the library. Each has a folder of its own, named by its id:
//   explainer.md   the newest version; a person may edit it, and it becomes a version the next time it is used
//   versions/N.md  every version
//   index.html     the page
//   render/vN/     the files rendered from version N, and status.json
// Several servers (one per chat) may use a library at once, so changes to an explainer hold its lock.
import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyEdits, buildExplainer, formatOf, titleOf } from "../lib/explainer.mjs";
import { RENDERED_FILE, renderedFiles, renderedPath, renderFiles, renders } from "../lib/files.mjs";
import { buildWalkthrough } from "../lib/walkthrough-page.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
export const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;
const LOCK_MS = 10_000;
/** A render says how it stands with every line; one silent for this long is dead, whoever has its server's number now. */
const SILENT_MS = 60 * 60_000;
/** A lock this old was left by a server that died: a change takes far less. */
const STALE_MS = 60_000;
const POLL_MS = 250;
const PICTURE_MAX = 5 * 1024 * 1024;

const shipped = (file) => readFile(path.join(ROOT, file), "utf8");
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const missing = (error) => {
	if (error.code !== "ENOENT") throw error;
	return undefined;
};
const readText = (file) => readFile(file, "utf8").catch(missing);
const entries = (folder) => readdir(folder).catch((error) => missing(error) ?? []);

/** Writes the whole file or nothing, so that a reader never sees half of it. */
async function put(file, text) {
	const draft = `${file}.${randomUUID()}.tmp`;
	await writeFile(draft, text);
	await rename(draft, file);
}

export function idOf(title) {
	const plain = (title ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
	return plain.replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, "") || "explainer";
}

export class Library {
	#stop = new AbortController();
	/** Renders run one at a time: each takes the whole machine. */
	#line = Promise.resolve();

	/** `sources`: the folder walkthroughs may bundle files from. */
	constructor({ folder, sources }) {
		this.folder = path.resolve(folder);
		this.sources = path.resolve(sources);
	}

	/** Stops the renders under way. */
	close() {
		this.#stop.abort();
	}

	async list() {
		const rows = [];
		for (const id of await entries(this.folder)) {
			const markdown = ID.test(id) ? await readText(path.join(this.folder, id, "explainer.md")) : undefined;
			if (markdown === undefined) continue;
			const { mtime } = await stat(path.join(this.folder, id, "explainer.md"));
			const versions = await this.#versions(id);
			const row = { id, version: versions.at(-1) ?? 1, changed: mtime.toISOString(), page: this.#file(id, "index.html") };
			try {
				rows.push({ ...row, title: titleOf(markdown) ?? id, format: formatOf(markdown) });
			} catch (error) {
				rows.push({ ...row, title: id, problem: error.message });
			}
		}
		return rows.sort((a, b) => b.changed.localeCompare(a.changed));
	}

	async read(id, version) {
		const now = await this.#changing(id, () => this.#settle(id));
		if (version === undefined || version === now.version) return { id, ...now };
		const markdown = await readText(this.#file(id, "versions", `${version}.md`));
		if (markdown === undefined) throw new Error(`${id} has no version ${version}; its newest is ${now.version}`);
		return { id, version, markdown };
	}

	/**
	 * How an explainer stands, changing nothing: `markdown` as the file is now, `edited` while an edit by hand is no
	 * version yet, and the newest render.
	 */
	async peek(id) {
		const [markdown, found] = await Promise.all([readText(this.#file(id, "explainer.md")), stat(this.#file(id, "explainer.md")).catch(missing)]);
		if (markdown === undefined || found === undefined) throw new Error(`no explainer ${id}`);
		const numbers = await this.#versions(id);
		const versions = [];
		for (const version of numbers) versions.push({ version, at: (await stat(this.#file(id, "versions", `${version}.md`))).mtime.toISOString() });
		const newest = numbers.at(-1);
		const edited = newest === undefined || (await this.version(id, newest)) !== markdown;
		return { id, folder: this.#file(id), changed: found.mtime.toISOString(), markdown, versions, edited, render: await this.#newestRender(id) };
	}

	/** The Markdown of a version, `undefined` when there is none. */
	version(id, version) {
		return readText(this.#file(id, "versions", `${version}.md`));
	}

	/** The folder of the newest render that left the file `name`. */
	async rendered(id, name) {
		for (const version of (await this.#rendered(id)).reverse()) {
			const folder = this.#file(id, "render", `v${version}`);
			if (RENDERED_FILE.test(name) && (await stat(renderedPath(folder, name)).catch(missing)) !== undefined) return folder;
		}
		return undefined;
	}

	/** Writes the next version of `id`, or a new explainer named by its title. */
	async write({ id, markdown }) {
		if (id !== undefined) return this.#changing(id, () => this.#next(id, markdown));
		const built = await this.#build(markdown);
		const name = await this.#claim(idOf(built.title));
		return this.#changing(name, () => this.#next(name, markdown, built), { fresh: true });
	}

	async edit({ id, edits }) {
		return this.#changing(id, async () => this.#next(id, applyEdits((await this.#settle(id)).markdown, edits)));
	}

	/**
	 * Renders the newest version, once: asked again, it answers how that render stands, or starts a failed one anew.
	 * Waits for the end for at most `wait` ms.
	 */
	async render(id, { wait = 40_000 } = {}) {
		const { version, folder } = await this.#changing(id, async () => {
			const { version, markdown } = await this.#settle(id);
			const format = formatOf(markdown);
			if (!renders(format)) throw new Error(`only one-pagers and videos render to files; this ${format} is ${this.#file(id, "index.html")}`);
			const folder = this.#file(id, "render", `v${version}`);
			const now = await this.#standing(folder);
			if (now === undefined || now.status === "failed") {
				await rm(folder, { recursive: true, force: true });
				await mkdir(folder, { recursive: true });
				await this.#stands(folder, "queued");
				this.#line = this.#line.then(() => this.#run(id, version, { format, markdown, folder })).catch((error) => console.error(error));
			}
			return { version, folder };
		});
		const late = Date.now() + wait;
		for (;;) {
			const now = await this.#standing(folder);
			if (now === undefined) throw new Error("the render was replaced by a newer version's");
			const { status, detail, files } = now;
			if (status === "done" || status === "failed" || Date.now() >= late) {
				return { id, version, status, detail, files: files.map((file) => ({ ...file, path: renderedPath(folder, file.name) })) };
			}
			await pause(POLL_MS);
		}
	}

	/** A picture of the newest render: `page.png`, or a video's beat (`000.png`). */
	async look(id, name) {
		if (!RENDERED_FILE.test(name) || !name.endsWith(".png")) throw new Error('a picture is "page.png", or a beat\'s number such as "000.png"');
		const newest = await this.#newest(id);
		const version = (await this.#rendered(id)).at(-1);
		if (version === undefined) throw new Error(`${id} has no render yet; render it first`);
		const file = renderedPath(this.#file(id, "render", `v${version}`), name);
		const bytes = await readFile(file).catch(missing);
		if (bytes === undefined) throw new Error(`the render of version ${version} has no ${name}`);
		if (bytes.length > PICTURE_MAX) throw new Error(`the picture is too large to show; it is ${file}`);
		return { version, newest, data: bytes.toString("base64") };
	}

	#file(id, ...parts) {
		if (!ID.test(id)) throw new Error(`not an explainer's id: ${JSON.stringify(id)}`);
		return path.join(this.folder, id, ...parts);
	}

	async #numbers(folder, pattern) {
		const found = (await entries(folder)).map((name) => pattern.exec(name)?.[1]).filter(Boolean);
		return found.map(Number).sort((a, b) => a - b);
	}

	#versions = (id) => this.#numbers(this.#file(id, "versions"), /^([1-9]\d*)\.md$/);
	#rendered = (id) => this.#numbers(this.#file(id, "render"), /^v([1-9]\d*)$/);

	async #newest(id) {
		const version = (await this.#versions(id)).at(-1);
		if (version === undefined) throw new Error(`no explainer ${id}; list shows them`);
		return version;
	}

	async #newestRender(id) {
		const version = (await this.#rendered(id)).at(-1);
		if (version === undefined) return null;
		const folder = this.#file(id, "render", `v${version}`);
		const now = await this.#standing(folder);
		return now === undefined ? null : { version, folder, status: now.status, detail: now.detail, files: now.files, at: now.at };
	}

	/** Makes the folder of a new explainer, under the first free name. */
	async #claim(name) {
		await mkdir(this.folder, { recursive: true });
		for (let n = 1; ; n++) {
			const id = n === 1 ? name : `${name}-${n}`;
			try {
				await mkdir(this.#file(id));
				return id;
			} catch (error) {
				if (error.code !== "EEXIST") throw error;
			}
		}
	}

	/** Runs `change` while no other server or call changes the explainer. */
	async #changing(id, change, { fresh = false } = {}) {
		if (!fresh && (await stat(this.#file(id, "explainer.md")).catch(missing)) === undefined) throw new Error(`no explainer ${id}; list shows them`);
		const lock = this.#file(id, ".lock");
		for (const late = Date.now() + LOCK_MS; ; await pause(25)) {
			try {
				await mkdir(lock);
				break;
			} catch (error) {
				if (error.code !== "EEXIST") throw error;
			}
			const held = await stat(lock).catch(missing);
			if (held !== undefined && Date.now() - held.mtimeMs > STALE_MS) await rm(lock, { recursive: true, force: true });
			else if (Date.now() > late) throw new Error(`${id} is being changed elsewhere; try again`);
		}
		try {
			return await change();
		} finally {
			await rm(lock, { recursive: true, force: true });
		}
	}

	/** Keeps explainer.md as a version when it is not the newest one. */
	async #keep(id) {
		const markdown = await readText(this.#file(id, "explainer.md"));
		const newest = (await this.#versions(id)).at(-1) ?? 0;
		if (newest > 0 && (await readText(this.#file(id, "versions", `${newest}.md`))) === markdown) return { version: newest, markdown, kept: false };
		await mkdir(this.#file(id, "versions"), { recursive: true });
		await put(this.#file(id, "versions", `${newest + 1}.md`), markdown);
		return { version: newest + 1, markdown, kept: true };
	}

	/** The newest version, with an edit by hand made one, and its page. */
	async #settle(id) {
		const { kept, ...now } = await this.#keep(id);
		if (!kept) return now;
		try {
			await put(this.#file(id, "index.html"), (await this.#build(now.markdown)).html);
			return now;
		} catch (error) {
			return { ...now, problem: `this version, edited by hand, does not build: ${error.message}` };
		}
	}

	async #next(id, markdown, built) {
		const { html, format, title, notes } = built ?? (await this.#build(markdown));
		if ((await readText(this.#file(id, "explainer.md"))) !== undefined) await this.#keep(id);
		// In this order a server that dies in between leaves the new text as an edit by hand, never the old one as newest.
		await put(this.#file(id, "explainer.md"), markdown);
		const { version } = await this.#keep(id);
		await put(this.#file(id, "index.html"), html);
		return { id, version, format, title: title ?? id, notes, page: this.#file(id, "index.html"), source: this.#file(id, "explainer.md") };
	}

	/** The page a person keeps: a walkthrough's has its own tutor, and the files it teaches from. */
	async #build(markdown) {
		const css = { book: await shipped("book.css"), onepager: await shipped("onepager.css") };
		const built = buildExplainer(markdown, css);
		if (built.format !== "walkthrough") return built;
		const { html, stats } = buildWalkthrough(markdown.replace(/\r\n/g, "\n"), {
			cwd: this.#sourcesRoot(markdown),
			confined: true,
			css: css.book + (await shipped("walkthrough/walkthrough.css")),
			runtime: await shipped("walkthrough/dist/runtime.js"),
		});
		const kb = Math.round(stats.sourceBytes / 1024);
		return { ...built, html, notes: [`${stats.concepts} concepts, ${stats.checks} check questions, ${stats.files} source files (${kb} KB) from ${this.sources}`] };
	}

	/** A server started outside a project has a home or root folder as its own, which no page may take files from. */
	#sourcesRoot(markdown) {
		const wide = this.sources === path.parse(this.sources).root || this.sources === homedir();
		if (wide && /^sources:/m.test(markdown)) throw new Error(`sources: ${this.sources} is no project; start the server with --sources <project folder>`);
		return this.sources;
	}

	/** How the render in `folder` stands; one whose server died has failed. */
	async #standing(folder) {
		const text = await readText(path.join(folder, "status.json"));
		if (text === undefined) return undefined;
		const now = JSON.parse(text);
		if (now.status === "done" || now.status === "failed") return now;
		if (alive(now.server) && Date.now() - Date.parse(now.at) < SILENT_MS) return now;
		return { ...now, status: "failed", detail: "The render was interrupted. Render again." };
	}

	#stands = (folder, status, detail = "", files = []) =>
		put(path.join(folder, "status.json"), JSON.stringify({ status, detail, files, server: process.pid, at: new Date().toISOString() }));

	async #run(id, version, { format, markdown, folder }) {
		const signal = this.#stop.signal;
		if (signal.aborted) return;
		await this.#stands(folder, "running");
		// The lines come faster than files are written; each waits for the one before.
		let told = Promise.resolve();
		const line = (text) => {
			told = told.then(() => this.#stands(folder, "running", text)).catch(() => {});
		};
		let status = "done";
		let detail;
		try {
			detail = await renderFiles({ cli: ROOT, format, markdown, folder, signal, line });
		} catch (error) {
			status = "failed";
			detail = error.message;
		}
		await told;
		// A page that does not fit still leaves its picture, which shows why.
		await this.#stands(folder, status, detail, await renderedFiles(folder, format));
		for (const old of await this.#rendered(id)) {
			if (old < version) await rm(this.#file(id, "render", `v${old}`), { recursive: true, force: true });
		}
	}
}

function alive(pid) {
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		return error.code === "EPERM";
	}
}
