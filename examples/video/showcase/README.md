# Introducing Slant

**[Watch the launch film](media/slant-launch.mp4)** · 25 seconds · 1080p with sound

Slant is a fictional AI trading desk. A trader asks for a breakout in plain English, sees why Nova matched, and approves a simulated 25-share order. The prices and volume are invented. The ticket sizes the order from a $51 entry, a $49 stop and $50 of planned risk.

## HyperFrames vs. Remotion

One product launch and two short explainers, each authored twice: once as HTML with a GSAP timeline for HyperFrames, once as React for Remotion. Both versions of a film read the same storyboard, the same measured narration timing, the same computed model, the same CSS and the same audio, so what differs on screen or in the source is the tool.

| Film | What it shows | Side by side |
|---|---|---|
| Slant | A natural-language scan, a breakout and a paper order. | [`media/slant.mp4`](media/slant.mp4) |
| Consistent hashing | 200 keys on 4 cache servers. Adding a fifth moves 83% of them with `hash % N` and 25% on a hash ring. | [`media/hashing.mp4`](media/hashing.mp4) |
| The event loop | Four lines of JavaScript print `A D C B`, because microtasks run before the next task. | [`media/eventloop.mp4`](media/eventloop.mp4) |

In the side-by-side videos HyperFrames is on the left and Remotion on the right.

`slant/model.mjs` draws the chart and computes the order size. `slant/score.mjs` synthesizes the music locally, timing the downbeats to the two logo reveals and the chimes to the interface. In the explainers, `hashing/model.mjs` hashes the keys and `eventloop/model.mjs` runs a small event loop. A test fails if the narration quotes a figure the model did not produce.

## Run

Needs Node 22+, FFmpeg and, for the Voxtral voice, `MISTRAL_API_KEY`. Without the key on macOS, speech falls back to Samantha. Install the parent skill's dependencies first if `marked` is missing (`npm ci --ignore-scripts` at the skill root).

```sh
npm ci --ignore-scripts
npm test
npm run build     # speech, then build/<film>/index.html and build/data.json
npm run check     # HyperFrames layout, contrast, motion and audio checks
npm run render    # videos/<film>-<tool>.mp4, media/<film>.mp4 and .gif, media/results.json
```

`npm run preview:slant`, `npm run preview:hashing` and `npm run preview:eventloop` open the HyperFrames editor. `npm run studio` opens Remotion Studio with all three films. The checked-in Slant film uses Samantha (`env -u MISTRAL_API_KEY npm run build` on macOS). Each tool downloads its own headless browser on first use.

## Layout

| | Shared | HyperFrames | Remotion |
|---|---|---|---|
| Per film | `storyboard.md`, `model.mjs`, `film.css` | `scene.html` | `Film.jsx` |
| All films | `base.css`, `fonts.mjs`, `build.mjs`, `render.mjs` | `prelude.js` | `root.jsx`, `shared.jsx`, `timing.mjs` |

Cues are fractions of each beat's spoken window, so changing a narration line retimes both versions. Console letters land on the word that names them. Word timing is the skill's estimate from word length, not measured alignment.

## What the comparison showed

Measured on an M4 Pro, 1920×1080 at 30 fps, two workers, default quality in both tools. Single runs.

| | HyperFrames 0.8.221 | Remotion 4.0.550 |
|---|---|---|
| Slant: render, size | 22.1 s, 12.1 MB | 21.3 s, 6.1 MB |
| Hashing: render, size | 26.9 s, 4.3 MB | 26.2 s, 3.4 MB |
| Event loop: render, size | 22.1 s, 1.8 MB | 22.2 s, 2.0 MB |
| Slant scene source | `scene.html` 96 lines | `Film.jsx` 61 lines |
| Hashing scene source | `scene.html` 126 lines | `Film.jsx` 86 lines |
| Event loop scene source | `scene.html` 82 lines | `Film.jsx` 63 lines |
| Shared support code | `prelude.js` 24 lines | `root.jsx`, `shared.jsx`, `timing.mjs` 100 lines |

- **Speed is a tie.** Remotion's first render in a fresh project took about twice as long (49 s for the hashing film); later renders match HyperFrames.
- **A timeline carries state; a function of time does not.** In GSAP each dot's journey is a list of `.to()` calls and the previous value is implicit. Remotion has no equivalent, so `timing.mjs` adds a `chain()` helper and re-implements the four GSAP eases the films use.
- **Remotion's logic is testable without a browser.** `chain()` and all three models run under `node --test`. The HyperFrames scenes can only be exercised by loading the page.
- **HyperFrames reviews the film.** `npm run check` flagged type under 28 px in the two explainers and a caption that left the screen too quickly; both are fixed here. Remotion has nothing comparable.
- **Fonts need care in both.** HyperFrames embeds local font files itself. Remotion needed an explicit `delayRender` until the fonts loaded.
- **Licence.** HyperFrames is Apache 2.0. Remotion has its own licence and requires a paid one for some companies; read it before using it at work.

`../remotion` holds an earlier, simpler port of the `../hyperframes` crash-recovery film.
