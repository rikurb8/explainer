// The skill's own files by topic, for apps whose agents ask for them with a tool (the Pi Roam plugin, the MCP server),
// so that no app says anything else than the skill. Paths are relative to the repository.
const ONEPAGER = "reference/onepager.md";
const VIDEO = "reference/video.md";

export const GUIDES = {
	format: ["SKILL.md", "reference/markdown.md"],
	template: ["template.md"],
	book: ["reference/book.md", "examples/durable/book.md"],
	brief: [ONEPAGER, "examples/durable/brief.md"],
	poster: [ONEPAGER, "examples/durable/poster.md"],
	cheatsheet: [ONEPAGER, "examples/durable/cheatsheet.md"],
	walkthrough: ["reference/walkthrough.md", "examples/durable/walkthrough.md"],
	video: [VIDEO, "examples/video/fireship.md"],
	"relaxed-video": [VIDEO, "examples/video/explainer.md"],
	"video-review": ["review/review.md", "review/video.md"],
};
