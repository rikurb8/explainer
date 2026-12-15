// Cue helpers shared by the Remotion films and their tests. No imports, so Node can test them without a browser.

// Cues are fractions of each beat's spoken window, so re-recorded narration retimes the film.
export const cues = (film) => ({
  at: (i, fraction = 0) => film.beats[i].start + film.beats[i].action * fraction,
  span: (i, fraction) => film.beats[i].action * fraction,
  said: (i, word) => said(film, i, word),
});

// When the narrator reaches a word, so a letter can land on screen as it is spoken.
export function said(film, i, word) {
  const k = film.beats[i].words.findIndex((w) => w.replace(/\W/g, '') === word);
  if (k < 0) throw new Error(`Beat ${i} never says "${word}"`);
  return film.beats[i].start + film.beats[i].wordStarts[k];
}

const lerp = (a, b, p) => a + (b - a) * p;
export const mixPoint = (a, b, p) => ({ x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p) });
// The GSAP eases the HyperFrames scenes use, so both films move alike. quadOut is GSAP's default.
const quadOut = (p) => 1 - (1 - p) ** 2;
export const linear = (p) => p;
export const cubicOut = (p) => 1 - (1 - p) ** 3; // power2.out
export const inOut = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2); // power2.inOut
export const backOut = (p) => 1 + 3 * (p - 1) ** 3 + 2 * (p - 1) ** 2; // back.out(2)

// A value that passes through [start, duration, to, ease] steps in order: what a GSAP timeline of .to() calls
// gives for free, written as a function of time. Steps on one value must not overlap.
export function chain(t, value, steps, mix = lerp) {
  for (const [start, duration, to, ease = quadOut] of steps) {
    if (t <= start) break;
    value = t >= start + duration ? to : mix(value, to, ease((t - start) / duration));
  }
  return value;
}

// Fade in at `from` and, when `to` is given, out again.
export const shown = (t, from, to, fade = 0.3) => chain(t, 0, to === undefined ? [[from, fade, 1]] : [[from, fade, 1], [to, fade, 0]]);
export const counted = (t, to, start, duration) => Math.round(chain(t, 0, [[start, duration, to, linear]]));
