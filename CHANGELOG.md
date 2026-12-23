# Changelog

## [Unreleased]

- An MCP server (`mcp/server.mjs`) for Claude Code and other clients: explainers in a library of plain files, every
  version kept, and the skill served with the tools.
- A local library (`library/server.mjs`): the explainers agents make, and old video runs, in the browser.
- A site (`web/`) in place of the documentation: a gallery with each example beside its Markdown, a playground for whole
  books, one-pagers, walkthroughs and storyboards, and the docs.
- A label between two boxes of a diagram no longer covers their borders.
- The skill is a short process with one reference per format; the command line has its own.
- Chrome is found on Linux and Windows without `CHROME_PATH`.
- `build.mjs` refuses a `kind` it doesn't know, and a video's storyboard, instead of making a book of it.

## [0.2.0]

- New explainers start from what they should explain: the agent writes them, in a session started for it where there is
  none.
- Ask for changes from the page, and turn one format into another.
- An agent's `render` waits for the result; a message comes only for one that takes long.

## [0.1.0]

- The Pi Roam plugin: books, one-pagers, walkthroughs and videos as things agents write and people open.
