---
title: pi-durable cheat sheet
kind: onepager
style: cheatsheet
cover: pi-durable
kicker: Cheat sheet · 1.3.0
subtitle: Open, submit, define tools, survive restarts
colophon: Sample cheat sheet for the explainer skill, from the pi-durable 1.3.0 README (`pi-durable-README.md`). Not official documentation. 2026-10-21.
---

# Install

```sh
npm install @earendil-works/pi-durable \
  @earendil-works/pi-ai @earendil-works/chord
```

# Open and ask

```ts
const harness = await Harness.open(
  new MemoryStorage(), { models, registry }, ctx);
const root = await harness.root(ctx, {
  agent: { model: { provider: "openai",
                    modelId: "gpt-6-sol" } } });
const s = await root.submit(
  { type: "input", content: "Hi" }, ctx);
const settled = await s.wait(ctx);
// status: "done" | "unanswered"
```

Every async call takes a Chord `Context`. Cancelling a wait cancels only the wait.

# Persist and resume

```ts
const storage = await openNodeSqliteStorage(
  "./session.sqlite");
const harness = await Harness.open(storage, opts, ctx);
const root = await harness.root(ctx); // same root
harness.resume(); // continue unfinished runs
```

Same `requestId`, same submission: retries are safe.

# Storage

| Backend | Use |
|---|---|
| `MemoryStorage` | tests; not persisted |
| `openNodeSqliteStorage` | default, one file |
| `openNodeJsonlStorage` | history in RAM |
| `openDurableObjectSqliteStorage` | Cloudflare |

One process per storage; no cross-process locks.

# Define a tool

```ts
const count = defineTool({
  name: "count",
  description: "Count from 1 to n",
  parameters: Type.Object({ n: Type.Number() }),
  replay: "safe", // rerun after a crash
  execute: async (args, api) => {
    for (let i = 1; i <= args.n; i++)
      api.output(`${i}\n`);
    return {};
  },
});
registry.install(
  defineExtension({ name: "count", tools: [count] }));
```

# Tool results

| Field | For |
|---|---|
| `output` | the model |
| `structuredOutput` | calling programs |
| `details` | UIs |
| `usage` | cost totals |
| `control.terminate` | end the run |
| `control.handoff` | reset with a note |

Throwing gives the model an error result.

# Who calls a tool

```ts
defineTool({ callers: ["model"], ... })
defineTool({ callers: ["tools"], ... })
await root.configure(
  { modelTools: { remove: [bash] } }, ctx);
```

`deferred: true` hides a tool until `tool_search` loads it.

# Busy conversations

```ts
root.submit({ ..., whenBusy: "steer" }, ctx)
root.submit({ ..., whenBusy: "reject" }, ctx)
root.submit({ type: "write",
  entry: { kind: "app.note", data } }, ctx)
await submission.abort(ctx) // withdraw
```

- **follow-up** (default): next run
- **steer**: after the current tool round
- **write**: appended at once, no model call

# Watch

```ts
const view = await root.viewState(ctx);
view.subscribe((v) => render(v));
// v.entries, v.docs["pi.live"], ["pi.inbox"]
```

Partial output commits every 100 ms by default (`settings.progress`).

# Reset and compaction

```ts
await root.reset(undefined, ctx);
await root.reset("Continue the login fix.", ctx);
```

Older entries stay in storage; the model sees from the newest reset or compaction.

# Gotchas

- A tool without `replay: "safe"` is never rerun: the model gets `interrupted`.
- A storage error closes the Harness; reopen and resubmit with the same `requestId`.
- `afterTool` redacting `output` must redact `structuredOutput` too.
