import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cues } from './src/cues.mjs';

const beats = Array.from({ length: 6 }, (_, i) => ({ startSeconds: i * 4, durationSeconds: 4, hold: 0.5 }));

test('state at any time is independent of what was sampled before', () => {
  const crashed = cues(10, beats); // mid-crash
  assert.deepEqual([crashed.server, crashed.memory, crashed.crash, crashed.record], [0, 0, 1, 1]);
  const end = cues(24, beats);
  assert.deepEqual([end.server, end.memory, end.record, end.done, end.waiting, end.retried], [1, 1, 1, 1, 0, 0]);
  assert.deepEqual(end.phases, [0.45, 0.45, 0.45, 0.45, 0.45, 1]);
  assert.deepEqual(cues(10, beats), crashed); // seeking back gives the same frame
});

test('dots travel inside their beat and the request dot is reused for the retry', () => {
  const mid = cues(1.4, beats).request;
  assert.ok(mid.opacity === 1 && mid.x > 0 && mid.x < 170);
  assert.equal(cues(8, beats).request.opacity, 0);
  const retry = cues(20.6, beats).request;
  assert.ok(retry.opacity === 1 && retry.x > 0 && retry.x < 170);
});
