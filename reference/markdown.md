# The Markdown

What every format is written in: front matter, sections and directives. `template.md` uses every feature once.

## Front matter

```
---
title: Chord: building apps with live reload      # <title> and default cover text
cover: Chord / Guide                               # cover heading lines, split on " / "
kicker: A guide · Chord v2 · 2026-10-20            # small caps line above the title
subtitle: One italic sentence, concrete, from the reader's point of view
stats:                                             # 3-4 real numbers from the material; "value | label"
  - 6–7k | target lines of code
note: |                                            # cover note (Markdown): provenance, state, how to read review notes
  Based on ...
colophon: Title · edition · date · sources
scripts:                                           # optional: <script src> in <head>, for interactive parts only
  - https://cdn.jsdelivr.net/npm/some-lib@1.2.3/dist/lib.min.js
head: |                                            # optional: raw HTML appended to <head>
  <script type="module">import x from "https://esm.sh/x@1";</script>
---
```

## Sections

Each `# ` heading starts a section, in order. Attributes in braces:

- `# Before we begin {.preface}`: no numeral, plain heading. Use once, first.
- `# Writing It Down {#outbox lede="One italic sentence: what this chapter answers."}`: a chapter, auto-numbered I, II, III. Id defaults to a slug of the title.
- `# Open Questions {.epilogue lede="..."}`: numeral ∴.
- `# Reference {.appendix}`: numerals A, B, ...
- `{.nodrop}` suppresses the drop cap. The first paragraph of every other non-appendix section gets one automatically.

`##` is a subsection (small-caps sans), `###` a minor heading. The table of contents is generated.

## Markdown

GFM: paragraphs, lists, tables, `inline code`, **bold** for defined terms, *italic* for quoted spec wording. Fenced code: `ts`, `js`, `tsx`, `json`, `sh` are syntax highlighted; any other language tag (`text`, `trace`) renders plain. Raw inline HTML is allowed.

## Directives

`:::name flags key=value | Title or caption` ... `:::`. Directives nest (e.g. a `flow` inside a `steps` panel).

- `:::findings` around an ordered list: the "N things to know" list. Each item starts with `**Short claim.**`.
- `:::note | Tag` and `:::review | Review: short title`: asides. A review note is an unsettled point or a mismatch found while checking sources (name the file, the claim, the correct claim).
- `:::stats`: lines `value | label`, a ruled row of numbers inside a chapter.
- `:::figure wide | Caption`: body is raw HTML/SVG (or Markdown). Use for bespoke figures.
- `:::flow wide animate pace=0.5 | Caption`: a box-and-arrow diagram from a DSL (below).
- `:::sequence animate | Caption`: a sequence diagram from a DSL (below).
- `:::steps | Title`: a stepper. Panels start with `+++ Step title`; each panel is Markdown and may contain directives. With JS: one panel at a time with Back/Next, animated figures replay on show. Without JS: all panels stacked.
- `:::raw`: verbatim HTML, including `<script>`. The escape hatch for interactive demos, custom widgets, library-driven visualizations. Scope ids and globals to avoid collisions; match the palette and fonts below.

Figures (`figure`, `flow`, `sequence`) are numbered automatically; captions say what is shown, then the point it makes. `wide` bleeds into the margins. `animate` reveals elements in order when the figure scrolls into view and adds a Replay button; use it for paths, protocols and lifecycles where order is the point, not for static structure.

## Flow DSL

```
row "Section label" accent|blue|muted        # starts a row; label optional (uppercase, colored)
box id "Title" "detail" [accent|blue|muted|soft|dashed]
gap                                          # empty slot in the row, for alignment
arrow a -> b "label" [dashed|accent|blue]    # also a <- b, a <-> b
note "Footnote line under the diagram."
```

Rows are laid out top to bottom, boxes evenly across the row (max 210 px wide; text wraps). Text in backticks
(`"`commit(writes)`"`) renders monospace. Arrows within a row are horizontal (curved over boxes in between); between
rows they run down, across the gap, and down again, so a long arrow never cuts diagonally through the boxes it
passes. Two arrows between the same pair in opposite directions are given separate lanes automatically.

With `animate`, arrows appear in listed order and reveal their endpoints, so list arrows in the order of the story.
Each arrow then carries a short pulse from its tail to its head; a still frame — print, or a video beat — shows the
pulse parked at the head. Lay out rows so arrows are short: put a box under the box it comes from.

Use `accent` (rust) for what is new, important or the focus; `blue` for the contrasting role; `muted` for passive or external parts; `dashed` for planned, optional or hypothetical parts.

## Sequence DSL

```
actor tab "browser tab" "principal: guest" [blue|accent|muted]
actor server "server"
tab -> server: call Notes.add          # solid
server --> tab: result                 # dashed: reply
server => worker: hold (stamped)       # accent: the step that matters
server -> server: map ids              # self message (drawn to the left when the label would overflow)
note tab..server: spans these actors   # or: note server: one actor
divider "after a reconnect"
```
