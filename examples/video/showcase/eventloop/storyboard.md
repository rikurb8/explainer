---
title: The event loop
tts-provider: mistral
tts-voice: gb_jane_neutral
tts-speed: 1.15
pause: 0.3
---

# Question

Four lines of code and an empty console.

:::narration hold=0.9
Four lines of JavaScript. What order do they print in?
:::

# Line one

A is logged.

:::narration
Line one runs right away. A.
:::

# Timeout

The callback goes to the task queue.

:::narration
Set timeout hands its callback to the task queue, even with zero delay.
:::

# Promise

The callback goes to the microtask queue.

:::narration
The promise callback waits somewhere else: the microtask queue.
:::

# Line four

D is logged.

:::narration
Line four runs. D. Now the call stack is empty.
:::

# Microtasks

C is logged.

:::narration
Before anything else, the event loop drains every microtask. C.
:::

# Tasks

B is logged.

:::narration
Only then does it take one task. B.
:::

# Answer

The console shows A, D, C, B.

:::narration hold=2
A, D, C, B. Microtasks always cut ahead of the next task.
:::
