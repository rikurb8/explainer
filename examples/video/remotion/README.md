# The same film in Remotion

`../hyperframes` and this directory render one film, "What survives a crash", from the same storyboard, the same measured narration timing and the same audio. Only the animation layer differs, so the two can be judged side by side.

## Run

Build the HyperFrames example first; this one reads its `project/timing.json` and `project/assets/`.

```sh
(cd ../hyperframes && npm ci --ignore-scripts && npm run build && npm run render)
npm ci --ignore-scripts
npm test
npm run preview   # Remotion Studio
npm run render    # video.mp4
npm run compare   # compare.mp4: HyperFrames left, Remotion right
```

Remotion downloads its own headless Chrome on first render.

## Edit

- `src/cues.mjs`: every animated value as a pure function of time. Cue fractions mirror `../hyperframes/scene.html`.
- `src/index.jsx`: the SVG scene, captions, audio and composition.

## What differs

Measured on one M-series Mac, 25.83 s at 1280×720/30fps, two workers each:

| | HyperFrames 0.8.221 | Remotion 4.0.550 |
|---|---|---|
| Authoring | HTML + a paused GSAP timeline | React; state computed per frame |
| Scene source | `scene.html` 104 lines + `make.mjs` 59 | `index.jsx` 85 + `cues.mjs` 32 |
| Timing input | substituted into the HTML by `make.mjs` | passed as `--props`, no build step |
| Render time | 19 s | 20 s (43 s on the first run) |
| Output size | 0.84 MB | 1.35 MB |
| `node_modules` | 122 MB | 239 MB |
| Fonts | replaces Georgia, Arial and Menlo with EB Garamond, Inter and JetBrains Mono, fetched from Google Fonts on first render | uses the system fonts named in the CSS |
| Checks | `lint` and `check` for layout, contrast, audio | none built in; `cues.mjs` is unit-testable without a browser |
| Licence | Apache 2.0 | free for individuals and small teams; companies need a paid licence |

A timeline (GSAP) states each change once and carries state forward. A function of time has to state both ends of everything: the request dot that travels twice needs an explicit branch in `cues.mjs`. In exchange it needs no seek test, because no frame depends on an earlier one.

Render times are single runs, not a benchmark. Check Remotion's licence terms for your case before using it at work.
