// The examples the site shows, all from ../examples. `source` is the Markdown it was made from; `scripts/gallery.mjs`
// builds the pages and copies the files into public/examples/<id>/, `scripts/shots.mjs` makes the pictures.
/**
 * @typedef {object} Example
 * @property {string} id
 * @property {"book" | "onepager" | "walkthrough" | "video"} format
 * @property {string} title
 * @property {string} kind What it is, in a word or two.
 * @property {string} description
 * @property {string} source
 * @property {string} [files] A one-pager's files, without their ending.
 * @property {string} [video]
 * @property {string} [captions]
 * @property {number} [still] The second of a video its picture is from.
 * @property {string} [note] What to know before opening it.
 */

/** @type {readonly Example[]} */
export const EXAMPLES = [
	{
		id: "coming-back",
		format: "book",
		title: "Coming Back",
		kind: "Book",
		description: "How a pi-durable agent survives a crash, told through one evening's work. Written from the library's README.",
		source: "durable/book.md",
	},
	{
		id: "durable-brief",
		format: "onepager",
		title: "pi-durable in one page",
		kind: "Brief",
		description: "The same subject on one A4 page: the problem, one answered input, and what survives.",
		source: "durable/brief.md",
		files: "durable/brief",
	},
	{
		id: "durable-poster",
		format: "onepager",
		title: "Commit first, then run",
		kind: "Poster",
		description: "One claim and three numbers, to be read from across the room. A3.",
		source: "durable/poster.md",
		files: "durable/poster",
	},
	{
		id: "durable-cheatsheet",
		format: "onepager",
		title: "pi-durable cheat sheet",
		kind: "Cheat sheet",
		description: "Install, define a tool, fork a conversation: a dense landscape page for the wall beside the screen.",
		source: "durable/cheatsheet.md",
		files: "durable/cheatsheet",
	},
	{
		id: "coming-back-tutor",
		format: "walkthrough",
		title: "Coming Back, with a tutor",
		kind: "Walkthrough",
		description: "A tutor in the page teaches the subject one concept at a time, asks, and grades your answers.",
		source: "durable/walkthrough.md",
		note: "The tutor needs a model: the page asks you to sign in to a provider or paste an API key, which stays in your browser.",
	},
	{
		id: "picture-book",
		format: "book",
		title: "The Elves and the Markdown Maker",
		kind: "Picture book",
		description: "Mara writes the words, something else does the making. Eleven hand-drawn spreads, and a machine on page five that works.",
		source: "picture-book/book.md",
	},
	{
		id: "markdown-to-video",
		format: "video",
		title: "Markdown to video",
		kind: "Video",
		description: "A fast, narrated storyboard about how these videos are made. Its spoken words light up as they are said.",
		source: "video/fireship.md",
		video: "video/fireship.mp4",
		captions: "video/fireship.vtt",
		still: 1,
		note: "Narrated by the offline macOS voice.",
	},
	{
		id: "slant",
		format: "video",
		title: "Introducing Slant",
		kind: "Launch film",
		description: "A launch film for a trading desk that does not exist. The storyboard is the script; the scenes are hand-made.",
		source: "video/showcase/slant/storyboard.md",
		video: "video/showcase/videos/slant-hyperframes.mp4",
		still: 12,
		note: "Rendered with HyperFrames from an explainer storyboard. Slant, its prices and its volume are invented.",
	},
	{
		id: "consistent-hashing",
		format: "video",
		title: "Consistent hashing",
		kind: "Film",
		description: "Add a fifth cache server and 83% of the keys move, or 25% on a hash ring. The numbers come from a model that runs.",
		source: "video/showcase/hashing/storyboard.md",
		video: "video/showcase/videos/hashing-hyperframes.mp4",
		still: 20,
		note: "Rendered with HyperFrames from an explainer storyboard.",
	},
	{
		id: "event-loop",
		format: "video",
		title: "The event loop",
		kind: "Film",
		description: "Four lines of JavaScript print A D C B. Why microtasks run before the next task.",
		source: "video/showcase/eventloop/storyboard.md",
		video: "video/showcase/videos/eventloop-hyperframes.mp4",
		still: 14,
		note: "Rendered with HyperFrames from an explainer storyboard.",
	},
];
