// Markdown to pages: which format, and what a reader never gets.
import assert from "node:assert/strict";
import { it } from "node:test";
import { built, formatOf } from "../src/pages.ts";

const COURSE = `---
title: T
kind: walkthrough
sources:
  - a.md
---
:::intro
Hello.
:::
# First {#first}
Secret notes.
:::check
1. Why?
+++ answers
1. Because.
:::
# Second {#second}
More.
`;

it("tells formats apart and builds each without the tutor's secrets", () => {
	const styles = { book: "", onepager: "" };
	assert.equal(formatOf("# One\nText."), "book");
	assert.throws(() => formatOf("---\nkind: song\n---\n"), /unknown "song"/);
	const { html, concepts } = built(COURSE, styles);
	assert.deepEqual(
		concepts.map(({ id }) => id),
		["first", "second"],
	);
	assert.ok(html.includes("Hello.") && html.includes("Second"));
	assert.ok(!html.includes("Because") && !html.includes("Secret") && !html.includes("Why?"));
	assert.match(built("---\nkind: onepager\n---\n# A\nB\n", styles).html, /class="onepager brief"/);
	const video = "---\nkind: video\ntts-provider: say\n---\n# A\nB\n:::narration\nHi.\n:::\n";
	assert.match(built(video, styles).html, /beatCounts/);
	assert.throws(() => built("# A\n:::nope\nx\n:::\n", styles), /unknown directive :::nope/);
});
