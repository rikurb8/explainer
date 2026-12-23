// The local library's page, built into ../library/app and committed, so the library runs from a clone without an install.
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
	root: at("library"),
	base: "/app/",
	publicDir: at("library/public"),
	plugins: [react()],
	build: { outDir: at("../library/app"), emptyOutDir: true, assetsInlineLimit: 0 },
	server: { fs: { allow: [at("..")] }, proxy: Object.fromEntries(["/api", "/page", "/still", "/file", "/run", "/markdown"].map((path) => [path, "http://localhost:4747"])) },
});
