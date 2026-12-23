# The command line

For agents with a shell and this repository. `<skill>` is the folder of `SKILL.md`. No npm install is needed: `marked`
is vendored in `lib/vendor/`. Chrome is found where the platform keeps it, else set `CHROME_PATH`; videos also need
`ffmpeg` and `ffprobe`.

Write the source where the person asks; otherwise next to the subject (`docs/<topic>/explainer/book.md` and
`index.html`). Keep the `.md` next to the `.html` so it can be rebuilt.

## Books, one-pagers and walkthroughs

```sh
node <skill>/build.mjs book.md -o index.html           # default output: book.html next to the input
node <skill>/build.mjs brief.md                        # brief.html, brief.png, brief.pdf; fails when it does not fit
node <skill>/build.mjs brief.md --no-check             # HTML only, without Chrome
cd <repo> && node <skill>/build.mjs path/walkthrough.md -o path/walkthrough.html
```

A build error names the directive or the line. Build a walkthrough from the directory its `sources` are relative to; the
build prints the bundle's size.

## Videos

```sh
node <skill>/video.mjs script.md --check          # the pace report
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
which beats spoke far slower than the run's median — those are the lines to split.

## The review loop

`node <skill>/loop.mjs storyboard.md -o runs/loop-<stamp> --passes N [--pause]` renders, reviews and revises a video in
bounded passes; `review/review.md` has the details.

## The walkthrough page's runtime

`walkthrough/dist/runtime.js` is prebuilt from `walkthrough/src/`; the tutor's rules are in `walkthrough/src/prompt.ts`.
Rebuilding the runtime (only when changing `walkthrough/src/` or updating pi packages): `cd <skill>/walkthrough && npm
install --ignore-scripts && npm run check && npm test && npm run build`. `src/vendor/` holds pi-durable's IndexedDB
storage, copied from pi until it is published; then import `@earendil-works/pi-durable/storage/indexeddb` instead. Dependencies come from npm (`@earendil-works/pi-ai`,
`pi-durable`, `chord`), pinned in `walkthrough/package.json`.
