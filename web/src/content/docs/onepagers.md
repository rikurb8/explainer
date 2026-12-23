---
title: One-pagers
description: Build a brief, a poster, or a printable cheat sheet that is checked to fit one page.
---
A one-pager is a single fixed page: a brief for a feature or an architecture, a poster, or a cheat sheet.
It uses the same Markdown and directives as a book. The build checks that it fits and exports HTML, PNG, and PDF.

## Write the page

Each `# ` heading is one panel. `{span="2"}` widens a panel; `{.hero}` gives it the full width.

```markdown
---
title: pi-durable in one page
kind: onepager
style: brief
cover: Commit first, / then run
kicker: A brief · pi-durable 1.3.0
subtitle: How an agent comes back after a crash
stats:
  - 100 ms | most streamed output a crash loses
colophon: From the pi-durable 1.3.0 README.
---

# The problem {span="2"}

An agent that keeps state in memory loses it when the process dies.

# What survives

:::findings
1. **Everything is a commit.** Entries, documents and tasks change together.
:::
```

## Pick a style

| Style | For | Default size |
|---|---|---|
| `brief` | a feature or architecture at a glance, with one hero diagram | A4 portrait |
| `poster` | one idea, big type, few words | A3 portrait |
| `cheatsheet` | dense reference, by task, prints in black and white | A4 landscape |

Override the size with `size: a4`, `a3`, `letter` (each with `-landscape`), or pixels such as `1080x1350`.

## Build and check

```sh
node build.mjs brief.md        # brief.html, brief.png, brief.pdf
```

The build requires headless Chrome. It fails on overflowing headers, stats, footers, or panels and names any panel split across columns.
It warns when a style's word budget is exceeded or when the page is under 70% full. Set `CHROME_PATH` if Chrome is
not in the default macOS location. `--no-check` writes only the HTML.

Samples of all three styles, from the same source, are in `examples/durable/` (`brief.md`, `poster.md`,
`cheatsheet.md`).
