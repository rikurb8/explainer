import react from "@astrojs/react";
import { defineConfig } from "astro/config";

// SITE and BASE are for the host: https://example.org and /explainer, say.
export default defineConfig({
	...(process.env.SITE ? { site: process.env.SITE } : {}),
	base: process.env.BASE ?? "/",
	trailingSlash: "always",
	integrations: [react()],
	devToolbar: { enabled: false },
	vite: {
		// The renderer and the stylesheets are the repository's own, one folder up.
		server: { fs: { allow: [".."] } },
		ssr: { noExternal: [/^@earendil-works\//] },
	},
});
