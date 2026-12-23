import assert from "node:assert/strict";
import test from "node:test";
import { buildOnepager } from "./lib/onepager.mjs";
import { NONCE, sealed } from "./lib/seal.mjs";
import { parseVideo, storyboardPage } from "./lib/storyboard.mjs";

const raw = '<script>\nconst beatCounts = [];location="file:///etc/hosts"</script><META http-equiv="refresh" content="0;url=file:///etc/hosts">';

test("a sealed page gives the Markdown's scripts no nonce and drops its metas", () => {
	const html = sealed(buildOnepager(`---\ntitle: T\n---\n# One\n:::raw\n${raw}\n:::\n`, "").html);
	assert.ok(!html.includes(`<script nonce="${NONCE}">`));
	assert.equal(html.match(/<meta/gi).length, 2);
	assert.ok(html.startsWith('<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy"'));
});

test("a sealed storyboard runs only its own script", () => {
	const video = parseVideo(`# One\n:::raw\n${raw}\n:::\n:::narration\nHello.\n:::\n`);
	const html = sealed(storyboardPage(video, ""), { storyboard: true });
	const parts = html.split(`<script nonce="${NONCE}">`);
	assert.equal(parts.length, 2);
	assert.match(parts[1], /^\nconst beatCounts = \[1\]/);
});
