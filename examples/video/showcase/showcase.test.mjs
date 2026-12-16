import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { compose, timing } from './build.mjs';
import { model as eventloop, run } from './eventloop/model.mjs';
import { model as hashing } from './hashing/model.mjs';
import { model as slant } from './slant/model.mjs';
import { chain, cues, mixPoint } from './timing.mjs';

const storyboard = (id) => readFileSync(new URL(`./${id}/storyboard.md`, import.meta.url), 'utf8');
const preview = (beats) => ({
  beats: Array.from({ length: beats }, (_, i) => ({
    title: `Beat ${i}`, narration: 'Store <A> & B.', audio: `${i}abc.wav`, startSeconds: i * 4, durationSeconds: 4, hold: 0.5, wordEnds: [1, 2, 3, 3.5],
  })),
});

test('the ring only moves keys onto the new server; modulo moves most of them', () => {
  const m = hashing();
  const movedOnRing = m.keys.filter((k) => k.ring4 !== k.ring5);
  assert.ok(movedOnRing.length > 0 && movedOnRing.every((k) => k.ring5 === 4));
  assert.equal(movedOnRing.length, m.movedRing);
  assert.ok(m.pctMod > 70 && m.pctRing < 35, `${m.pctMod}% vs ${m.pctRing}%`);
  assert.ok(m.keys.every((k) => k.mod4 < 4 && k.ring4 < 4), 'no key belongs to the fifth server before it joins');
});

test('the narration quotes the percentages the model computed', () => {
  const m = hashing(), words = { 83: 'Eighty-three', 25: 'Twenty-five' };
  for (const pct of [m.pctMod, m.pctRing]) assert.ok(words[pct] && storyboard('hashing').includes(words[pct]), `storyboard should say ${pct}`);
  assert.ok(storyboard('eventloop').includes(eventloop().output.map((o) => o.text).join(', ')));
});

test('the event loop drains every microtask before each task', () => {
  const printed = (lines) => run(lines).filter((e) => e.out).map((e) => e.out).join('');
  assert.equal(eventloop().output.map((o) => o.text).join(''), 'ADCB');
  assert.equal(printed([{ task: '1' }, { task: '2' }, { micro: '3' }, { micro: '4' }, { log: '5' }]), '53412');
});

test('a chain of steps gives the same value however the film is seeked', () => {
  const steps = [[1, 1, 10, (p) => p], [4, 2, 0, (p) => p]];
  assert.deepEqual([0, 1.5, 3, 5, 9].map((t) => chain(t, 0, steps)), [0, 5, 10, 5, 0]);
  assert.deepEqual(chain(1.5, { x: 0, y: 0 }, [[1, 1, { x: 10, y: 20 }, (p) => p]], mixPoint), { x: 5, y: 10 });
});

test('Slant sizes the simulated breakout from the narrated entry, stop and risk', () => {
  const m = slant();
  assert.deepEqual([m.entry, m.relative, m.stop, m.risk, m.shares], [51, 3, 49, 50, 25]);
  assert.equal((m.entry - m.stop) * m.shares, m.risk);
  assert.match(storyboard('slant'), /twenty-five shares/);
});

test('all scenes compose from measured timing with local media and escaped captions', () => {
  for (const [id, model] of [['slant', slant()], ['hashing', hashing()], ['eventloop', eventloop()]]) {
    const film = timing(id, preview(model.beats), model);
    assert.equal(film.duration, model.beats * 4);
    assert.deepEqual(film.beats[1].wordStarts, [0, 1, 2, 3]);
    assert.equal(cues(film).at(1, 0.5), 4 + 3.5 / 2);
    const html = compose(film);
    assert.match(html, new RegExp(`data-composition-id="${id}" data-start="0" data-duration="${film.duration}"`));
    assert.match(html, /id="voice-1" src="assets\/1abc.wav" data-start="4" data-duration="4"/);
    assert.match(html, /<span>&lt;A&gt;<\/span> <span>&amp;<\/span>/);
    assert.doesNotMatch(html, /__[A-Z]+__/);
    assert.doesNotMatch(html.replace('http://www.w3.org/2000/svg', ''), /https?:\/\//);
  }
});

test('rejects a storyboard that does not match the film, bad timing and unsafe media paths', () => {
  const model = eventloop();
  for (const mutate of [(p) => p.beats.pop(), (p) => { p.beats[1].startSeconds = 0; }, (p) => { p.beats[0].hold = 4; }, (p) => { p.beats[0].audio = '../private.wav'; }]) {
    const p = preview(model.beats);
    mutate(p);
    assert.throws(() => timing('eventloop', p, model));
  }
});
