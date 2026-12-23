# Explainer

A [pi](https://github.com/earendil-works/pi) skill, an MCP server and a Pi Roam plugin that turn Markdown into books, interactive walkthroughs, and narrated videos:

- **Books**: long-form explainers (design docs, API guides, investigations) with a fixed book layout, typography,
  animated sequence and flow diagrams, steppers and notes.
- **One-pagers**: a feature or architecture brief, a poster, or a printable cheat sheet on one fixed page, checked
  in headless Chrome to fit and exported as HTML, PNG and PDF.
- **Walkthroughs**: an interactive tutor in one HTML page. An agent (pi-durable and pi-ai, running in the browser)
  teaches a topic one concept at a time from bundled sources, draws figures on the fly, asks check questions and
  tracks progress. The reader signs in with an API key (or OAuth where the provider allows it) and chats.
- **Videos**: rehearse a Markdown storyboard, synthesize narration, render a captioned MP4, and optionally run
  a bounded review/revision loop with a per-pass report.

100% slop: written by an agent, lightly supervised. Use at your own risk.

## Install

```sh
git clone https://github.com/rikurb8/explainer ~/.pi/agent/skills/explainer
```

The skill needs no `npm install`: `marked` is vendored in `lib/vendor/`.

pi picks the skill up from `~/.pi/agent/skills`. Ask it for an explainer, guide or walkthrough, or follow
[`SKILL.md`](SKILL.md) yourself.

## MCP server

For Claude Code, Claude Desktop, VS Code and other MCP clients. It runs on your machine, over stdio, and needs Node 22
or newer and no `npm install`:

```sh
claude mcp add explainer -s user -- node ~/.pi/agent/skills/explainer/mcp/server.mjs
```

```json
{ "mcpServers": { "explainer": { "command": "node", "args": ["/path/to/explainer/mcp/server.mjs"] } } }
```

- Its tools are `list`, `read`, `write`, `edit`, `render` and `look`. It also serves this repository's skill, which
  clients with [Skills over MCP](https://modelcontextprotocol.io/extensions/skills/overview) load by themselves; for the
  others there is a `guide` tool.
- Explainers live as plain files in a library, `~/Explainers` or `--library DIR`: a folder each, with `explainer.md`,
  the page as `index.html`, every version, and the rendered files. Edit `explainer.md` by hand if you like: it becomes
  the next version.
- One-pagers and videos render as they do for the plugin: one at a time, without the Markdown's scripts, the network or
  this machine's files. Rendering needs Chrome, and ffmpeg for videos. A render ends with the chat that started it.
- A walkthrough becomes the page with its own tutor. It bundles files only from the project the client runs the server
  in, or `--sources DIR`.
- Narration goes to Mistral when the server's environment has `MISTRAL_API_KEY`.

`mcp/vendor/sdk.mjs` is the MCP SDK and zod in one file; `mcp/build-sdk.mjs` makes it from `mcp/package.json`.

## The library

What agents make through the MCP server, in your browser:

```sh
node ~/.pi/agent/skills/explainer/library/server.mjs              # opens http://localhost:4747
node ~/.pi/agent/skills/explainer/library/server.mjs --runs runs  # with the archives of video.mjs
```

- Each explainer is shown beside its Markdown, with its versions, its files and how its render went. The page follows
  along: what an agent writes, and what you edit by hand, shows within five seconds.
- `--runs DIR` adds the runs `video.mjs` left in a folder, failed ones too: each beat, what every command took or said,
  and a command to render it again.
- It only reads, and answers only this machine. Explainers run in a sandbox, apart from the library and each other; a
  walkthrough's page, which keeps your credentials in the browser, gets an address of its own.
- `--library DIR`, `--port N` and `--no-open` do what they say.

Its page is built from `web/library/` into `library/app/` with `npm run library:build`, and committed.

## Pi Roam plugin

The same repository is the Pi Roam plugin `goodrnd.explainer`. Add its folder on the Plugins page (**Add plugin**), or run
`pi-roam plugin install <folder>`. Its code runs on the Pi's server with access to that Pi's data.

- An explainer is a thing in a session or another place. Every version is kept, and it opens beside the transcript.
- **+ New** → Explainer asks what it should explain, as which format, for whom and from which sources, and the agent
  writes it: the session's own, or, in a project, that of a session started for it. Below a page, a box asks for changes
  and **Turn into…** makes another format from it. Ready Markdown can be pasted instead.
- Agents write it with `goodrnd__explainer__page__*` tools; `guide` reads them this repository's skill and examples.
- `kind: video` in the front matter makes a storyboard (the command line needs no `kind` for one).
- One-pagers render to PNG and PDF, videos to MP4 and captions, on the server and one at a time. This needs Chrome, and
  ffmpeg for videos. The files are kept in the Pi's data folder until the next render or the explainer's removal.
- A walkthrough is taught by the session's own agent: the page shows its lessons and sends it the reader's answers. All
  readers of one walkthrough share its progress. The page `build.mjs` makes, with its own tutor, is unchanged.
- Whoever may read a page runs its scripts in a sandboxed frame. Rendered files are made without those scripts and
  without anything from the network or this machine's disk (`lib/seal.mjs`).
- Narration goes to Mistral when the server has `MISTRAL_API_KEY`, as on the command line; `tts-provider: say` keeps it
  on the Mac.
- The rehearsal player (`--preview`) and the review loop (`loop.mjs`) are command line only.

To develop it (Node 26.15.1 or newer), `src/` is the plugin and `test/` its tests:

```sh
npm install --ignore-scripts
npm run plugin:format && npm run plugin:check
CHROMIUM_BIN=<a Chromium> npm run plugin:test     # without it the browser tests are skipped
npm test                                          # the command line's and the MCP server's tests
```

The plugin's tests run a real Pi server; only the model's words are scripted. `walkthrough.test.ts` goes from a press in
the browser to the session's own agent and back; `restart.test.ts` stops the server in the middle of a render. They need
Chrome, and the video's test macOS and ffmpeg.

## The site

[`web/`](web/) is the site: a gallery of what Explainer makes, each beside its Markdown; a playground that runs the real
builder in the browser; and the docs. It is an Astro app built with [Elanor](https://elanor.earendil.com) and needs
Node.js 22.23.4 or newer. The built site is static files.

```sh
npm --prefix web ci --ignore-scripts
npm run web:dev                   # builds the gallery's examples, then serves the site
npm run web:test                  # the examples, the playground's sandbox, the docs' snippets and links
npm run web:build                 # type-checks, and writes web/dist
```

[Working on this site](web/src/content/docs/editing-this-site.md) says where things are. No deployment is configured.

## Use

```sh
node build.mjs book.md -o index.html                 # a book
node build.mjs brief.md                              # a one-pager (kind: onepager): brief.html, .png, .pdf
cd <repo> && node <skill>/build.mjs walkthrough.md -o walkthrough.html   # a walkthrough (front matter kind: walkthrough)
```

[`SKILL.md`](SKILL.md) documents the format; [`template.md`](template.md) shows every book feature.
[`examples/durable/`](examples/durable) has a sample book and a sample walkthrough (with their built HTML) on how
pi-durable survives a crash: the reference for prose style and structure.
`examples/durable/` also has the same material as a brief, a poster and a cheat sheet (`brief.md`, `poster.md`,
`cheatsheet.md`).
[`examples/picture-book/`](examples/picture-book) shows an illustrated book and narrated reel sharing the same SVG sources.

## Narrated video prototype

[Watch Slant](examples/video/showcase/media/slant-launch.mp4), a fictional AI trading platform launch. The [motion showcase](examples/video/showcase) compares HyperFrames and Remotion versions side by side.

Build a narrated video about this repository on macOS (default speech calls Mistral; choose `say` for offline narration):

```sh
# Requires Google Chrome, ffmpeg and ffprobe on PATH. Speech is Mistral's Voxtral by default; set MISTRAL_API_KEY,
# or a Mac without one falls back to the local say voice (see Speech providers below).
RUN="runs/$(date +%Y%m%d-%H%M%S)"
node video.mjs examples/video/explainer.md --preview        # rehearse before spending a render
node video.mjs examples/video/explainer.md -o "$RUN"
open "$RUN/video.mp4"
node --test video.test.mjs rehearsal.test.mjs
```

The output directory must not already exist. Outputs: a 1280×720 H.264/AAC `video.mp4`, an embedded subtitle
track, separate `captions.vtt`, and a `storyboard.html` for reviewing the visuals. Captions are also visible in
the video. Motion roughly triples encode time (about half of realtime, so a two-minute video renders in just over
a minute). No new npm dependencies are needed: with `MISTRAL_API_KEY` set, narration is spoken by Voxtral; without it
a Mac falls back to its local `say` voice, so a key is optional, not required. Set `CHROME_PATH` if Chrome is elsewhere.
The existing book and walkthrough builders are unchanged.

### Speech providers

Speech is configured with flat front-matter keys. Voxtral is the default voice and sends narration text to Mistral's
API; `tts-provider: say` keeps everything on this machine.

```markdown
---
title: My video
tts-provider: mistral     # mistral (default) or say
tts-model: voxtral-mini-tts-3-0
tts-voice: voice_478      # say: an installed macOS voice; mistral: a preset slug or saved voice ID
tts-rate: 155             # say only: words per minute
tts-speed: 1              # any provider: pitch-preserving stretch of the speech, 0.5–2
---
```

- `mistral` (default): Mistral's Voxtral TTS (`POST /v1/audio/speech`) with `MISTRAL_API_KEY` in the environment.
  Defaults to model `voxtral-mini-tts-3-0` and voice `gb_jane_neutral`. Narration text leaves the machine — unlike
  the rest of the pipeline this step is not offline, so choose `say` for private material.
- `say`: macOS `say`, offline, no key needed. Voice defaults to Samantha at 155 wpm. It is also the fallback: a Mac
  with no `MISTRAL_API_KEY` still renders, spoken by Samantha, and `--check` says so before you spend a render.
  Off macOS the key is required, and the error says so.

Voxtral reads at about 2.0 words/s and has no rate setting, against 2.75 for `say` at 155 wpm, so the same script
runs 40% longer than with the local voice. `tts-speed: 1.4` brings it back in line (the same 12-shot script: 56.6s
at 1.0, 38.8s at 1.4), and `--check` reports the slower figure while the default voice is in use.
It stretches the synthesized speech with `atempo`, which preserves pitch, and lands before the pause is added,
so captions and cut lengths follow the shortened speech.

### Run archives

Use a new, dated directory under `runs/` for each render (ignored by Git), rather than `/tmp` if you want to keep it:

```text
runs/20261029-213500/
  preview.html        # the live view: refreshes itself, shows frames as they land, plays the video at the end
  manifest.json       # status, settings, tool versions, renderer hashes, beat timings, artifact hashes
  trace.jsonl         # timestamped command starts, completions, failures and error diagnostics
  source.md           # exact input storyboard snapshot
  storyboard.html    # rendered visuals, including embedded SVG diagrams and CSS
  captions.vtt
  video.mp4
  assets/
    000.txt           # narration for beat 000
    000.aiff          # original synthesized speech
    000.png           # captured visual with caption
    ...
```

The manifest maps every beat to its scene, narration, start/end times and relative asset paths. It checkpoints
before and after each beat; completed and failed runs inventory the retained files with SHA-256 hashes and sizes.
The trace records commands and arguments, durations, exit codes, and bounded error diagnostics—not environment
variables or a copy of all tool output. Tool versions and renderer-file hashes record how the run was produced;
this is provenance, not a guarantee of bit-identical regeneration on another machine.

Successful runs discard only Chrome's temporary profile and redundant intermediate MP4 clips. On failure these
scratch files are also retained under `.render-*` for debugging, alongside a failed manifest and any assets already
created. If the process is killed abruptly, the manifest may still say `running`; the trace and checkpoint show
where it stopped. Invalid input and output-directory collisions are rejected before a run is created. Runs are
never overwritten, automatically pruned, or uploaded. There is no resume or asset-cache behavior yet.

Archives can contain private source text, spoken content and local paths. Keep them private unless reviewed.
They live on local disk only: back up the run directory if it matters; Git ignores `runs/` and `/tmp` is temporary.

### Storyboard format

Write a video-specific Markdown storyboard: front matter `title`, then one `# Heading` per scene. Use ordinary
book Markdown and diagrams for the visual, plus exactly one narration block per scene:

```markdown
---
title: My video
pause: 0.35     # silence after every beat, seconds; 0.1 for a fast cut
visual: 1       # zoom on the visual, so the frame is not half empty; 1.2 for fast style
---

# Following a request

A short visual, code sample, or diagram goes here.

:::narration
A short paragraph spoken while the first visual beat is shown.

Another paragraph advances the diagram and updates the caption.
:::

# Word card

:::flash
Down 3x
Fewer cuts
:::

:::narration
A flash block turns the scene into big words with no caption line.
:::
```

Each narration paragraph is a beat (maximum 240 characters; keep it shorter for readable captions), and each scene
is one shot: only a new `# scene` changes the visual, so several beats in one scene hold the same picture. Speech
runs at the configured provider's pace (155 words per minute with the default say voice). Diagrams marked
`animate` reveal groups evenly across those beats; this is stepped scene animation, not word-level synchronization
or full-motion video. Use short visuals that fit one slide.

Rhythm comes from two things, and only one of them is the words:

- `:::narration hold=1.4` lengthens the shot its scene ends on, so a punchline sits in silence the way an editor
  holds a frame. It applies to the scene's last beat (the visual changes at the scene boundary, not before) and
  overrides `pause` for that beat only. Default hold is `pause`.
- the kind of motion is picked from the visual: a `:::flash` card cuts hard, a code block sits dead still so it can
  be read, anything else (text, figures) fades in and snaps from 6% to 100% over twelve frames. Motion on every cut
  is not punctuation.

Both are recorded per beat in the manifest (`hold`, `kind`), so a render can be audited for its shape.
`storyboard.html?scene=0&beat=0` previews a specific zero-indexed beat.

### Rehearsal before rendering

`node video.mjs script.md --preview` opens a rehearsal player instead of encoding: the storyboard, its diagrams and
its narration, with no MP4 and no Chrome frame loop. Play through it, click any beat to jump there, scrub the
timeline, replay a scene and loop it while rewriting a line. Edit the Markdown and save: the page picks up the change
within a second, keeps the beat you were on, and synthesizes only the narration that changed. A broken edit leaves
the last good version playable and shows the parse error. `Ctrl+C` in the terminal ends the session and deletes the
cached speech.

The page is served on loopback at a random path, read-only, and refuses cross-origin requests and other hosts; it
lives as long as the command. Speech is cached per voice and line in a temporary directory, so changing visuals,
holds or `tts-speed` costs no new synthesis, while a changed voice or line does. The rehearsal plays the browser's
version of the beat: it shows the visual, caption and animation step, not the final encode's zoom, fade or frame
rounding. Render once the wording settles.

### Watching and auditing a run

`preview.html` is written on every checkpoint, so a render can be watched in a browser while it runs: it refreshes
itself every two seconds while the run is live (and stops when it ends, so the player works), shows each beat's
frame, kind, hold and length as they land, and plays `video.mp4` afterwards with the first frame as its poster.
It follows the system light or dark appearance. It self-refreshes rather than polling `manifest.json` because a `file://` page cannot fetch it;
no server is involved.

When the render is done, `node video.mjs runs/<run> --inspect` prints what actually happened, per beat: measured
speech seconds, words per second, and how far that beat sits from the run's own median, plus the share of runtime
spent in holds and the estimate behind `--check`. Beats with eight or more words that speak at under 75% of the
median are listed as split candidates. Short lines are not flagged: a four-word line is one clause, and its length
is the provider's lead-in plus comma pauses, which no word count predicts. This is text rather than a page because
the reader is the agent revising the script.

Pace and rhythm are script decisions, so check them before paying for a render: `node video.mjs script.md --check`
prints shots, beats, words, estimated length, shots per minute, a rhythm bar with mean/sd/cv, and warnings for long
beats, scenes holding several beats, four similar shots in a row, no shot long enough to give the eye a rest, and an
even cadence. `examples/video/fireship.md` is the fast style (12 shots, 29 seconds, cv 0.37);
`examples/video/explainer.md` is the relaxed one.

Only render trusted Markdown: as with books, raw HTML and scripts are supported and run in Chrome. Captions are
synthesized locally; speech comes from the configured provider (Voxtral by default, local `say` when selected or
when no key is set — see Speech providers). Review factual claims, visual fit, speech pronunciation and timing before
sharing, and remember the default voice sends narration text to Mistral. Source research and script writing are author/agent tasks, not automatic behavior of this CLI. This
first version does not support music, sound effects, avatars, or precise cue timing.

## Review and revise

Ask the explainer skill to review code or critique a video, for example:
“Review `runs/<run>` for entertainment and pacing,” or “Create a video, review it, then revise once.”
The [review workflow](review/review.md) returns evidence-backed findings and prioritized changes;
video notes use timestamps and scene/beat IDs where available. It distinguishes audiovisual inspection from
transcript-and-frame sampling and leaves artifacts unchanged unless a revision was requested.

For a controlled video loop with separate reviewer and author agents:

```sh
node loop.mjs storyboard.md -o runs/my-loop --passes 2 --pause
```

Open `runs/my-loop/report.html` for per-pass reviews, video, and clickable frame evidence.
The original storyboard is copied, never edited. Requires pi with model access and the video toolchain;
each pass can incur speech and agent costs. See the [loop guide](web/src/content/docs/review-loop.md).

## Layout

- `web/`: the site: the gallery, the playground and the docs.
- `build.mjs`: the book and walkthrough CLI.
- `video.mjs`: the local narrated-video CLI; `examples/video/explainer.md` is the sample storyboard.
- `review/`: the review workflow, code review guidance, and video critique lens.
- `lib/rehearsal.mjs`, `lib/rehearsal.html`, `lib/rehearsal-player.js`: the `--preview` server and player;
  `rehearsal.test.mjs` covers it.
- `lib/render.mjs`: Markdown, directives and the page runtime (shared by books and walkthrough cards).
- `lib/diagrams.mjs`, `lib/highlight.mjs`: the flow and sequence DSLs, code highlighting.
- `lib/explainer.mjs`: which format a text is and the page it becomes, for every app over the renderer. It and what it
  imports run in a browser too.
- `lib/walkthrough.mjs`, `lib/walkthrough-page.mjs`: a walkthrough's outline and check questions; its page with the
  bundled sources.
- `lib/files.mjs`: renders one-pagers and videos to files in a sealed process, for the plugin and the MCP server.
- `mcp/`: the MCP server.
- `library/`: the library of explainers as files (`store.mjs`), the reader of video runs (`runs.mjs`), and the local
  server and page that show them.
- `book.css`: the design.
- `walkthrough/`: the browser runtime of walkthroughs. `dist/runtime.js` is prebuilt and committed, so building a
  walkthrough needs no bundler. Rebuild it with `cd walkthrough && npm install --ignore-scripts && npm run check &&
  npm run build`.

## License

MIT
