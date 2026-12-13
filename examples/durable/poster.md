---
title: Commit first, then run
kind: onepager
style: poster
cover: Commit first, / then run.
kicker: pi-durable 1.3.0
subtitle: After a crash, the agent resumes from its last commit and retries only replay-safe tools.
stats:
  - 1 | line of atomic commits
  - 100 ms | most streamed output a crash can lose
  - 0 | tools rerun unless declared safe
colophon: Sample poster for the explainer skill, from the pi-durable 1.3.0 README. Not official documentation. 2026-10-21.
---

# The rule {.hero}

:::flow
row
box intent "1 · intent" "tool call committed" accent
box run "2 · run" "`execute()`"
box result "3 · result" "committed with its output" blue
arrow intent -> run
arrow run -> result
note "A crash between 1 and 3 leaves a record of what started."
:::

# After a crash {.hero}

:::flow
row
box crash "crash" "process gone" muted
box reopen "reopen" "`harness.resume()`" accent
gap
row
gap
box safe "replay: safe" "runs again" blue
box other "any other tool" "model told: interrupted"
arrow crash -> reopen
arrow reopen -> safe
arrow reopen -> other
:::

# Stored before shown

Nothing reaches a watcher before its commit is stored.

# Rerun only if safe

Other tools tell the model they were interrupted.

# Ask twice, get one

The same `requestId` finds the same submission.
