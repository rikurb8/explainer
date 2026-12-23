---
name: explainer
description: Write explainers (design docs, API guides, system walkthroughs, investigations, call summaries, "how does X work" write-ups) as a book-style HTML page built from Markdown, with a fixed layout, typography, prose style, diagrams and animations; or a one-pager (a feature or architecture brief, a poster or infographic, a printable cheat sheet) checked to fit one page and exported as HTML, PNG and PDF; or an interactive walkthrough, a single HTML page in which an embedded agent tutors the reader one concept at a time; or a fast-paced narrated video from a Markdown storyboard. Use whenever the user asks for an explainer, design book, guide, long-form explanation document, one-pager, brief, poster, infographic, cheat sheet, walkthrough, tutorial, or a video/demo script; or asks to review code, critique a video, or iterate on an explainer render.
---

# Explainer

An explainer is one Markdown text. Its front matter's `kind` picks the format, and a build turns it into the finished
thing with a fixed design.

| Format | `kind` | For | Read before writing |
|---|---|---|---|
| Book | none | design docs, API guides, investigations, "how does X work" | `reference/book.md`, `examples/durable/book.md` |
| One-pager | `onepager` | a brief, a poster, a printable cheat sheet | `reference/onepager.md`, the example of its style |
| Walkthrough | `walkthrough` | a page whose tutor teaches one concept at a time | `reference/walkthrough.md`, `examples/durable/walkthrough.md` |
| Video | `video` | a narrated, captioned video from a storyboard | `reference/video.md`, `examples/video/fireship.md` |

All formats share the Markdown and directives of `reference/markdown.md`. Paths are relative to this file.

To review code, critique a video, or run a create → review → revise loop, follow `review/review.md` instead of the
process below. Review-only requests leave the subject unchanged; revision loops run only for the requested passes.

## Process

1. **Gather.** Read the relevant sources in full (code, specs, docs, transcripts). Verify claims against code; record
   mismatches as review notes. Done when every claim you plan to make has a source.
2. **Outline.** Title, stats, findings, and chapter, panel or scene titles. They should tell the story on their own.
3. **Write** the Markdown, after `reference/markdown.md` and the files your format's row names.
4. **Build.** With the explainer tools (`write`, `edit`, `render`, `look`), use those: each write is a version that is
   kept, and the answer has the build's notes. Without them, use the commands in `reference/cli.md`. Fix every error; it
   names the directive or the line.
5. **Look.** One-pagers and videos: render, then look at the pictures. Books and walkthroughs: open the page if you have
   a browser, look at the cover and every figure for overlapping or clipped text, and click through steppers. Fix layouts
   in the DSL (fewer boxes per row, shorter labels, reordered rows). Done when you have seen every figure or said you
   could not.
6. **Hand over.** Say where it is. Publish or share only if the person asks.

## Rules

- Write Markdown; the design is fixed. Use `:::raw` only for genuinely interactive or bespoke parts.
- The page is one HTML file. Static content needs no JavaScript; the build adds a small runtime only for animations and
  steppers. External libraries only via front matter `scripts:`/`head:`, when an interactive element needs them.
- No emojis, no exclamation marks, no marketing tone.

## Voice and prose

- Explain, do not list. Each chapter is an argument in paragraphs. Bullets only for parallel items; tables for comparisons.
- Pattern for every non-trivial point: problem, concrete example or short trace, solution, and why it is necessary (versus optional complexity).
- Start concrete, then generalize. Plain, short, declarative sentences. Define a term before using it; one term per concept.
- Be exact: real identifiers, file paths, numbers. Say when a number is an estimate.
- Attribute decisions to people when the source is a conversation. Say what is decided, what is not, and what was found in review; never smooth over a disagreement between docs and code.
- No filler, no hype, no "simply", "just", "powerful", "seamless". No conclusions that repeat the chapter.
