// Shared by both HyperFrames scenes: one paused timeline, cue helpers, captions and the progress bar.
const tl = gsap.timeline({ paused: true });
const at = (i, fraction = 0) => film.beats[i].start + film.beats[i].action * fraction;
const span = (i, fraction) => film.beats[i].action * fraction;
// When the narrator reaches a word, so a letter can land on screen as it is spoken.
const said = (i, word) => {
  const k = film.beats[i].words.findIndex((w) => w.replace(/\W/g, '') === word);
  if (k < 0) throw new Error(`Beat ${i} never says "${word}"`);
  return film.beats[i].start + film.beats[i].wordStarts[k];
};
// Fade an element in at `from` and, when `to` is given, out again.
const show = (target, from, to, fade = 0.3) => {
  tl.to(target, { opacity: 1, duration: fade }, from);
  if (to !== undefined) tl.to(target, { opacity: 0, duration: fade }, to);
};
// Count a number up in place; a tweened property (unlike an onUpdate callback) survives seeking.
const count = (target, to, start, duration) => {
  tl.to(target, { textContent: to, snap: { textContent: 1 }, duration, ease: 'none' }, start);
};
tl.fromTo('#progress', { scaleX: 0 }, { scaleX: 1, duration: film.duration, ease: 'none' }, 0);
film.beats.forEach((beat, i) => beat.wordStarts.forEach((start, k) =>
  tl.to(`#caption-${i} span:nth-child(${k + 1})`, { opacity: 1, duration: 0.12 }, beat.start + start)));
window.__timelines = window.__timelines || {};
window.__timelines[film.id] = tl;
