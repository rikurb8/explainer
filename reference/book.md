# Books

Long-form: design docs, API guides, investigations. Front matter without a `kind` is a book. Read
`examples/durable/book.md` before writing one: it shows the expected prose, structure and figures.
`examples/picture-book/` (in the repository) is a book whose pages are pictures rather than prose.
Write a long book chapter by chapter, with an edit for each, so every step still builds.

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
