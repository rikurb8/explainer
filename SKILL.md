---
name: explainer
description: Write explainers (design docs, API guides, system walkthroughs, investigations, call summaries, "how does X work" write-ups) as a book-style HTML page built from Markdown, with a fixed layout, typography, prose style, diagrams and animations; or a one-pager (a feature or architecture brief, a poster or infographic, a printable cheat sheet) checked to fit one page and exported as HTML, PNG and PDF; or an interactive walkthrough, a single HTML page in which an embedded agent tutors the reader one concept at a time; or a fast-paced narrated video from a Markdown storyboard. Use whenever the user asks for an explainer, design book, guide, long-form explanation document, one-pager, brief, poster, infographic, cheat sheet, walkthrough, tutorial, or a video/demo script; or asks to review code, critique a video, or iterate on an explainer render.
---

# Explainer

Every explainer is a small book: cover, contents, preface, numbered chapters, open questions, appendices, colophon. Write it as **Markdown** (`book.md`); `build.mjs` turns it into one self-contained HTML file with the fixed design. Write less, get the full layout.

Files in this skill directory (resolve paths against it):

- `build.mjs`: `node <skill>/build.mjs book.md [-o index.html]`. Default output: `book.html` next to the input.
- `examples/durable/`: samples of the expected prose style, structure and figures, written from pi-durable's public
  README (`pi-durable-README.md`): `book.md` (built: `index.html`) and `walkthrough.md` (built: `walkthrough.html`).
  Read `book.md` before writing a book and `walkthrough.md` before writing a walkthrough. `brief.md`, `poster.md` and
  `cheatsheet.md` are the same material as one-pagers (built: `.html`, `.png`, `.pdf`); read the one in the style you write.
- `examples/picture-book/`: a picture book and its narrated reel from one set of sources, one hand-drawn SVG per
  spread and a working panel page. Read it when pages are pictures rather than prose; `make.mjs` inlines the figures.
- `template.md`: a complete example using every feature (syntax reference).
- `loop.mjs`: the controlled render → review → revise loop for videos (see Review).
- `video.mjs`: the narrated-video CLI (`node <skill>/video.mjs storyboard.md --check` or `-o <dir>`). Scripts:
  `examples/video/fireship.md` (fast style) and `examples/video/explainer.md` (relaxed).
- `book.css`: the design. Do not edit per book. `onepager.css` adds the one-pager canvas and styles on top of it.
- `lib/diagrams.mjs`, `lib/highlight.mjs`: diagram DSLs and code highlighting (used by the build).
- `walkthrough/`: the prebuilt runtime of walkthrough pages (`dist/runtime.js`) and its sources. See "Walkthroughs" below.

Dependencies: `marked` (pinned in `package.json`). If `node_modules` is missing: `cd <skill> && npm install --ignore-scripts`.

## Rules

- Write Markdown; never hand-write the book HTML or CSS. Use `:::raw` only for genuinely interactive or bespoke parts.
- Output one HTML file. Static content needs no JavaScript; the build inlines a tiny runtime only when animations or steppers are used. External libraries only via front matter `scripts:`/`head:` and only when an interactive element needs them.
- No emojis, no exclamation marks, no marketing tone.
- Write the book where the user asks; otherwise next to the subject (e.g. `docs/<topic>/explainer/book.md` and `index.html`). Keep the `.md` next to the `.html` so it can be rebuilt.

## Format

### Front matter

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

### Sections

Each `# ` heading starts a section, in order. Attributes in braces:

- `# Before we begin {.preface}`: no numeral, plain heading. Use once, first.
- `# Writing It Down {#outbox lede="One italic sentence: what this chapter answers."}`: a chapter, auto-numbered I, II, III. Id defaults to a slug of the title.
- `# Open Questions {.epilogue lede="..."}`: numeral ∴.
- `# Reference {.appendix}`: numerals A, B, ...
- `{.nodrop}` suppresses the drop cap. The first paragraph of every other non-appendix section gets one automatically.

`##` is a subsection (small-caps sans), `###` a minor heading. The table of contents is generated.

### Markdown

GFM: paragraphs, lists, tables, `inline code`, **bold** for defined terms, *italic* for quoted spec wording. Fenced code: `ts`, `js`, `tsx`, `json`, `sh` are syntax highlighted; any other language tag (`text`, `trace`) renders plain. Raw inline HTML is allowed.

### Directives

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

### Flow DSL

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

### Sequence DSL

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

## Structure, in order

1. **Front matter** with cover: kicker, 1–3 word title, concrete subtitle, 3–4 real stats, a provenance note.
2. **Preface** (`{.preface}`, "Before we begin"): a concrete scenario (a person, a machine, a moment), the problem, why the obvious approach falls short; then `## N things to know` with `:::findings` (5–10 items: someone who reads only this list gets it); then `## Words used throughout`, one paragraph defining every recurring term in bold, in the order a reader meets them.
3. **Chapters** (4–20): short plain-spoken titles ("Writing It Down", "Coming Back", "Who Drives"), never "Architecture Overview"; a one-sentence lede; a first paragraph that sets up the chapter; `##` subsections.
4. **Epilogue** (`{.epilogue}`, "Open Questions" or "What's Next"): recap, then decisions needed / to verify.
5. **Appendices** (`{.appendix}`): reference tables, API surface, glossary (alphabetical), transcripts.
6. **Colophon** in front matter.

Drop sections without material, keep the order.

## Guides (teaching an API)

When the book teaches users to build with an API rather than explaining a design:

- Build one running example through the whole book (a small app that grows chapter by chapter). Every chapter adds one concept to it, with complete, runnable-looking code, not fragments without context.
- Order chapters by what a builder needs next, not by the spec's section order.
- For each concept: the problem it solves (a concrete failure without it), the smallest code that uses it, what happens at runtime (a `sequence` or `flow`, animated when order matters), the rules and footguns, then how it fits the running example.
- Use `:::steps` to walk through runtime behaviour (a call across hosts, a reload, a crash and recovery) one step at a time.
- Mark what is designed but not built, and what is undecided, with `:::review` or `:::note`, so readers do not build on sand.
- End with a reference appendix: API surface, defaults, error codes, versions, glossary.

## Voice and prose

- Explain, do not list. Each chapter is an argument in paragraphs. Bullets only for parallel items; tables for comparisons.
- Pattern for every non-trivial point: problem, concrete example or short trace, solution, and why it is necessary (versus optional complexity).
- Start concrete, then generalize. Plain, short, declarative sentences. Define a term before using it; one term per concept.
- Be exact: real identifiers, file paths, numbers. Say when a number is an estimate.
- Attribute decisions to people when the source is a conversation. Say what is decided, what is not, and what was found in review; never smooth over a disagreement between docs and code.
- No filler, no hype, no "simply", "just", "powerful", "seamless". No conclusions that repeat the chapter.

## Process

1. Gather: read the relevant sources in full (code, specs, docs, transcripts). Verify claims against code; record mismatches as review notes.
2. Outline: title, stats, the findings list, chapter titles with ledes. The findings list and chapter order should tell the story on their own.
3. Write `book.md` (for long books, write it in several files and concatenate, or write chapter by chapter with `edit`).
4. Build: `node <skill>/build.mjs book.md -o index.html`. Fix any build error (it names the directive or line).
5. Check visually if browser tools are available: open the HTML, look at the cover and every figure for overlapping or clipped text, and click through steppers. Fix layouts in the DSL (fewer boxes per row, shorter labels, reorder rows).
6. Publish or share only if the user asks.

## Review

For code review, video/storyboard critique, or a requested create → review → revise loop, read
[review/review.md](review/review.md) and follow its process and report format instead of the creation process above.
Video feedback covers clarity, entertainment, pacing, and audiovisual execution, with timestamped changes for the
next revision. Review-only requests leave the subject unchanged; revision loops run only for the requested passes. For a video
loop, run `node <skill>/loop.mjs storyboard.md -o runs/loop-<stamp> --passes N [--pause]` (details in review.md).

## One-pagers

A one-pager is one fixed page that can be taken in at a glance. Set `kind: onepager` and a `style`; build it like a
book. The same directives work (`flow`, `sequence`, `figure`, `findings`, `stats`, `note`, `raw`); figures are not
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

The build lays the page out in headless Chrome (`CHROME_PATH` if not in the default macOS location), writes
`name.png` (2×) and `name.pdf` (exact page size) next to the HTML, and **fails on overflow or a panel split across columns**. Fix by cutting words, shortening code, or moving a panel, never by shrinking the type. It warns when panels
fill under 70% of the page and when a style's word budget is exceeded. Always look at the PNG: the check catches
overflow, not awkward wrapping or a lopsided grid. Chrome is required unless you use `--no-check` for HTML only.

## Video scripts

A narrated video is a storyboard: `video.mjs` turns it into speech, one frame per beat, and a 1280×720 MP4. The
storyboard *is* the screenplay — there is no separate script file and no compile step. One `# scene` is one shot
(one visual change); one narration paragraph is one beat (one cut).

Write the script before the visuals, in this order:

1. Hook: the one sentence that says what changes for the viewer. One shot, under 12 words.
2. Beats: one line per shot, 4–12 words, one idea each. A line that needs a comma usually needs two shots.
3. Visuals: only for shots where a diagram, code sample or number carries the point. Everything else is a
   `:::flash` word card (two or three short lines, screen-filling type).
4. Last shot: what the viewer does with it. No call to action beyond that.

Pace over everything: 12 shots/min is the floor for a fast video, 20+ reads as brisk. Set `pause: 0.1` and
`tts-rate: 175` in the front matter, `visual: 1.2` to fill the frame, and check before rendering:

```sh
node <skill>/video.mjs script.md --check          # shots, beats, words, length, rhythm, warnings
node <skill>/video.mjs script.md --preview        # rehearse: play, jump, scrub, rewrite, save
node <skill>/video.mjs script.md -o runs/$(date +%Y%m%d-%H%M%S)
node <skill>/video.mjs runs/<run> --inspect        # per beat: measured speech, outliers, hold share
```

Rehearse before rendering. `--preview` serves the storyboard and its synthesized narration on loopback in a browser:
play through the whole script, click a beat, scrub the timeline, replay or loop a scene. Saving the Markdown reloads
the page in about a second, keeps the current beat and resynthesizes only the lines that changed; an invalid edit
keeps the last good version playable with the parse error shown. Use it to settle wording, pacing and pronunciation,
then render. It does not show the final encode's zoom, fade or frame rounding, and it stops (and deletes its cached
speech) when the command exits.

A render writes `preview.html` into its run directory and rewrites it after every beat, so open it in a browser
(refresh is automatic) instead of watching the terminal. After the render, `--inspect` is the sensor: it shows
which beats spoke far slower than the run's median — those are the lines to split. Do not trust the `--check`
length beyond about a fifth of itself; only the render knows.

Rhythm is not the same as pace: a video whose shots are all the same length has no rhythm however fast it cuts.
Write in runs, then break them — short lines for a burst, then `:::narration hold=1.4` on the one line that is the
punchline so the shot sits in silence. `--check` prints the shot lengths as a bar with mean, standard deviation and
cv; aim for cv 0.4–0.6 and at least one shot twice the mean. Motion does the rest on its own: cards cut hard, code
holds still, slides snap in.

`--check` is the only cheap feedback: rendering synthesizes every beat and encodes every clip. `examples/video/fireship.md`
is a 40-second, 12-shot script in that style; `examples/video/chilies.md` is the relaxed 9-second-per-shot version.
Speech is Voxtral by default and needs `MISTRAL_API_KEY`: narration text goes to Mistral's API, so keep private
material out of it, or set `tts-provider: say` — the offline macOS voice, also used automatically when the key is
missing on a Mac. Voxtral reads about 40% slower; `tts-speed: 1.4` restores the `say` pace. Review every claim, the
pronunciation and the visual fit — this tool writes nothing, it only assembles.

## Walkthroughs

A walkthrough is the interactive sibling of a book: one HTML page in which an agent (pi-durable and pi-ai, running in
the browser) teaches a topic one concept at a time. It explains with figures it writes on the fly in the same
Markdown and directives as books, asks check questions, waits for answers, grades them and tracks progress. The
reader opens the page, signs in to a model provider (API key, or OAuth where the provider allows browser requests;
credentials stay in that browser) and chats.

Write `walkthrough.md` and build it like a book; front matter `kind: walkthrough` selects the walkthrough output:

```markdown
---
title: Chord v2
kind: walkthrough
subtitle: One sentence on what the reader will learn
model: anthropic/claude-sonnet-5-5          # default model; the reader can change it
sources:                                    # globs or paths, relative to the directory you run the build in
  - docs/design.md
  - src/contracts/*.ts
truth: design.md wins over the guide; code wins over its README
---

:::tutor
Audience, tone and what to lean on: "knows pi-durable, not Chord; use the guide's running example".
:::

:::intro
Shown on the page before the first concept and kept above the conversation: what the subject is for, the goal, the
running example (introduce every name the tutor will use), and how the walkthrough progresses. Book Markdown with
directives; a flow figure of the example helps.
:::

# Object types and objects {#objects part="The pieces"}
Notes for the tutor (not shown to the reader): what this concept must cover, which source section to read first,
which figure would help.

:::check
1. Two tabs ask for the notes of S1. How often does the factory run?
+++ answers
1. Once: same address, same object.
:::
```

- Write the `:::intro` for a reader who knows nothing about the subject: after reading it they know the goal, the
  example and the plan. The tutor sees it too and builds on it.
- Each `# ` heading is one concept, in teaching order. `part="..."` starts a group of concepts (shown in the outline);
  later concepts stay in it until the next `part`. Its text is guidance for the tutor. `:::check` holds numbered
  questions and, after `+++ answers`, the expected answers (the tutor sees them, the reader does not).
- `sources` are bundled into the page as a read-only file system; the tutor reads them with `read`, `ls`, `find` and
  `grep`, and ends a concept with at most one "Read more: `path:line`", which opens the file at that line. The build refuses secret-looking files (`.env`, keys, `auth.json`) and prints the
  bundle size. Include the explainer book on the topic if there is one: it gives the tutor a running example.
- Build from the directory the source globs are relative to: `cd <repo> && node <skill>/build.mjs path/walkthrough.md
  -o path/walkthrough.html`. Keep the `.md` next to the `.html`.
- The tutor's built-in rules (one concept at a time, ask and wait, grade, cite sources, figure limits) are in
  `walkthrough/src/prompt.ts`; `:::tutor` adds the author's instructions on top.
- The page works from any static host. Model requests go from the reader's browser to the provider. Working: Radius
  (sign in with the browser, then paste the `localhost` address the sign-in tab ends on), Anthropic, OpenAI and
  OpenRouter API keys, OpenRouter OAuth. Blocked by the providers (no CORS headers for web pages): Claude Pro/Max,
  Sign in with ChatGPT, Codex, GitHub Copilot and xAI sign-ins. The sign-in dialog lists every pi-ai provider and
  labels the blocked ones.
- The conversation, progress, credentials and chosen model persist in the reader's browser (IndexedDB), per page
  origin. One tab at a time; "Start over" in the outline deletes the conversation.
- Check it before publishing: open it in a browser (any local static server), sign in, press Start, answer one
  question, and look at the figures the tutor drew.

Rebuilding the runtime (only when changing `walkthrough/src/` or updating pi packages): `cd <skill>/walkthrough && npm
install --ignore-scripts && npm run check && npm test && npm run build`. `src/vendor/` holds pi-durable's IndexedDB
storage, copied from pi until it is published; then import `@earendil-works/pi-durable/storage/indexeddb` instead. Dependencies come from npm (`@earendil-works/pi-ai`,
`pi-durable`, `chord`), pinned in `walkthrough/package.json`.

