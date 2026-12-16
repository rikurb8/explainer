// Speech first, then both renderers get the same measured timing, the same model and the same audio.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { prepareRehearsal } from '../../../lib/rehearsal.mjs';
import { encode } from '../../../lib/render.mjs';
import { fonts } from './fonts.mjs';
import { score } from './slant/score.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = (...parts) => readFileSync(path.join(HERE, ...parts), 'utf8');
export const films = ['slant', 'hashing', 'eventloop'];

// What both renderers read: beat windows in seconds, with the hold split off so motion ends before the pause.
export function timing(id, preview, model) {
  if (preview.beats.length !== model.beats) throw new Error(`${id}: storyboard has ${preview.beats.length} beats, the film animates ${model.beats}`);
  let end = 0;
  const beats = preview.beats.map((b) => {
    if (!Number.isFinite(b.durationSeconds) || !(b.hold >= 0) || b.hold >= b.durationSeconds || Math.abs(b.startSeconds - end) > 1e-6) throw new Error(`${id}: invalid timing for "${b.title}"`);
    if (!/^[a-f0-9]+\.wav$/.test(b.audio)) throw new Error(`${id}: expected a generated local WAV filename`);
    end += b.durationSeconds;
    const words = b.narration.split(' ');
    return { start: b.startSeconds, duration: b.durationSeconds, action: b.durationSeconds - b.hold, audio: b.audio, words, wordStarts: words.map((_, k) => (k ? b.wordEnds[k - 1] : 0)) };
  });
  return { id, duration: end, beats, model };
}

export function compose(film) {
  const fontFaces = fonts.map((f) => `@font-face{font-family:"${f.family}";font-weight:${f.weight};src:url(assets/${f.file}) format("woff2")}`).join('\n');
  const media = film.beats.map((b, i) => `
<audio id="voice-${i}" src="assets/${b.audio}" data-start="${b.start}" data-duration="${b.duration}" data-track-index="1"></audio>
<p id="caption-${i}" class="caption clip" data-start="${b.start}" data-duration="${b.duration}" data-track-index="2">${b.words.map((w) => `<span>${encode(w)}</span>`).join(' ')}</p>`).join('');
  // Function replacers: the inserted text may contain "$".
  return read(film.id, 'scene.html')
    .replace('__CSS__', () => `${fontFaces}\n${read('base.css')}\n${read(film.id, 'film.css')}\n.caption span{opacity:.4}`)
    .replace('__MEDIA__', () => media)
    .replace('__PRELUDE__', () => `const film = ${JSON.stringify(film).replaceAll('<', '\\u003c')};\n${read('prelude.js')}`)
    .replaceAll('__DURATION__', () => String(film.duration));
}

export async function build() {
  const data = {};
  mkdirSync(path.join(HERE, 'build/fonts'), { recursive: true });
  for (const id of films) {
    const assets = path.join(HERE, 'build', id, 'assets');
    mkdirSync(assets, { recursive: true });
    const { model } = await import(`./${id}/model.mjs`);
    const preview = prepareRehearsal(read(id, 'storyboard.md'), assets, undefined, (p) => console.log(`${id}: speech ${p.completed}/${p.total}`));
    data[id] = timing(id, preview, model());
    if (id === 'slant') score(data[id], path.join(assets, 'score.wav'));
    copyFileSync(path.join(HERE, 'node_modules/gsap/dist/gsap.min.js'), path.join(assets, 'gsap.min.js'));
    for (const f of fonts) for (const to of [assets, path.join(HERE, 'build/fonts')]) copyFileSync(path.join(HERE, 'node_modules/@fontsource', f.slug, 'files', `${f.slug}-latin-${f.weight}-normal.woff2`), path.join(to, f.file));
    writeFileSync(path.join(HERE, 'build', id, 'index.html'), compose(data[id]));
    console.log(`Built build/${id}/index.html (${data[id].duration.toFixed(2)}s)`);
  }
  writeFileSync(path.join(HERE, 'build/data.json'), JSON.stringify(data));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await build();
