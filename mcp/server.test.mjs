// The server as a client runs it, over stdio.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import test from "node:test";
import { fileURLToPath } from "node:url";

const SERVER = fileURLToPath(new URL("server.mjs", import.meta.url));

function connect(t) {
	const folder = mkdtempSync(path.join(tmpdir(), "explainer-mcp-"));
	const child = spawn(process.execPath, [SERVER, "--library", path.join(folder, "library"), "--sources", folder], { stdio: ["pipe", "pipe", "inherit"] });
	t.after(() => {
		child.kill();
		rmSync(folder, { recursive: true, force: true });
	});
	const waiting = new Map();
	createInterface({ input: child.stdout }).on("line", (line) => {
		const message = JSON.parse(line);
		waiting.get(message.id)?.(message);
	});
	let last = 0;
	const send = (message) => child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
	const ask = (method, params = {}) =>
		new Promise((resolve) => {
			const id = ++last;
			waiting.set(id, resolve);
			send({ id, method, params });
		});
	return { child, send, ask };
}

async function legacy(t) {
	const client = connect(t);
	const { result } = await client.ask("initialize", { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "test", version: "1" } });
	client.send({ method: "notifications/initialized" });
	const call = async (name, args) => (await client.ask("tools/call", { name, arguments: args })).result;
	return { ...client, hello: result, call };
}

const META = {
	"io.modelcontextprotocol/protocolVersion": "2026-07-28",
	"io.modelcontextprotocol/clientInfo": { name: "test", version: "1" },
	"io.modelcontextprotocol/clientCapabilities": {},
};

test("an agent writes, edits and reads an explainer", async (t) => {
	const { hello, ask, call } = await legacy(t);
	assert.match(hello.instructions, /guide with topic "format"/);
	const { tools } = (await ask("tools/list")).result;
	assert.deepEqual(tools.map(({ name }) => name).sort(), ["edit", "guide", "list", "look", "read", "render", "write"]);

	const written = JSON.parse((await call("write", { markdown: "---\ntitle: Coming Back\n---\n# One\nText.\n" })).content[0].text);
	assert.equal(written.id, "coming-back");
	assert.ok(existsSync(written.page));
	const { id } = written;
	assert.equal(JSON.parse((await call("edit", { id, edits: [{ old: "Text.", new: "Better." }] })).content[0].text).version, 2);
	assert.match((await call("read", { id })).content[1].text, /Better\./);
	assert.equal(JSON.parse((await call("list", { format: "book" })).content[0].text).length, 1);
	assert.deepEqual(JSON.parse((await call("list", { format: "video" })).content[0].text), []);

	const refused = await call("write", { markdown: "# A\n:::nope\nx\n:::\n" });
	assert.equal(refused.isError, true);
	assert.match(refused.content[0].text, /unknown directive :::nope/);
});

test("the guide reads every topic", async (t) => {
	const { ask, call } = await legacy(t);
	const { tools } = (await ask("tools/list")).result;
	const topics = tools.find(({ name }) => name === "guide").inputSchema.properties.topic.enum;
	assert.ok(topics.includes("format") && topics.includes("cheatsheet"));
	for (const topic of topics) {
		const { content, isError } = await call("guide", { topic });
		assert.ok(!isError && content.every(({ text }) => text.length > 200), topic);
	}
});

test("the skill is served whole, with the digests of its files", async (t) => {
	const { ask } = connect(t);
	const { capabilities } = (await ask("server/discover", { _meta: META })).result;
	assert.ok(capabilities.extensions["io.modelcontextprotocol/skills"]);
	const { skills } = (await ask("skills/list", { _meta: META })).result;
	assert.deepEqual(skills.map(({ uri }) => uri), ["skill://explainer/SKILL.md"]);
	assert.equal(skills[0].frontmatter.name, "explainer");
	const files = new Map();
	for (const { uri, digest } of skills[0].resources) {
		const { contents } = (await ask("resources/read", { uri, _meta: META })).result;
		assert.equal(digest, `sha256:${createHash("sha256").update(contents[0].text).digest("hex")}`);
		files.set(uri.slice("skill://explainer/".length), contents[0].text);
	}
	assert.equal(files.get("SKILL.md"), readFileSync(new URL("../SKILL.md", import.meta.url), "utf8"));
	// What the skill sends an agent to is there; the command line's part is for agents with the repository.
	for (const [, file] of files.get("SKILL.md").matchAll(/`([\w/-]+\.md)`/g)) {
		if (file !== "reference/cli.md") assert.ok(files.has(file), file);
	}
});

test("the server ends with its client", async (t) => {
	const { child } = await legacy(t);
	child.stdin.end();
	assert.equal((await once(child, "exit"))[0], 0);
});
