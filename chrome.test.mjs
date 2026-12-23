import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { findChrome } from "./lib/chrome.mjs";
import { buildOnepager } from "./lib/onepager.mjs";
import { checkOnepager } from "./lib/onepager-check.mjs";

/** A Chrome that notes each launch and aborts the first `crashes` of them, then does what a page's check needs. */
function fakeChrome(folder, crashes, exit = "kill -ABRT $$") {
	const file = path.join(folder, "chrome"), log = path.join(folder, "launches");
	writeFileSync(file, `#!/bin/sh
echo x >> '${log}'
[ $(wc -l < '${log}') -le ${crashes} ] && ${exit}
for arg in "$@"; do case "$arg" in
--screenshot=*) echo png > "\${arg#--screenshot=}";;
--print-to-pdf=*) echo pdf > "\${arg#--print-to-pdf=}";;
--dump-dom) echo '<body data-fit="%7B%22over%22%3A%5B%5D%2C%22fill%22%3A90%7D">';;
esac; done
`);
	chmodSync(file, 0o755);
	return { file, launches: () => readFileSync(log, "utf8").split("\n").length - 1 };
}

const { html, size } = buildOnepager("---\ntitle: T\n---\n# One\nText.\n", "");

test("a Chrome that aborts at its launch is started again, a bounded number of times", (t) => {
	const folder = mkdtempSync(path.join(tmpdir(), "chrome-"));
	t.after(() => rmSync(folder, { recursive: true, force: true }));
	const output = path.join(folder, "page.html");
	const twice = fakeChrome(folder, 2);
	assert.equal(checkOnepager(html, size, output, twice.file).fill, 90);
	assert.ok(existsSync(path.join(folder, "page.pdf")));
	assert.equal(twice.launches(), 5);
	rmSync(path.join(folder, "launches"));
	const always = fakeChrome(folder, 99);
	assert.throws(() => checkOnepager(html, size, output, always.file));
	assert.equal(always.launches(), 3);
});

test("a Chrome that fails otherwise is not started again", (t) => {
	const folder = mkdtempSync(path.join(tmpdir(), "chrome-"));
	t.after(() => rmSync(folder, { recursive: true, force: true }));
	const failing = fakeChrome(folder, 99, "exit 1");
	assert.throws(() => checkOnepager(html, size, path.join(folder, "page.html"), failing.file));
	assert.equal(failing.launches(), 1);
});

test("Chrome is CHROME_PATH, else where the platform keeps it", (t) => {
	const folder = mkdtempSync(path.join(tmpdir(), "chrome-"));
	t.after(() => rmSync(folder, { recursive: true, force: true }));
	const chromium = path.join(folder, "chromium");
	writeFileSync(chromium, "");
	assert.equal(findChrome({ CHROME_PATH: "/x/chrome", PATH: folder }, "linux"), "/x/chrome");
	assert.notEqual(findChrome({ PATH: folder }, "linux"), chromium);
	chmodSync(chromium, 0o755);
	assert.equal(findChrome({ PATH: `/nowhere${path.delimiter}${folder}` }, "linux"), chromium);
	assert.match(findChrome({}, "darwin"), /Google Chrome$/);
});
