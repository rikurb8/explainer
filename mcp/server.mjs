#!/usr/bin/env node
// The explainer MCP server, over stdio: tools on a library of explainers (library/store.mjs), and the skill that says how to
// write them, served as a skill (MCP's Skills extension) and by the guide tool for clients without it.
// Usage: node mcp/server.mjs [--library DIR] [--sources DIR]
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { FORMATS } from "../lib/explainer.mjs";
import { GUIDES } from "../lib/guide.mjs";
import { ID, Library } from "../library/store.mjs";
import { McpServer, memorySkillFiles, serveStdio, SkillsExtension, z } from "./vendor/sdk.mjs";

const shipped = (file) => readFile(new URL(`../${file}`, import.meta.url), "utf8");
const { version } = JSON.parse(await shipped("package.json"));

const options = readOptions();
const library = new Library({ folder: options.library, sources: options.sources });

const INSTRUCTIONS = `Explainers are books, one-pagers, walkthroughs and narrated videos, each written as one Markdown text and kept in a library of plain files at ${library.folder}, every version included.
Before writing one, load this server's explainer skill. If your client shows no such skill, call guide with topic "format", then with the format you write.
Then write, fix what the build refuses or notes, and for a one-pager or a video render and look at the pictures. Tell the person the path of the page.`;

/** Clients cut long answers; a guide or a book is read whole. */
const WHOLE = { _meta: { "anthropic/maxResultSizeChars": 500_000 } };
const READS = { readOnlyHint: true, openWorldHint: false };
const WRITES = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };

const id = z.string().regex(ID).describe("The explainer's id, from write or list");
const text = (...parts) => ({ content: parts.map((part) => ({ type: "text", text: typeof part === "string" ? part : JSON.stringify(part, null, 2) })) });

function addTools(server) {
	server.registerTool(
		"guide",
		{
			description:
				"Reads how to write explainers, for clients that don't show this server's skill: `format` (the rules and the Markdown; read it first), a format by its name (its own rules and an example), `template` (every directive) or `video-review`.",
			inputSchema: z.object({ topic: z.enum(Object.keys(GUIDES)) }),
			annotations: READS,
			...WHOLE,
		},
		async ({ topic }) => text(...(await Promise.all(GUIDES[topic].map(shipped)))),
	);
	server.registerTool(
		"list",
		{
			description: "Lists the library's explainers, the last changed first: id, title, format, newest version and the page's path.",
			inputSchema: z.object({ format: z.enum(FORMATS).optional() }),
			annotations: READS,
		},
		async ({ format }) => text((await library.list()).filter((row) => format === undefined || row.format === format)),
	);
	server.registerTool(
		"read",
		{
			description: "Reads an explainer's Markdown: `version`, or its newest when left out. A person may have edited it since you wrote it.",
			inputSchema: z.object({ id, version: z.number().int().min(1).optional() }),
			annotations: READS,
			...WHOLE,
		},
		async ({ id, version }) => {
			const { markdown, ...rest } = await library.read(id, version);
			return text(rest, markdown);
		},
	);
	server.registerTool(
		"write",
		{
			description:
				"Writes an explainer from its whole Markdown (the skill says how): a new one named by its title without `id`, else the next version of that one. " +
				"Answers its id, version, the page's path and the build's notes. Markdown that doesn't build is refused with the reason, and nothing changes.",
			inputSchema: z.object({ id: id.optional(), markdown: z.string().min(1).max(1024 * 1024) }),
			annotations: WRITES,
		},
		async (args) => text(await library.write(args)),
	);
	server.registerTool(
		"edit",
		{
			description:
				"Writes the next version of an explainer as the newest with `edits` applied in order: each `old` must occur exactly once, or nothing changes. Answers what write does.",
			inputSchema: z.object({ id, edits: z.array(z.object({ old: z.string().min(1), new: z.string() })).min(1).max(100) }),
			annotations: WRITES,
		},
		async (args) => text(await library.edit(args)),
	);
	server.registerTool(
		"render",
		{
			description:
				"Renders the newest version of a one-pager (PNG and PDF) or a video (MP4 and captions), and answers its status and the files' paths. " +
				"It waits for up to 40 seconds; on `queued` or `running` call it again to wait on. `failed` says why, such as the panels that don't fit. " +
				"A video's narration goes to Mistral's speech API when the server has MISTRAL_API_KEY; for private material set `tts-provider: say` (macOS). Render a video once its storyboard is settled.",
			inputSchema: z.object({ id }),
			annotations: { ...WRITES, openWorldHint: true },
		},
		async ({ id }) => {
			const now = await library.render(id);
			return { ...text(now), isError: now.status === "failed" };
		},
	);
	server.registerTool(
		"look",
		{
			description: "Shows a picture of an explainer's newest render: a one-pager's `page.png`, or a video's beat by its number from `000.png`.",
			inputSchema: z.object({ id, name: z.string().default("page.png") }),
			annotations: READS,
		},
		async ({ id, name }) => {
			const { version, newest, data } = await library.look(id, name);
			const of = version === newest ? `Version ${version}.` : `Version ${version}; version ${newest} is not rendered yet.`;
			return { content: [{ type: "text", text: of }, { type: "image", data, mimeType: "image/png" }] };
		},
	);
}

/** The skill as the repository has it, without what needs a shell: the tools do that here. */
async function skill() {
	const files = new Set([...Object.values(GUIDES).flat(), "review/code.md"]);
	const read = await Promise.all([...files].map(async (file) => [`explainer/${file}`, await shipped(file)]));
	return SkillsExtension.load(memorySkillFiles(Object.fromEntries(read)), { strict: true });
}

function readOptions() {
	try {
		const { values } = parseArgs({
			options: {
				library: { type: "string", default: path.join(homedir(), "Explainers") },
				sources: { type: "string", default: process.cwd() },
			},
		});
		return values;
	} catch (error) {
		console.error(`${error.message}\nusage: node mcp/server.mjs [--library DIR] [--sources DIR]`);
		process.exit(1);
	}
}

const extensions = [await skill()];
// A render's Chrome and ffmpeg end with the server, and the server with its client.
process.on("exit", () => library.close());
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => process.exit(0));
process.stdin.on("close", () => process.exit(0));
serveStdio(() => {
	const server = new McpServer({ name: "explainer", title: "Explainer", version }, { extensions, instructions: INSTRUCTIONS });
	addTools(server);
	return server;
});
