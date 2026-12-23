# One-pagers

A one-pager is one fixed page that can be taken in at a glance. Set `kind: onepager` and a `style`. Read the example of
your style first: `examples/durable/brief.md`, `examples/durable/poster.md` or `examples/durable/cheatsheet.md`. The
same directives as in books work (`flow`, `sequence`, `figure`, `findings`, `stats`, `note`, `raw`); figures are not
numbered, nothing animates, and there is no table of contents.

```markdown
---
title: pi-durable in one page
kind: onepager
style: brief
size: a4
cover: Commit first, / then run
kicker: A brief · pi-durable 1.3.0 · 2026-10-21
subtitle: One sentence on what changes for the reader
stats:
  - 100 ms | most streamed output a crash loses
colophon: Sources, version, date. Required in spirit: a one-pager travels without its context.
---

# The problem {span="2"}
One short paragraph.

# One answered input {.hero}
:::flow
row
box app "App"
box harness "Harness"
arrow app -> harness "submit"
:::
```

Optional `size`: `a4`, `a3`, `letter` (each accepts `-landscape`), or pixels such as `1080x1350`.
Each `# ` heading is one panel. `{span="2"}` widens a panel to two grid columns; `{.hero}` gives it the full width.

| Style | For | Default size | Grid | Budget (warning) |
|---|---|---|---|---|
| `brief` | a feature or architecture at a glance | A4 | 2 columns | 450 words, 110 per panel |
| `poster` | one idea, read from a distance or shared as an image | A3 | 3 columns | 150 words, 45 per panel |
| `cheatsheet` | dense printable reference | A4 landscape | 4 flowing columns | none; it must fit |

- **brief**: the top half tells the story alone: title, subtitle, stats, a `span="2"` problem paragraph, then one
  `.hero` flow or sequence (at most about 6 boxes). The bottom half is detail in 2–4 panels: what survives, what
  changes, one code sample, limits. If a book exists, start from its findings and stats.
- **poster**: one claim as the title, 3 big stats, one or two `.hero` figures, then three one-sentence takeaways. No
  code, no tables, no paragraphs over two sentences.
- **cheatsheet**: panels by task ("Install", "Define a tool", "Gotchas"), not by module. Short code fences, small
  tables, one-line notes. Wrap code lines at about 50 characters; a panel never splits across columns.

## Rendering

Rendering lays the page out in headless Chrome, makes a PNG (2×) and a PDF of the exact page size, and **fails on
overflow or a panel split across columns**. Fix by cutting words, shortening code, or moving a panel, never by
shrinking the type. It warns when panels fill under 70% of the page and when a style's word budget is exceeded. Look at
the PNG every time: the check catches overflow, not awkward wrapping or a lopsided grid.
