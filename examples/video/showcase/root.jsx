import React from 'react';
import { Composition, continueRender, delayRender, registerRoot, staticFile } from 'remotion';
import './base.css';
import './slant/film.css';
import './hashing/film.css';
import './eventloop/film.css';
import { fonts } from './fonts.mjs';
import { FPS } from './shared.jsx';
import { Slant } from './slant/Film.jsx';
import { Hashing } from './hashing/Film.jsx';
import { EventLoop } from './eventloop/Film.jsx';

// Hold every frame until the bundled fonts are in, or the first frames render in a fallback face.
const ready = delayRender('Loading fonts');
Promise.all(fonts.map(({ family, weight, file }) => {
  const face = new FontFace(family, `url(${staticFile(`fonts/${file}`)})`, { weight: String(weight) });
  document.fonts.add(face);
  return face.load();
})).then(() => continueRender(ready));

const films = {
  slant: (props) => <Slant film={props.slant} />,
  hashing: (props) => <Hashing film={props.hashing} />,
  eventloop: (props) => <EventLoop film={props.eventloop} />,
};

registerRoot(() => Object.entries(films).map(([id, component]) => (
  <Composition
    key={id} id={id} component={component} width={1920} height={1080} fps={FPS} durationInFrames={1}
    // Length comes from the measured narration in --props, so speech edits retime the film.
    calculateMetadata={({ props }) => ({ durationInFrames: Math.round(props[id].duration * FPS) })}
  />
)));
