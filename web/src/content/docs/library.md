---
title: The library
description: See what your agents make, in your browser and on your machine.
---
The [MCP server](/docs/mcp/) keeps explainers as files in `~/Explainers`. The library
shows them.

## Open it

```sh
node /path/to/explainer/library/server.mjs
```

It opens `http://localhost:4747` and runs until you stop it with Ctrl+C. You need Node.js
22 or newer; there is nothing to install.

## What it shows

Every explainer, the last changed first, with a search and a filter. Open one to read it
beside its Markdown, go back to an earlier version, or download its PNG, PDF or MP4. For
a video it also shows each beat; press one to jump to it.

The page follows along. What an agent writes shows within five seconds, and so does what
you change in `explainer.md` with your own editor. When a render fails, the reason is at
the top.

The library only reads. To change an explainer, ask your agent or edit its file.

## Old video runs

`video.mjs` leaves an archive of every render. Point the library at the folder they are in:

```sh
node /path/to/explainer/library/server.mjs --runs runs
```

Runs that failed are there too, with the command that failed and what it said. Each run
has a command that renders its storyboard again with the voice it had, into a new folder.

## Options

| Option | Default | What it does |
| --- | --- | --- |
| `--library DIR` | `~/Explainers` | The library to show |
| `--runs DIR` | none | A folder of video runs to show as well |
| `--port N` | `4747`, or the next free one | Where it listens |
| `--no-open` | | Leaves your browser alone |

:::caution[Who can read it]
The library answers only this machine. Explainers are written by agents, so their pages
run in a sandbox that cannot reach the library. A walkthrough opened with its tutor has an
address of its own, `http://w-….localhost:4747`, as it keeps your credentials for a model
in the browser. Chrome and Firefox know such addresses; Safari may not.
:::
