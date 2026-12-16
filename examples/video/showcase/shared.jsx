import React from 'react';
import { Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { chain } from './timing.mjs';

export const FPS = 30;
export const useTime = () => useCurrentFrame() / FPS;

// Shared narration and word-lit captions, with a heading for the explainers.
export function Shell({ film, kicker, title, children }) {
  const t = useTime();
  return (
    <div className={`film ${film.id}`}>
      {kicker && <div className="kicker">{kicker}</div>}
      {title && <h1 className="title">{title}</h1>}
      {children}
      {film.beats.map((beat, i) => (
        <Sequence key={i} layout="none" from={Math.round(beat.start * FPS)} durationInFrames={Math.round(beat.duration * FPS)}>
          <Audio src={staticFile(`${film.id}/assets/${beat.audio}`)} />
          <p className="caption">
            {beat.words.map((word, k) => (
              <React.Fragment key={k}><span style={{ opacity: chain(t, 0.4, [[beat.start + beat.wordStarts[k], 0.12, 1]]) }}>{word}</span>{' '}</React.Fragment>
            ))}
          </p>
        </Sequence>
      ))}
      <div className="progress" style={{ transform: `scaleX(${t / film.duration})` }} />
    </div>
  );
}
