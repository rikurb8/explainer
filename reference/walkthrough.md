# Walkthroughs

A walkthrough is the interactive sibling of a book: one HTML page in which an agent (pi-durable and pi-ai, running in
the browser) teaches a topic one concept at a time. It explains with figures it writes on the fly in the same
Markdown and directives as books, asks check questions, waits for answers, grades them and tracks progress. The
reader opens the page, signs in to a model provider (API key, or OAuth where the provider allows browser requests;
credentials stay in that browser) and chats.

Front matter `kind: walkthrough` selects it. Read `examples/durable/walkthrough.md` before writing one.

```markdown
---
title: Chord v2
kind: walkthrough
subtitle: One sentence on what the reader will learn
model: anthropic/claude-sonnet-5-5          # default model; the reader can change it
sources:                                    # globs or paths, relative to the project the page is built in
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
- The tutor has rules of its own (one concept at a time, ask and wait, grade, cite sources, figure limits); `:::tutor`
  adds the author's instructions on top.
- The page works from any static host. Model requests go from the reader's browser to the provider. Working: Radius
  (sign in with the browser, then paste the `localhost` address the sign-in tab ends on), Anthropic, OpenAI and
  OpenRouter API keys, OpenRouter OAuth. Blocked by the providers (no CORS headers for web pages): Claude Pro/Max,
  Sign in with ChatGPT, Codex, GitHub Copilot and xAI sign-ins. The sign-in dialog lists every pi-ai provider and
  labels the blocked ones.
- The conversation, progress, credentials and chosen model persist in the reader's browser (IndexedDB), per page
  origin. One tab at a time; "Start over" in the outline deletes the conversation.
- Check it before publishing: open it in a browser (any local static server), sign in, press Start, answer one
  question, and look at the figures the tutor drew.
