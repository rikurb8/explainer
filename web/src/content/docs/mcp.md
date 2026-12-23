---
title: MCP server
description: Make explainers from Claude Code, Claude Desktop, VS Code and other MCP clients.
---
The MCP server gives an agent tools to write, render and look at explainers, and the
skill that says how to write them. It runs on your machine and keeps everything as
plain files.

## Add it to your client

You need Node.js 22 or newer and a clone of the repository. There is nothing to install.

For Claude Code:

```sh
claude mcp add explainer -s user -- node /path/to/explainer/mcp/server.mjs
```

For clients configured with JSON, such as Claude Desktop:

```json
{
  "mcpServers": {
    "explainer": {
      "command": "node",
      "args": ["/path/to/explainer/mcp/server.mjs"]
    }
  }
}
```

Then ask for what you want: "Make me a one-page brief of this project."

## Options

| Option | Default | What it does |
| --- | --- | --- |
| `--library DIR` | `~/Explainers` | Where explainers are kept |
| `--sources DIR` | the folder the client starts the server in | The project whose files a walkthrough may bundle |

Claude Desktop starts servers outside any project, so walkthroughs with `sources`
need `--sources` there.

## The library

Each explainer has a folder:

```text
~/Explainers/coming-back/
├── explainer.md    the newest version; edit it by hand if you like
├── index.html      the page
├── versions/       every version
└── render/         PNG and PDF, or MP4 and captions
```

An edit by hand becomes the next version the next time an agent uses the explainer.
Several chats can use one library at the same time. [See it in your browser](/docs/library/).

## The skill

Clients with [Skills over MCP](https://modelcontextprotocol.io/extensions/skills/overview)
load the writing instructions from the server. Claude Code does from version 2.1.331,
outside `claude -p`. In other clients the agent reads the same text with the `guide` tool.

:::caution[What leaves your machine]
A video's narration goes to Mistral's speech API when the server's environment has
`MISTRAL_API_KEY`. For private material set `tts-provider: say` in the storyboard (macOS).
Rendering loads nothing from the network, and leaves out scripts from the Markdown.
The page itself, `index.html`, keeps them: open only pages you trust.
:::
