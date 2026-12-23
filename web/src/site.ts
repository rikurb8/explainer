export const REPOSITORY = "https://github.com/rikurb8/explainer";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
/** An address on this site, wherever it is hosted: `path` starts with a slash. */
export const at = (path: string) => `${BASE}${path}`;

export const FORMATS = { book: "Books", onepager: "One-pagers", walkthrough: "Walkthroughs", video: "Videos" } as const;
export type Format = keyof typeof FORMATS;

/** The docs in reading order, by file name. */
export const DOCS = [
	{ label: "Start here", pages: ["getting-started", "mcp", "library"] },
	{ label: "Make something", pages: ["books", "onepagers", "walkthroughs", "videos", "review-loop"] },
	{ label: "Maintain", pages: ["editing-this-site"] },
] as const;

export type Shot = { readonly src: string; readonly srcSet: string; readonly width: number; readonly height: number };
