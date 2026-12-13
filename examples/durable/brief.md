---
title: pi-durable in one page
kind: onepager
style: brief
cover: Commit first, / then run
kicker: A brief · pi-durable 1.3.0 · 2026-10-21
subtitle: How a pi-durable agent comes back after a crash with its conversation whole and no tool run twice by accident
stats:
  - 1 | line of atomic commits per Harness
  - 100 ms | most streamed output a crash loses, by default
  - 4 | storage backends, same rules
  - 0 | cross-process locks
colophon: A sample one-pager for the explainer skill, written from the pi-durable 1.3.0 README (`pi-durable-README.md`). Not official documentation; names and numbers are the README's. 2026-10-21.
---

# The problem {span="2"}

An agent that keeps state in memory loses it when the process dies. Saving after every step is not enough: a crash
between "the tool ran" and "the result was saved" leaves nobody knowing whether it ran. pi-durable's rule: **nothing is
shown, and nothing runs, before the commit that records it is stored.**

# One answered input {.hero}

:::flow | Every arrow into storage is a commit; work after it starts only once it is stored.
row
box app "app" "`submit(input)`" muted
box harness "Harness" "one line of commits" accent
box model "model" "pi-ai" blue
row
gap
box store "storage" "SQLite · JSONL · DO" muted
box tools "tool tasks" "pi.tool × n"
arrow app -> harness "submit"
arrow harness -> store "commit"
arrow harness -> model "request"
arrow harness -> tools "run after commit"
:::

# What survives a crash

:::findings
1. **Everything is a commit.** Entries, documents and tasks change together or not at all.
2. **Work is tasks.** The model call and each tool call checkpoint every step; a restart continues from the last one.
3. **Intent comes first.** A tool call is recorded before `execute()` runs.
:::

# What runs again

A tool declared `replay: "safe"` reruns after a crash. Any other tool gives the model an `interrupted` error result
with the output committed so far, so the model decides what to do next.

Submitting again with the same `requestId` returns the existing submission instead of a second one.

# Coming back

```ts
const storage = await openNodeSqliteStorage("./s.sqlite");
const harness = await Harness.open(storage, opts, ctx);
const root = await harness.root(ctx); // same root
harness.resume(); // unfinished runs go on
```

# Limits to know

One process per storage; no locks. SQLite survives a process crash but may lose the newest commit on power loss.
JSONL keeps all history in memory.
