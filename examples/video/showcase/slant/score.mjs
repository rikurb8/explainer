import { execFileSync } from 'node:child_process';
import { cues } from '../timing.mjs';

// Nine bars between the two logo hits. Keep the notes on the grid and the UI sounds on the cuts.
export function score(film, target) {
  const { at } = cues(film), beat = (at(6) - at(1)) / 36, rate = 48000;
  const mix = new Float32Array(Math.ceil(film.duration * rate));
  const sine = cycles => Math.sin(2 * Math.PI * cycles);
  function sound(start, length, sample) {
    const offset = Math.round(start * rate);
    for (let i = Math.max(0, -offset); i < length * rate && offset + i < mix.length; i++) {
      const t = i / rate;
      mix[offset + i] += sample(t) * Math.min(1, t * 400, (length - t) * 70);
    }
  }
  const pluck = (start, hz, level) => sound(start, 1, t => level * Math.exp(-7 * t) * (sine(hz * t) + .3 * sine(hz * 2.003 * t)));
  let seed = 42;
  const noise = () => (seed = Math.imul(seed, 16807) >>> 0) / 2 ** 31 - 1;
  for (let i = -4; i < 36; i++) {
    const start = at(1) + i * beat, root = [55, 43.65, 65.41, 49][Math.floor((i + 16) / 4) % 4];
    const note = root * [8, 12, 16, 12][i & 3];
    pluck(start, note, .033);
    pluck(start + .75 * beat, note, .013);
    if (i < 0 || i >= 34) continue;
    sound(start, .35, t => .11 * Math.exp(-13 * t) * sine(50 * t - 2.8 * Math.exp(-45 * t)));
    sound(start + beat * .22, beat * .7, t => .055 * Math.exp(-4 * t) * (sine(root * t) + .5 * sine(root * 2 * t)));
    sound(start + beat * .5, .075, t => .026 * noise() * Math.exp(-55 * t));
    if (i % 2) sound(start, .17, t => .044 * noise() * Math.exp(-24 * t));
  }
  for (const i of [1, 3, 6]) {
    sound(at(i) - .32, .32, t => .024 * noise() * (t / .32) ** 3);
    sound(at(i), 1.8, t => .064 * Math.exp(-2 * t) * sine(55 * t));
  }
  for (const start of [at(3, .56), at(5, .94), at(6)]) {
    [440, 659.25, 880].forEach((hz, i) => pluck(start + .09 * i, hz, .05));
  }
  [220, 329.63, 440, 523.25].forEach(hz => sound(at(6), film.duration - at(6), t => .022 * Math.exp(-1.1 * t) * sine(hz * t)));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(rate), '-ac', '1', '-i', 'pipe:0', target], { input: mix });
}
