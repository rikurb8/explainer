import React from 'react';
import { AbsoluteFill, Audio, Composition, Sequence, registerRoot, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { cues } from './cues.mjs';

const FPS = 30;
const phases = ['01 Request', '02 Commit', '03 Crash', '04 Restart', '05 Replay', '06 Retry / reply'];
const css = `
.film{--paper:#fbf8f2;--ink:#282621;--muted:#69655c;--rust:#9c432b;--blue:#285d78;--rule:#c8c1b5;
  background:var(--paper);color:var(--ink);font-family:Arial,sans-serif;padding:48px 64px;box-sizing:border-box}
.kicker{font-size:19px;letter-spacing:3px;text-transform:uppercase;color:var(--muted)}
h1{font:54px/1.1 Georgia,serif;letter-spacing:-1.5px;margin:15px 0 24px}
.diagram{position:absolute;left:64px;top:190px;width:1152px;height:310px;overflow:visible}
.panel{fill:var(--paper);stroke:var(--rule);stroke-width:2}.blue{fill:var(--blue)}.rust{fill:var(--rust)}
.label{font:22px Arial,sans-serif;fill:var(--ink)}.small{font:19px Arial,sans-serif;fill:var(--muted)}
.mono{font:20px Menlo,monospace;fill:var(--ink)}.wire{fill:none;stroke:var(--rule);stroke-width:2}
.phases{position:absolute;left:64px;right:64px;top:510px;display:flex;justify-content:space-between;border-top:1px solid var(--rule);padding-top:18px;color:var(--muted);font-size:19px}
.caption{position:absolute;left:64px;right:64px;top:568px;margin:0;font:25px/1.4 Georgia,serif}
.footnote{position:absolute;left:64px;right:64px;bottom:20px;font-size:19px;color:var(--muted)}
.progress{position:absolute;bottom:0;left:0;width:1280px;height:4px;background:var(--rust);transform-origin:left}`;

const Dot = ({ cue, children }) => <g opacity={cue.opacity} transform={`translate(${cue.x})`}>{children}</g>;

function Film({ beats }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const c = cues(frame / FPS, beats);
  return (
    <AbsoluteFill className="film">
      <style>{css}</style>
      <div className="kicker">Explainer / motion proof</div>
      <h1>What survives a crash</h1>
      <svg className="diagram" viewBox="0 0 1152 310">
        <path className="wire" d="M230 135H456 M696 135H922" />
        <rect className="panel" x="0" y="36" width="230" height="220" rx="8" />
        <text className="label" x="24" y="76">Client</text>
        <text className="small" x="24" y="108">request ID: r42</text>
        <text className="mono" x="24" y="159">write x = 7</text>
        <text className="small" x="24" y="218" opacity={c.waiting}>waiting for reply</text>
        <text className="small" x="24" y="218" opacity={c.retried}>retry: same ID r42</text>
        <text className="small" x="24" y="218" opacity={c.done}>acknowledged</text>
        <rect className="panel" x="456" y="36" width="240" height="220" rx="8" strokeDasharray="6 5" />
        <g opacity={c.server}>
          <rect className="panel" x="456" y="36" width="240" height="220" rx="8" />
          <text className="label" x="480" y="76">Server</text>
          <text className="small" x="480" y="108">volatile memory</text>
          <g opacity={c.memory}>
            <rect x="480" y="134" width="192" height="48" rx="4" fill="#e5edf1" />
            <text className="mono" x="498" y="165">x = 7</text>
          </g>
          <text className="small" x="480" y="218" opacity={c.fresh}>replacement process</text>
        </g>
        <text className="label" x="492" y="163" opacity={c.crash} style={{ fill: 'var(--rust)' }}>CRASHED</text>
        <rect className="panel" x="922" y="36" width="230" height="220" rx="8" />
        <text className="label" x="946" y="76">Durable log</text>
        <text className="small" x="946" y="108">outside the process</text>
        <g opacity={c.record}>
          <rect x="940" y="134" width="194" height="48" rx="4" fill="#eee1d8" />
          <text className="mono" x="951" y="165">r42: x = 7</text>
          <text className="small" x="946" y="218">committed</text>
        </g>
        <Dot cue={c.request}><circle cx="260" cy="135" r="9" className="blue" /><text x="265" y="111" className="small">r42</text></Dot>
        <Dot cue={c.commit}><circle cx="720" cy="135" r="9" className="rust" /></Dot>
        <Dot cue={c.replay}><circle cx="900" cy="135" r="9" className="rust" /><text x="760" y="15" className="small">replay</text></Dot>
        <Dot cue={c.reply}><circle cx="430" cy="135" r="9" className="blue" /><text x="320" y="111" className="small">OK · r42</text></Dot>
      </svg>
      <div className="phases">{phases.map((p, i) => <span key={p} style={{ opacity: c.phases[i] }}>{p}</span>)}</div>
      {beats.map((b) => (
        <Sequence key={b.audio} from={Math.round(b.startSeconds * FPS)} durationInFrames={Math.round(b.durationSeconds * FPS)}>
          <Audio src={staticFile(b.audio)} />
          <p className="caption">{b.narration}</p>
        </Sequence>
      ))}
      <div className="footnote">Illustrative protocol: durable writes + request-ID deduplication.<br />Process crash only; not a live execution.</div>
      <div className="progress" style={{ transform: `scaleX(${frame / durationInFrames})` }} />
    </AbsoluteFill>
  );
}

registerRoot(() => (
  <Composition
    id="durability" component={Film} width={1280} height={720} fps={FPS} durationInFrames={1}
    // Length comes from the measured narration in --props, so speech edits retime the film.
    calculateMetadata={({ props }) => ({ durationInFrames: Math.round(props.durationSeconds * FPS) })}
  />
));
