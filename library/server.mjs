#!/usr/bin/env node
// The local library in a browser: the explainers agents keep through the MCP server (store.mjs) and, with --runs, the
// archives of video.mjs (runs.mjs). It only reads, and only answers this machine. The page is built into app/ from
// web/library/ (npm run library:build).
// Usage: node library/server.mjs [--library DIR] [--runs DIR] [--port N] [--allow-host HOST] [--no-open]
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, readFileSync, realpathSync } from "node:fs";
import { open, realpath } from "node:fs/promises";
import { createServer } from "node:http";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { buildExplainer, fitted } from "../lib/explainer.mjs";
import { RENDERED_FILE, renderedPath } from "../lib/files.mjs";
import { isName, listRuns, readRun } from "./runs.mjs";
import { ID, Library } from "./store.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = path.join(HERE, "app");
const PORT = 4747;
const MIMES = { html: "text/html; charset=utf-8", js: "text/javascript", css: "text/css", svg: "image/svg+xml", woff2: "font/woff2", txt: "text/plain; charset=utf-8", png: "image/png", pdf: "application/pdf", mp4: "video/mp4", vtt: "text/vtt" };

/** The library's own page: its own files, and explainers only in frames. */
const APP_POLICY = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; media-src 'self'; connect-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
/**
 * An explainer's page: what an agent wrote may run and load libraries, as it does from a file, in an origin of its own
 * (the sandbox) that can read nothing of the library, in a frame or opened by itself.
 */
const PAGE_POLICY = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' https:; style-src 'unsafe-inline' https:; img-src data: blob: https:; font-src data: https:; media-src data: blob: https:; connect-src https:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'; sandbox allow-scripts allow-popups";
/** A page shown small in the list: no scripts and nothing from the network. */
const STILL_POLICY = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; frame-ancestors 'self'; sandbox";

const styles = { book: readFileSync(path.join(HERE, "../book.css"), "utf8"), onepager: readFileSync(path.join(HERE, "../onepager.css"), "utf8") };

class Refused extends Error {
	constructor(status, message) {
		super(message);
		this.status = status;
	}
}
const absent = () => new Refused(404, "There is nothing here.");

/** What stands for a text: a changed one has another. */
const stampOf = (text) => createHash("sha256").update(text).digest("hex").slice(0, 16);
/**
 * A walkthrough's own host. Its page keeps the reader's credentials and progress in the browser, by origin, so each has
 * one that no other explainer shares.
 */
export const hostOf = (id) => `w-${stampOf(id)}.localhost`;

function built(markdown) {
	try {
		return buildExplainer(markdown, styles);
	} catch (error) {
		return { problem: error.message };
	}
}

function page(markdown) {
	const made = built(markdown);
	if (made.problem !== undefined) return `<!doctype html><meta charset="utf-8"><title>Does not build</title><style>body{font:16px/1.5 system-ui;margin:3rem;max-width:40rem}</style><p>This version does not build.</p><pre style="white-space:pre-wrap">${made.problem.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`)}</pre>`;
	return made.format === "onepager" || made.format === "video" ? fitted(made.html) : made.html;
}

/** Serves the library in `folder`, and the runs in `runs`, on this machine's `port`. */
export async function serveLibrary({ folder, runs, port = 0, hosts = [] }) {
	const library = new Library({ folder, sources: folder });

	async function explainers() {
		const rows = await library.list();
		return Promise.all(
			rows.map(async ({ id, title, format, version, changed, problem }) => {
				const picture = format === "onepager" ? "page.png" : format === "video" ? "000.png" : undefined;
				const shown = picture !== undefined && (await library.rendered(id, picture)) !== undefined;
				return { id, title, format, version, changed, problem, picture: shown ? picture : undefined };
			}),
		);
	}

	async function explainer(id) {
		const now = await library.peek(id).catch((error) => {
			if (/^no explainer/.test(error.message)) throw absent();
			throw error;
		});
		const { html: _html, format, title, notes, problem } = built(now.markdown);
		const { folder: rendered, ...render } = now.render ?? {};
		return {
			id,
			folder: now.folder,
			title: title ?? id,
			format,
			problem,
			notes: notes ?? [],
			changed: now.changed,
			markdown: now.markdown,
			stamp: stampOf(now.markdown),
			versions: now.versions,
			edited: now.edited,
			render: now.render === null ? null : render,
			run: rendered !== undefined && format === "video" ? await readRun(path.join(rendered, "video")) : undefined,
			// Where the walkthrough's real page is; its frame shows only its beginning.
			tutor: format === "walkthrough" ? `http://${hostOf(id)}:${server.address().port}/` : undefined,
		};
	}

	async function markdownOf(id, version) {
		const markdown = version === "now" ? (await library.peek(id).catch(() => undefined))?.markdown : /^[1-9]\d{0,8}$/.test(version) ? await library.version(id, Number(version)) : undefined;
		if (markdown === undefined) throw absent();
		return markdown;
	}

	const runFolder = (name) => {
		if (runs === undefined || !isName(name)) throw absent();
		return path.join(runs, name);
	};

	/** The answer to a request on the library's own host, by its path's parts. */
	async function answer(parts, request, response) {
		const [first = "", second, third, ...more] = parts;
		if (more.length > 0) throw absent();
		if (["", "e", "r", "runs"].includes(first)) return send(response, 200, "html", readFileSync(path.join(APP, "index.html")), { "Content-Security-Policy": APP_POLICY });
		if (first === "app") {
			const file = parts.slice(1).join("/");
			return sendFile(request, response, APP, path.join(APP, file), { "Cache-Control": file.startsWith("assets/") ? "max-age=31536000, immutable" : "no-cache" });
		}
		if (first === "api") {
			if (second === "library" && third === undefined) return json(response, { folder: library.folder, runs: runs !== undefined, explainers: await explainers() });
			if (second === "runs" && third === undefined) return json(response, { folder: runs ?? null, runs: runs === undefined ? [] : await listRuns(runs) });
			if (second === "runs") {
				const run = await readRun(runFolder(third));
				if (run === undefined) throw absent();
				return json(response, { name: third, folder: runFolder(third), ...run });
			}
			if (second === "explainers" && third !== undefined) return json(response, await explainer(idFrom(third)));
			throw absent();
		}
		if (second === undefined || third === undefined) throw absent();
		if (first === "markdown") return send(response, 200, "txt", await markdownOf(idFrom(second), third));
		if (first === "page") return send(response, 200, "html", page(await markdownOf(idFrom(second), third)), { "Content-Security-Policy": PAGE_POLICY });
		if (first === "still") return send(response, 200, "html", page(await markdownOf(idFrom(second), third)).replace(/<script[\s\S]*?<\/script>/gi, ""), { "Content-Security-Policy": STILL_POLICY });
		if (first === "file") {
			if (!RENDERED_FILE.test(third)) throw absent();
			const rendered = await library.rendered(idFrom(second), third);
			if (rendered === undefined) throw absent();
			return sendFile(request, response, library.folder, renderedPath(rendered, third));
		}
		if (first === "run") {
			if (!/^(video\.mp4|captions\.vtt|\d{3}\.png)$/.test(third)) throw absent();
			return sendFile(request, response, runs, path.join(runFolder(second), third.endsWith(".png") ? "assets" : "", third));
		}
		throw absent();
	}

	const idFrom = (part) => {
		if (!ID.test(part)) throw absent();
		return part;
	};

	const server = createServer(async (request, response) => {
		response.setHeader("X-Content-Type-Options", "nosniff");
		response.setHeader("Referrer-Policy", "no-referrer");
		response.setHeader("Cross-Origin-Resource-Policy", "same-origin");
		try {
			if (request.method !== "GET" && request.method !== "HEAD") throw new Refused(405, "This library only reads.");
			const host = (request.headers.host ?? "").toLowerCase();
			const { port: own } = server.address();
			const url = new URL(request.url, "http://library");
			if (host.endsWith(`.localhost:${own}`)) {
				const walkthrough = (await library.list()).find(({ id, format }) => format === "walkthrough" && `${hostOf(id)}:${own}` === host);
				if (walkthrough === undefined || url.pathname !== "/") throw absent();
				return await sendFile(request, response, library.folder, walkthrough.page, { "Content-Security-Policy": "frame-ancestors 'none'" });
			}
			// Another site may point its own name at this machine; it is not let in under it.
			if (![`127.0.0.1:${own}`, `localhost:${own}`, ...hosts].includes(host)) throw new Refused(403, "This library is not served under this name.");
			if (request.headers.origin !== undefined && new URL(request.headers.origin === "null" ? "null:" : request.headers.origin).host !== host) throw new Refused(403, "Another site may not read this library.");
			await answer(url.pathname.split("/").slice(1).map(decodeURIComponent), request, response);
		} catch (error) {
			const status = error instanceof Refused ? error.status : error instanceof URIError || error.code === "ERR_INVALID_URL" ? 400 : 500;
			if (status === 500) console.error(error);
			if (response.headersSent) response.destroy();
			else send(response, status, "txt", status === 500 ? "The library could not answer; its terminal says why." : error.message);
		}
	});
	await new Promise((resolve, reject) => {
		server.once("error", reject);
		server.listen(port, "127.0.0.1", resolve);
	});
	return { url: `http://localhost:${server.address().port}/`, close: () => new Promise((resolve) => (server.close(resolve), server.closeAllConnections())) };
}

const json = (response, value) => send(response, 200, "json", JSON.stringify(value));

function send(response, status, kind, body, headers = {}) {
	response.writeHead(status, { "Content-Type": kind === "json" ? "application/json" : MIMES[kind], "Content-Length": Buffer.byteLength(body), "Cache-Control": "no-store", ...headers });
	response.end(response.req.method === "HEAD" ? undefined : body);
}

/** Sends `file`, or the part a player asks for, when it is a file below `root` with links followed. */
async function sendFile(request, response, root, file, headers = {}) {
	const real = await realpath(file).catch(() => undefined);
	if (real === undefined || !real.startsWith(realpathSync(root) + path.sep)) throw absent();
	const handle = await open(real);
	try {
		const found = await handle.stat();
		if (!found.isFile()) throw absent();
		const { size } = found;
		let [start, end] = [0, size - 1];
		const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? "");
		if (range !== null && (range[1] !== "" || range[2] !== "")) {
			if (range[1] === "") start = Math.max(0, size - Number(range[2]));
			else [start, end] = [Number(range[1]), range[2] === "" ? size - 1 : Math.min(Number(range[2]), size - 1)];
			if (start > end) {
				response.setHeader("Content-Range", `bytes */${size}`);
				throw new Refused(416, "The file has no such part.");
			}
			response.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
		}
		response.writeHead(range === null ? 200 : 206, {
			"Content-Type": MIMES[path.extname(real).slice(1)] ?? "application/octet-stream",
			"Content-Length": size === 0 ? 0 : end - start + 1,
			"Accept-Ranges": "bytes",
			"Cache-Control": "no-cache",
			...headers,
		});
		if (request.method === "HEAD" || size === 0) return void response.end();
		await new Promise((resolve) => {
			const stream = createReadStream(real, { start, end });
			stream.on("error", () => response.destroy());
			response.on("close", () => (stream.destroy(), resolve()));
			stream.pipe(response);
		});
	} finally {
		await handle.close();
	}
}

async function main() {
	const { values } = parseArgs({
		options: {
			library: { type: "string", default: path.join(homedir(), "Explainers") },
			runs: { type: "string" },
			port: { type: "string" },
			"allow-host": { type: "string", multiple: true, default: [] },
			"no-open": { type: "boolean", default: false },
		},
	});
	const options = { folder: path.resolve(values.library), runs: values.runs === undefined ? undefined : path.resolve(values.runs), hosts: values["allow-host"].map((host) => host.toLowerCase()) };
	const first = Number(values.port ?? PORT);
	if (!Number.isInteger(first) || first < 0 || first > 65_535) throw new Error(`--port: not a port: ${values.port}`);
	// The address stays the same where it can: a walkthrough's progress is kept under it.
	for (let port = first; ; port++) {
		try {
			const { url } = await serveLibrary({ ...options, port });
			console.log(`Library: ${url}\n${options.folder}${options.runs === undefined ? "" : `\n${options.runs}`}\nCtrl+C stops it.`);
			if (!values["no-open"]) opened(url);
			return;
		} catch (error) {
			if (error.code !== "EADDRINUSE" || values.port !== undefined || port >= first + 20) throw error;
		}
	}
}

function opened(url) {
	const [command, ...args] = process.platform === "darwin" ? ["open", url] : process.platform === "win32" ? ["cmd", "/c", "start", "", url] : ["xdg-open", url];
	execFile(command, args, () => {});
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
	try {
		await main();
	} catch (error) {
		console.error(error.code === "EADDRINUSE" ? "The port is in use; give another with --port." : `${error.message}\nusage: node library/server.mjs [--library DIR] [--runs DIR] [--port N] [--allow-host HOST] [--no-open]`);
		process.exitCode = 1;
	}
}
