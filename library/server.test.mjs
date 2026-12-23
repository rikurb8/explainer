import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { hostOf, serveLibrary } from "./server.mjs";
import { Library } from "./store.mjs";

async function stage(t) {
	const root = mkdtempSync(path.join(tmpdir(), "explainer-served-"));
	const folder = path.join(root, "library");
	const runs = path.join(root, "runs");
	const library = new Library({ folder, sources: root });
	const { id } = await library.write({ markdown: "---\ntitle: One\n---\n# A\nFirst.\n:::raw\n<script>document.title</script>\n:::\n" });
	await library.edit({ id, edits: [{ old: "First.", new: "Second." }] });
	const course = await library.write({ markdown: "---\ntitle: Course\nkind: walkthrough\n---\n# First\nTutor's secret.\n" });
	mkdirSync(path.join(runs, "one", "assets"), { recursive: true });
	writeFileSync(path.join(runs, "one", "manifest.json"), JSON.stringify({ formatVersion: 1, status: "completed", title: "Run" }));
	writeFileSync(path.join(runs, "one", "video.mp4"), "0123456789");
	writeFileSync(path.join(root, "secret.png"), "secret");
	symlinkSync(path.join(root, "secret.png"), path.join(runs, "one", "assets", "000.png"));
	const served = await serveLibrary({ folder, runs });
	t.after(async () => {
		await served.close();
		rmSync(root, { recursive: true, force: true });
	});
	const { port } = new URL(served.url);
	/** Asks as written: fetch would tidy the path and set the Host itself. */
	const ask = (at, { host = `localhost:${port}`, method = "GET", headers = {} } = {}) =>
		new Promise((resolve, reject) => {
			const call = request({ host: "127.0.0.1", port, path: at, method, headers: { host, ...headers } }, (response) => {
				let body = "";
				response.setEncoding("utf8").on("data", (chunk) => (body += chunk)).on("end", () => resolve({ status: response.statusCode, headers: response.headers, body }));
			});
			call.on("error", reject).end();
		});
	return { root, folder, id, course: course.id, port, ask };
}

const snapshot = (folder) => readdirSync(folder, { recursive: true }).sort().map((file) => [file, statSync(path.join(folder, file)).mtimeMs]);

test("the library shows what is in it, and changes nothing", async (t) => {
	const { folder, id, ask } = await stage(t);
	writeFileSync(path.join(folder, id, "explainer.md"), "---\ntitle: One\n---\n# A\nBy hand.\n");
	const before = snapshot(folder);
	const { explainers, runs } = JSON.parse((await ask("/api/library")).body);
	assert.deepEqual(explainers.map((row) => row.id).sort(), ["course", "one"]);
	assert.equal(runs, true);
	const one = JSON.parse((await ask("/api/explainers/one")).body);
	assert.deepEqual([one.title, one.format, one.edited, one.versions.map(({ version }) => version), one.render], ["One", "book", true, [1, 2], null]);
	assert.match((await ask("/page/one/now")).body, /By hand\./);
	assert.match((await ask("/page/one/1")).body, /First\./);
	assert.match((await ask("/markdown/one/2")).body, /Second\./);
	assert.equal(JSON.parse((await ask("/api/runs/one")).body).title, "Run");
	assert.match((await ask("/e/one")).body, /<div id="root"/);
	assert.deepEqual(snapshot(folder), before);
});

test("an explainer that does not build says so", async (t) => {
	const { folder, id, ask } = await stage(t);
	writeFileSync(path.join(folder, id, "explainer.md"), "# A\n:::nope\n<b>x\n:::\n");
	assert.match(JSON.parse((await ask("/api/explainers/one")).body).problem, /unknown directive :::nope/);
	const { status, body } = await ask("/page/one/now");
	assert.equal(status, 200);
	assert.match(body, /does not build/);
});

test("an explainer's page has no origin, and a still no scripts", async (t) => {
	const { ask, course } = await stage(t);
	assert.match((await ask("/page/one/now")).headers["content-security-policy"], /sandbox allow-scripts allow-popups$/);
	const still = await ask("/still/one/now");
	assert.match(still.headers["content-security-policy"], /; sandbox$/);
	assert.doesNotMatch(still.body, /<script/);
	assert.match((await ask("/")).headers["content-security-policy"], /script-src 'self';.*frame-ancestors 'none'/);
	// What the tutor knows is not on the page a reader sees first.
	assert.doesNotMatch((await ask(`/page/${course}/now`)).body, /secret/);
});

test("a walkthrough's page has a host of its own, with nothing else on it", async (t) => {
	const { ask, course, port } = await stage(t);
	const host = `${hostOf(course)}:${port}`;
	assert.equal(JSON.parse((await ask(`/api/explainers/${course}`)).body).tutor, `http://${host}/`);
	assert.match((await ask("/", { host })).body, /walkthrough-data/);
	for (const at of ["/api/library", "/page/one/now", "/e/one", "/app/index.html"]) assert.equal((await ask(at, { host })).status, 404, at);
	assert.equal((await ask("/", { host: `${hostOf("one")}:${port}` })).status, 404);
	assert.notEqual(hostOf("one"), hostOf(course));
});

test("other names, other sites and other methods are refused", async (t) => {
	const { ask, port } = await stage(t);
	for (const host of ["evil.example", `evil.example:${port}`, "localhost", `localhost:1`]) assert.equal((await ask("/api/library", { host })).status, 403, host);
	assert.equal((await ask("/api/library", { host: `127.0.0.1:${port}` })).status, 200);
	for (const origin of ["null", "https://evil.example", `http://${hostOf("course")}:${port}`]) assert.equal((await ask("/api/library", { headers: { origin } })).status, 403, origin);
	for (const method of ["POST", "PUT", "DELETE", "OPTIONS"]) assert.equal((await ask("/api/library", { method })).status, 405, method);
	assert.equal((await ask("/", { method: "HEAD" })).body, "");
	assert.equal((await ask("/api/library")).headers["cross-origin-resource-policy"], "same-origin");
});

test("nothing outside the folders is read", async (t) => {
	const { ask } = await stage(t);
	const outside = ["/run/one/000.png", "/run/..%2f..%2fetc/video.mp4", "/run/../secret.png", "/run/one/manifest.json", "/run/one/..%2f..%2fsecret.png", "/app/..%2fserver.mjs", "/app/../server.mjs", "/file/one/explainer.md", "/file/..%2fone/page.png", "/page/..%2fone/now", "/markdown/one/..%2f1", "/markdown/one/99", "/api/runs/..", "/api/runs/nowhere", "/api/explainers/nowhere", "/nowhere", "/e/one/two/three/four"];
	for (const at of outside) {
		const { status, body } = await ask(at);
		assert.equal(status, 404, at);
		assert.doesNotMatch(body, /secret/);
	}
	assert.equal((await ask("/api/runs/%E0%A4%A")).status, 400);
});

test("a player gets the parts it asks for", async (t) => {
	const { ask } = await stage(t);
	const part = async (range) => {
		const { status, headers, body } = await ask("/run/one/video.mp4", { headers: { range } });
		return [status, headers["content-range"], status === 416 ? "" : body];
	};
	assert.deepEqual(await part("bytes=2-4"), [206, "bytes 2-4/10", "234"]);
	assert.deepEqual(await part("bytes=7-"), [206, "bytes 7-9/10", "789"]);
	assert.deepEqual(await part("bytes=-3"), [206, "bytes 7-9/10", "789"]);
	assert.deepEqual(await part("bytes=5-99"), [206, "bytes 5-9/10", "56789"]);
	assert.deepEqual(await part("bytes=10-"), [416, "bytes */10", ""]);
	assert.equal((await ask("/run/one/video.mp4")).body, "0123456789");
});

test("the built page is whole, and carries its licenses", async (t) => {
	const { ask } = await stage(t);
	const { body } = await ask("/");
	const files = [...body.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1]);
	assert.ok(files.length >= 3);
	for (const file of files) assert.equal((await ask(file)).status, 200, file);
	assert.match(readFileSync(new URL("app/licenses.txt", import.meta.url), "utf8"), /OPEN FONT LICENSE/i);
});
