#!/usr/bin/env node
// Bundles the MCP SDK and zod into vendor/sdk.mjs, so the server runs from a clone without an npm install.
// Run after changing the versions: npm install --ignore-scripts && npm run build
import { copyFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const outfile = path.join(HERE, "vendor/sdk.mjs");
await build({
	stdin: {
		contents: `export { McpServer } from "@modelcontextprotocol/server";
export { serveStdio } from "@modelcontextprotocol/server/stdio";
export { memorySkillFiles, SkillsExtension } from "@modelcontextprotocol/server/ext/skills";
export * as z from "zod/v4";`,
		resolveDir: HERE,
	},
	outfile,
	bundle: true,
	format: "esm",
	platform: "node",
	target: "node22",
	minify: true,
	legalComments: "none",
	// Bundled CommonJS asks for Node's modules with require.
	banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);' },
	logLevel: "warning",
});
copyFileSync(path.join(HERE, "node_modules/@modelcontextprotocol/server/LICENSE"), path.join(HERE, "vendor/LICENSE-mcp-sdk"));
copyFileSync(path.join(HERE, "node_modules/zod/LICENSE"), path.join(HERE, "vendor/LICENSE-zod"));
console.log(`wrote ${path.relative(process.cwd(), outfile)} (${(statSync(outfile).size / 1024).toFixed(0)} KB)`);
