// Renders each film in both tools, stacks them side by side into media/, and records how long each render took.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { films } from './build.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const bin = (name) => path.join(HERE, 'node_modules/.bin', name);
const run = (command, args) => execFileSync(command, args, { cwd: HERE, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1' } });
const timed = (command, args) => { const start = Date.now(); run(command, args); return (Date.now() - start) / 1000; };
const WORKERS = '2';

for (const dir of ['videos', 'media']) mkdirSync(path.join(HERE, dir), { recursive: true });
const results = {};
for (const film of films) {
  const out = (tool) => `videos/${film}-${tool}.mp4`;
  const seconds = {
    hyperframes: timed(bin('hyperframes'), ['render', `build/${film}`, '--output', out('hyperframes'), '--workers', WORKERS, '--quiet']),
    remotion: timed(bin('remotion'), ['render', 'root.jsx', film, out('remotion'), '--public-dir', 'build', '--props', 'build/data.json', '--concurrency', WORKERS, '--log', 'error']),
  };
  if (film === 'slant') copyFileSync(path.join(HERE, out('hyperframes')), path.join(HERE, 'media/slant-launch.mp4'));
  // HyperFrames left, Remotion right, at half size each so the pair fits one 1080p-wide frame.
  run('ffmpeg', ['-y', '-v', 'error', '-i', out('hyperframes'), '-i', out('remotion'),
    '-filter_complex', '[0:v]scale=960:540[l];[1:v]scale=960:540[r];[l][r]hstack[v]', '-map', '[v]', '-map', '0:a', '-shortest', `media/${film}.mp4`]);
  // A silent GIF plays inline where an MP4 link does not, such as a pull request description.
  run('ffmpeg', ['-y', '-v', 'error', '-i', `media/${film}.mp4`, '-vf', 'fps=10,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none', `media/${film}.gif`]);
  results[film] = Object.fromEntries(Object.entries(seconds).map(([tool, s]) => [tool, { renderSeconds: Math.round(s * 10) / 10, megabytes: Math.round(statSync(path.join(HERE, out(tool))).size / 1e5) / 10 }]));
  console.log(film, results[film]);
}
writeFileSync(path.join(HERE, 'media/results.json'), JSON.stringify(results, null, 2) + '\n');
