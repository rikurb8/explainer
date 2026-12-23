import React from 'react';
import { Audio, staticFile } from 'remotion';
import { Shell, useTime } from '../shared.jsx';
import { chain, counted, cubicOut, cues, inOut, linear } from '../timing.mjs';

export function Slant({ film }) {
  const t = useTime(), m = film.model, { at, span } = cues(film);
  const ramp = (start, duration, ease) => chain(t, 0, [[start, duration, 1, ease]]);
  const rise = (start, duration, y, ease) => {
    const opacity = ramp(start, duration, ease);
    return { opacity, transform: `translateY(${y * (1 - opacity)}px)` };
  };
  const pan = ramp(0, at(3), linear), ask = ramp(at(2), .5, cubicOut), send = ramp(at(3) - .28, .28);
  const enter = ramp(at(3), .5, cubicOut), zoom = ramp(at(3) + .5, at(6) - at(3) - .5, linear);
  const exit = ramp(at(4) - .24, .24), click = at(5, .94), cursor = ramp(at(5, .64), span(5, .3), inOut);
  const slate = t < at(3) ? 1 : 6;
  const edge = chain(t, -25, [[at(1) - .25, .5, 100, inOut], [at(2) - .25, .5, -25, inOut], [at(6) - .25, .5, 100, inOut]]);
  return (
    <div style={{ '--caption-alpha': 1 - ramp(at(6, 1), .3) }}>
      <Shell film={film}>
        <Audio src={staticFile('slant/assets/score.wav')} />
        <div className="silk" style={{ transform: `translate(${50 - pan * 390}px,${30 - pan * 190}px) scale(${1.15 - pan * .15})` }} dangerouslySetInnerHTML={{ __html: m.ribbon }} />
        {t < at(1, .2) && <div className="hook" style={{ transform: `translateY(${70 * (1 - ramp(0, .5, cubicOut))}px)` }}>
          Trade in<div style={rise(at(0, .28), .5, 90, cubicOut)}>plain English.</div>
        </div>}
        {t >= at(2) - .3 && t < at(6) + .25 && <div className="desk">
          <div className="nav"><b><i />Slant</b><span className="mono">Paper trading</span></div>
          <div className="ask card" style={{ opacity: 1 - send, transform: `translateY(${60 * (1 - ask)}px) scale(${.87 + .13 * ask + .14 * send})` }}>
            <b>Ask Slant</b><div className="query">{m.prompt.map((word, i) => t >= at(2, .08 + .78 * i / (m.prompt.length - 1)) && word + ' ')}</div><strong>↑</strong>
          </div>
          <div className="terminal" style={{ opacity: enter, transform: `translateY(${50 * (1 - enter)}px) scale(${.9 + .1 * enter + .04 * zoom})` }}>
            <div className="market card">
              <div className="quote"><b>NOVA</b> Nova Dynamics <strong style={{ opacity: ramp(at(3, .5), .2) }}>${m.entry}.00</strong></div>
              <div className="chart" style={{ clipPath: `inset(0 ${100 * (1 - ramp(at(3), span(3, .56), linear))}% 0 0)` }} dangerouslySetInnerHTML={{ __html: m.chart }} />
              <div className="stop mono" style={{ opacity: ramp(at(4, .36), .3) }}>STOP ${m.stop}</div>
            </div>
            <div className="match card" style={{ opacity: 1 - exit, transform: `translateY(${-50 * exit}px)` }}>
              <b><i />Slant AI</b><h2>1 match</h2>
              <div className="row" style={rise(at(3, .48), .3, 25)}>Crossed $50 <strong>Yes</strong></div>
              <div className="row" style={rise(at(3, .74), .3, 25)}>Relative volume <strong>{m.relative.toFixed(1)}×</strong></div>
            </div>
            <div className="ticket card" style={rise(at(4), .28, 50)}><b>Buy NOVA</b>
              {['Entry', 'Stop', 'Planned risk'].map((name, i) => (
                <div key={name} className="row" style={{ opacity: ramp(at(4, .04 + i * .32), .24) }}>{name}<strong>${[m.entry, m.stop, m.risk][i]}</strong></div>
              ))}
              <div className="size" style={{ opacity: ramp(at(5, .08), .3) }}><b>{counted(t, m.shares, at(5, .08), span(5, .33))}</b> shares</div>
              {t < click ? <div className="approve" style={{ opacity: ramp(at(5, .42), .3), transform: `scale(${1 - .06 * ramp(click - .1, .1)})` }}>Approve paper trade</div>
                : <div className="sent" style={{ opacity: ramp(click, .15) }}>✓ Paper order sent</div>}
              <div className="cursor" style={{ opacity: cursor - ramp(click + .1, .2), transform: `translate(${140 * (1 - cursor)}px,${100 * (1 - cursor)}px)` }} />
            </div>
          </div>
        </div>}
        <div className="slate" style={{ clipPath: `polygon(0 0, ${edge + 25}% 0, ${edge}% 100%, 0 100%)` }}>
          <div className="brand" style={{ transform: `scale(${.74 + .26 * ramp(at(slate), .55, cubicOut)})` }}><i />Slant</div>
          {slate === 1 ? <div className="tag" style={rise(at(1, .34), .38, 45)}>Your AI trading desk</div>
            : <div className="cta" style={rise(at(6, .34), .38, 45)}>Start paper trading <b>↗</b></div>}
        </div>
      </Shell>
    </div>
  );
}
