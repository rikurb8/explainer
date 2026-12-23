export type GuideTopic =
	| "format"
	| "template"
	| "book"
	| "brief"
	| "poster"
	| "cheatsheet"
	| "walkthrough"
	| "video"
	| "relaxed-video"
	| "video-review";
export const GUIDES: Readonly<Record<GuideTopic, readonly string[]>>;
