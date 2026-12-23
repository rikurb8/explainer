// The plugin as a Pi loads it.
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after } from "node:test";
import { fileURLToPath } from "node:url";

const HERE = fileURLToPath(new URL("../", import.meta.url));
// A copy without node_modules: the development copy of Pi Roam in there holds plugins, which may not lie in a plugin.
export const ROOT = mkdtempSync(join(tmpdir(), "explainer-plugin-"));
for (const part of ["src", "lib", "reference", "review", "examples/durable", "examples/video/fireship.md"])
	cpSync(join(HERE, part), join(ROOT, part), { recursive: true });
for (const file of ["package.json", "plugin.json", "README.md", "SKILL.md", "template.md"])
	cpSync(join(HERE, file), join(ROOT, file));
for (const file of ["book.css", "onepager.css", "build.mjs", "video.mjs"]) cpSync(join(HERE, file), join(ROOT, file));
after(() => rmSync(ROOT, { recursive: true, force: true }));
