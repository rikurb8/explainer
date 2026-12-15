import React from 'react';
import { interpolateColors } from 'remotion';
import { chain, counted, cubicOut, cues, inOut, mixPoint, shown } from '../timing.mjs';
import { Shell, useTime } from '../shared.jsx';

const mixColor = (a, b, p) => interpolateColors(p, [0, 1], [a, b]);

// One key for the whole film. Its position, colour, size and opacity are each a chain of legs.
function Dot({ k, m, t, at, span }) {
  const stagger = k.i / m.total, lap = k.rank / m.total, claim = at(5, 0.45) + lap * span(5, 0.3);
  const appear = at(0, 0.12) + stagger * span(0, 0.5), demo = k.i === m.demo, moved = k.ring5 !== k.ring4;
  const squeeze = [at(1, 0.1), span(1, 0.7)], reshuffle = [at(2, 0.1) + stagger * span(2, 0.45), 0.7], bend = [at(3, 0.15) + lap * span(3, 0.2), 0.9];
  const p = chain(t, k.p4, [[...squeeze, k.p4w, inOut], [...reshuffle, k.p5, inOut], [...bend, k.ring, inOut]], mixPoint);
  const fill = chain(t, m.colors[k.mod4], [
    [...reshuffle, m.colors[k.mod5], inOut], [...bend, m.colors[k.ring4], inOut],
    ...(moved ? [[claim, 0.2, m.colors[k.ring5]]] : []),
  ], mixColor);
  const opacity = chain(t, 0, [
    [appear, 0.25, 1],
    ...(demo ? [] : [[at(4, 0.05), 0.3, 0.2], [at(5, 0), 0.3, 1]]),
    ...(moved ? [] : [[at(5, 0.45), 0.3, 0.3]]),
    [at(6, 0), 0.4, 0],
  ]);
  const scale = chain(t, 0, [
    [appear, 0.25, 1],
    ...(demo ? [[at(4, 0.05), 0.3, 2.2], [at(5, 0), 0.3, 1]] : []),
    ...(moved ? [[claim, 0.2, 2], [claim + 0.2, 0.3, 1]] : []),
  ]);
  return <circle cx={p.x} cy={p.y} r={8 * scale} fill={fill} opacity={opacity} />;
}

export function Hashing({ film }) {
  const t = useTime(), m = film.model, { at, span } = cues(film);
  const squeeze = [[at(1, 0.1), span(1, 0.7), 1, inOut]];
  const lerp = (a, b) => a + (b - a) * chain(t, 0, squeeze);
  const ringOut = chain(t, 1, [[at(6, 0), 0.4, 0]]);
  const joins = (s) => (s < 4 ? at(3, 0.45) : at(5, 0.15));
  const bars = [['modRow', 'hash(key) % N', 'var(--red)', m.pctMod, at(6, 0.3), span(6, 0.2)], ['ringRow', 'hash ring', 'var(--green)', m.pctRing, at(6, 0.66), span(6, 0.12)]];
  return (
    <Shell film={film} kicker="Distributed systems" title="Add one server. How many keys move?">
      <div className="formula mono" style={{ opacity: shown(t, at(0, 0.55), at(3, 0)) }}>
        hash(key) % <b className="swap">
          <span style={{ opacity: 1 - shown(t, at(2, 0.05), undefined, 0.2) }}>4</span>
          <span style={{ opacity: shown(t, at(2, 0.05), undefined, 0.2) }}>5</span>
        </b>
      </div>
      <svg viewBox="0 0 1920 1080">
        {m.boxes4.map((from, s) => {
          const x = lerp(from.x, m.boxes5[s].x), w = lerp(from.w, m.boxes5[s].w);
          return (
            <g key={s} opacity={shown(t, s < 4 ? at(0, 0.05) : at(1, 0.3), at(3, 0))}>
              <rect className="bucket" x={x} y={from.y} width={w} height={from.h} rx="16" />
              <text className="bucketLabel mono" x={x + w / 2} y={from.y - 18} textAnchor="middle" fill={m.colors[s]}>cache-{s}</text>
            </g>
          );
        })}
        <g opacity={ringOut}>
          <circle className="ring" cx={m.center.x} cy={m.center.y} r="295" pathLength="1" strokeDasharray="1"
            strokeDashoffset={chain(t, 1, [[at(3, 0.12), span(3, 0.25), 0, inOut]])} transform={`rotate(-90 ${m.center.x} ${m.center.y})`} />
          {m.markers.map((marker, i) => (
            <line key={i} className="marker" stroke={m.colors[marker.s]} opacity={shown(t, joins(marker.s))} x1={marker.a.x} y1={marker.a.y} x2={marker.b.x} y2={marker.b.y} />
          ))}
          <path className="arc" d={m.arc.d} pathLength="1" strokeDasharray="1" opacity={chain(t, 1, [[at(5, 0), 0.3, 0]])}
            strokeDashoffset={chain(t, 1, [[at(4, 0.25), span(4, 0.5), 0, inOut]])} />
          <text className="arcLabel mono" x={m.label.x} y={m.label.y} textAnchor={m.label.anchor} opacity={shown(t, at(4, 0.3), at(5, 0))}>{m.label.text}</text>
        </g>
        {m.keys.map((k) => <Dot key={k.i} k={k} m={m} t={t} at={at} span={span} />)}
      </svg>
      <div className="legend mono" style={{ opacity: ringOut }}>
        {m.colors.map((color, s) => <div key={s} style={{ opacity: shown(t, joins(s)) }}><i style={{ background: color }} />cache-{s}</div>)}
        <small style={{ opacity: shown(t, at(3, 0.45)) }}>{m.vnodes} points each</small>
      </div>
      <div className="counter mod" style={{ opacity: shown(t, at(2, 0.1), at(3, 0)) }}><b>{counted(t, m.pctMod, at(2, 0.1), span(2, 0.45) + 0.7)}%</b>of keys moved</div>
      <div className="counter ringCount" style={{ opacity: shown(t, at(5, 0.45)) * ringOut }}><b>{counted(t, m.pctRing, at(5, 0.45), span(5, 0.3) + 0.5)}%</b>of keys moved</div>
      <div className="bars" style={{ opacity: shown(t, at(6, 0.1)) }}>
        {bars.map(([row, name, color, pct, start, duration]) => (
          <div key={row} className={`row ${row}`}>
            <div className="name mono">{name}</div>
            <div className="bar" style={{ background: color, width: pct * 11, transform: `scaleX(${chain(t, 0, [[start, duration, 1, cubicOut]])})` }} />
            <b style={{ left: pct * 11 + 28 }}>{counted(t, pct, start, duration)}%</b>
          </div>
        ))}
      </div>
    </Shell>
  );
}
