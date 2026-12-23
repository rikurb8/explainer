---
title: Working on this site
description: The gallery, the playground, these docs, and how to build and test them.
---
The site is an Astro app in `web/`. Its interface is built with
[Elanor](https://elanor.earendil.com); the explainers it shows keep their own design.
The built site is static files and needs no server.

## Start

With Node.js 22.23.4 or newer, from the repository root:

```sh
npm --prefix web ci --ignore-scripts
npm run web:dev
```

This builds the gallery's examples, then serves the site and refreshes it as you save.

## Where things are

| Part | Files |
| --- | --- |
| Docs | `web/src/content/docs/*.md`, and their order in `web/src/site.ts` |
| Gallery | `web/gallery.mjs` |
| Playground | `web/src/ui/Playground.tsx`, and its first texts in `web/src/starters/` |
| Home page | `web/src/ui/Home.tsx` |
| The local library's page | `web/library/`, built into `library/app/` with `npm run library:build` |

## Write docs

A page is Markdown with a `title` and a `description`. Link to another page from the
site's root, as in `/docs/mcp/`; the site adds the path it is hosted under. A block that
starts with `:::caution[Title]` and ends with `:::` is a warning.

## Add an example

Add a row to `web/gallery.mjs` that names a source in `examples/`. Then make its picture,
which needs Chrome, and ffmpeg for a video:

```sh
npm --prefix web run gallery
npm --prefix web run shots
```

Commit the picture in `web/src/shots/`. The pages themselves are built from their
Markdown every time, so they always show what the code makes now.

The playground runs the same builder, `lib/explainer.mjs`. Keep that file and what it
imports free of Node.js modules. What people type stays inside a sandboxed frame.

## Test and build

```sh
npm run web:test
npm run web:build
npm --prefix web run preview
```

The build type-checks the site and writes it to `web/dist/`. To host it below a path, set
`BASE=/explainer` when you build. `SITE=https://example.org` sets its address.
