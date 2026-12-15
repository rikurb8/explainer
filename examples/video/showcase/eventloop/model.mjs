// A tiny event loop: the film animates whatever order this produces, so the picture cannot disagree with the rules.
import { highlight } from '../../../../lib/highlight.mjs';

export const program = [
  { source: "console.log('A');", log: 'A' },
  { source: "setTimeout(() => console.log('B'), 0);", task: 'B' },
  { source: "Promise.resolve().then(() => console.log('C'));", micro: 'C' },
  { source: "console.log('D');", log: 'D' },
];

export function run(lines) {
  const events = [], queues = { micro: [], task: [] };
  lines.forEach((op, line) => {
    if (op.log) events.push({ kind: 'log', line, out: op.log });
    for (const queue of ['task', 'micro']) {
      if (!op[queue]) continue;
      events.push({ kind: 'enqueue', queue, line, slot: queues[queue].length });
      queues[queue].push({ line, out: op[queue] });
    }
  });
  // shortcut: callbacks here only log; let them enqueue more work when a film needs nested callbacks.
  const drain = (queue, limit) => {
    for (let n = 0; n < limit && queues[queue].length; n++) events.push({ kind: 'run', queue, ...queues[queue].shift() });
  };
  // Stack empty: every microtask first, then one task, then microtasks again.
  drain('micro', Infinity);
  while (queues.task.length) { drain('task', 1); drain('micro', Infinity); }
  return events;
}

// One layout for both renderers, so a difference between the two films is a difference between the tools.
const LINE = 64, lineTop = (line) => 280 + line * LINE;
const lanes = { stack: 250, micro: 465, task: 680 };
const home = (lane) => ({ x: 1150, y: lanes[lane] + 84 });
const tone = { micro: '#c58af9', task: '#f2c14e' };

export function model() {
  const events = run(program);
  return {
    lanes, lineTops: program.map((_, line) => lineTop(line)),
    chips: program.map((op, line) => {
      const queue = op.task ? 'task' : op.micro ? 'micro' : null;
      const text = `console.log('${op.log ?? op.task ?? op.micro}')`;
      return { text: queue ? `() => ${text}` : text, color: tone[queue] ?? '#5b9cf5', code: { x: 148, y: lineTop(line) - 8 }, wait: queue && home(queue), stack: home('stack') };
    }),
    beats: events.length + 2, // a question before, the answer after
    lines: program.map((op) => highlight(op.source)),
    events,
    output: events.filter((e) => e.out).map((e, n) => ({ text: e.out, x: 160 + n * 130, color: tone[e.queue] ?? '#e8eaf0' })),
  };
}
