import React from 'react';
import { backOut, chain, cues, inOut, mixPoint, shown } from '../timing.mjs';
import { Shell, useTime } from '../shared.jsx';

// Turn the model's events into per-element legs once; every frame then just samples them.
function plan(film) {
  const m = film.model, { at, span, said } = cues(film), last = film.beats.length - 1;
  const chips = m.chips.map(() => ({ opacity: [], move: [] })), glow = { opacity: [], y: [] };
  const outs = [];
  m.events.forEach((event, n) => {
    const i = n + 1, chip = chips[event.line], spot = m.chips[event.line];
    const land = () => {
      const when = said(i, event.out), pulse = film.beats[last].start + film.beats[last].wordStarts[outs.length];
      // The answer beat reads the letters out; each one pulses as it is spoken.
      outs.push({ opacity: [[when, 0.25, 1]], scale: [[when, 0.25, 1, backOut], [pulse, 0.12, 1.25], [pulse + 0.12, 0.2, 1]] });
      return when;
    };
    if (event.kind !== 'run') {
      glow.y.push([at(i, 0), 0, m.lineTops[event.line] - 252]);
      glow.opacity.push([at(i, 0), 0.15, 1], [at(i, 0.9), 0.15, 0]);
    }
    if (event.kind === 'log') {
      // A plain statement: onto the stack, print, off again.
      chip.opacity.push([at(i, 0.05), 0.15, 1], [Math.max(land() + 0.15, at(i, 0.45)), 0.2, 0]);
      chip.move.push([at(i, 0.08), span(i, 0.3), spot.stack, inOut]);
    } else if (event.kind === 'enqueue') {
      chip.opacity.push([at(i, 0.25), 0.15, 1]);
      chip.move.push([at(i, 0.3), span(i, 0.4), spot.wait, inOut]);
    } else {
      chip.move.push([at(i, 0.35), span(i, 0.3), spot.stack, inOut]);
      chip.opacity.push([land() + 0.15, 0.2, 0]);
    }
  });
  return { chips, glow, outs, guessOut: at(1, 0), ruleIn: at(m.events.findIndex((e) => e.kind === 'run') + 1, 0) };
}

export function EventLoop({ film }) {
  const t = useTime(), m = film.model;
  const p = React.useMemo(() => plan(film), [film]);
  return (
    <Shell film={film} kicker="JavaScript" title="What order does this print in?">
      <div className="code mono">
        <div className="glow" style={{ opacity: chain(t, 0, p.glow.opacity), transform: `translateY(${chain(t, 0, p.glow.y)}px)` }} />
        {m.lines.map((html, line) => <div key={line} className="line" style={{ top: m.lineTops[line] - 250 }} dangerouslySetInnerHTML={{ __html: html }} />)}
      </div>
      <div className="console mono">
        <small>Console</small>
        <div className="guess" style={{ opacity: 1 - shown(t, p.guessOut, undefined, 0.2) }}>????</div>
        {m.output.map((out, n) => (
          <div key={n} className="out" style={{ left: out.x - 120, color: out.color, opacity: chain(t, 0, p.outs[n].opacity), transform: `scale(${chain(t, 1.6, p.outs[n].scale)})` }}>{out.text}</div>
        ))}
      </div>
      <div className="lane" style={{ top: m.lanes.stack }}><small>Call stack</small></div>
      <div className="lane" style={{ top: m.lanes.micro }}><small>Microtask queue</small><i>runs first</i></div>
      <div className="lane" style={{ top: m.lanes.task }}><small>Task queue</small><i>one per turn</i></div>
      {m.chips.map((chip, line) => {
        const at = chain(t, chip.code, p.chips[line].move, mixPoint);
        return <div key={line} className="chip mono" style={{ borderColor: chip.color, color: chip.color, opacity: chain(t, 0, p.chips[line].opacity), transform: `translate(${at.x}px, ${at.y}px)` }}>{chip.text}</div>;
      })}
      <div className="rule" style={{ opacity: shown(t, p.ruleIn) }}>stack empty → all microtasks → one task</div>
    </Shell>
  );
}
