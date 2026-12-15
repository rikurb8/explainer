// The film as a pure function of time: every value below is derived from the frame, never stored.
import { Easing, interpolate } from 'remotion';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const fade = (t, start, duration = 0.1) => interpolate(t, [start, start + duration], [0, 1], clamp);
const shown = (t, from, to, fadeIn = 0.1, fadeOut = 0.1) => Math.min(fade(t, from, fadeIn), 1 - fade(t, to, fadeOut));
const slide = (t, start, duration, distance) =>
  interpolate(t, [start, start + duration], [0, distance], { ...clamp, easing: Easing.inOut(Easing.cubic) });

// Cue positions match ../hyperframes/scene.html so the two renders can be compared frame for frame.
export function cues(t, beats) {
  const at = (i, fraction = 0) => beats[i].startSeconds + (beats[i].durationSeconds - beats[i].hold) * fraction;
  const span = (i, fraction) => (beats[i].durationSeconds - beats[i].hold) * fraction;
  const first = t < beats[5].startSeconds; // the request dot travels twice
  return {
    phases: beats.map((b, i) => 0.45 + 0.55 * shown(t, b.startSeconds, i < beats.length - 1 ? at(i + 1) : 1e9, 0.15, 0.15)),
    request: first
      ? { opacity: shown(t, at(0, 0.12), at(0, 0.6), 0.1, 0.15), x: slide(t, at(0, 0.18), span(0, 0.38), 170) }
      : { opacity: shown(t, at(5, 0.04), at(5, 0.34)), x: slide(t, at(5, 0.08), span(5, 0.24), 170) },
    commit: { opacity: shown(t, at(1, 0.15), at(1, 0.62)), x: slide(t, at(1, 0.2), span(1, 0.4), 180) },
    replay: { opacity: shown(t, at(4, 0.08), at(4, 0.56)), x: slide(t, at(4, 0.14), span(4, 0.4), -180) },
    reply: { opacity: shown(t, at(5, 0.55), at(5, 0.82)), x: slide(t, at(5, 0.58), span(5, 0.22), -170) },
    memory: Math.max(shown(t, at(0, 0.63), at(2, 0.23), 0.25, 0.01), fade(t, at(4, 0.6), 0.25)),
    record: fade(t, at(1, 0.65), 0.25),
    server: 1 - shown(t, at(2, 0.22), at(3, 0.22), 0.18, 0.3),
    crash: shown(t, at(2, 0.27), at(3, 0.15), 0.15, 0.15),
    fresh: fade(t, at(3, 0.3), 0.2),
    waiting: 1 - fade(t, at(5)),
    retried: shown(t, at(5), at(5, 0.84)),
    done: fade(t, at(5, 0.86), 0.15),
  };
}
