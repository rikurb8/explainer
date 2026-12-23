// Video storyboards: parsing, the pace report and the page of visuals. No files and no processes, so the Pi Roam
// plugin (src/) and the CLI (video.mjs) share it.
import { Book, encode, frontMatter, sections } from "./render.mjs";

export function parseVideo(source) {
	const { meta, body } = frontMatter(source.replace(/\r\n/g, "\n"));
	const provider = meta["tts-provider"] ?? "mistral";
	if (!["say", "mistral"].includes(provider)) throw new Error(`tts-provider: unknown provider "${provider}"`);
	const tts = {
		provider,
		model: meta["tts-model"] ?? "voxtral-mini-tts-3-0",
		voice: meta["tts-voice"] ?? (provider === "mistral" ? "gb_jane_neutral" : "Samantha"),
		rate: Number(meta["tts-rate"] ?? 155),
		// say has tts-rate; every provider gets tts-speed, a pitch-preserving stretch applied to the audio.
		speed: Number(meta["tts-speed"] ?? 1),
	};
	if (!Number.isFinite(tts.speed) || tts.speed < 0.5 || tts.speed > 2) throw new Error("tts-speed must be 0.5–2");
	const scenes = sections(body).map((scene) => {
		const narration = [...scene.text.matchAll(/^:::narration([^\n]*)\n([\s\S]*?)^:::\s*$/gm)];
		if (narration.length !== 1) throw new Error(`${scene.title}: expected one :::narration block`);
		const beats = narration[0][2].trim().split(/\n\s*\n/).map((s) => s.replace(/\s+/g, " ").trim());
		if (beats.some((s) => !s || s.length > 240)) throw new Error(`${scene.title}: narration paragraphs must be 1–240 characters`);
		// :::narration hold=N makes the scene end on a held frame, the way an editor lets a punchline land.
		const header = narration[0][1].trim();
		const hold = header ? Number(/^hold=(\d*\.?\d+)$/.exec(header)?.[1]) : undefined;
		if (header && (!Number.isFinite(hold) || hold > 3)) throw new Error(`${scene.title}: narration takes hold=0–3, got "${header}"`);
		// :::flash turns a scene into a word card: big words instead of a slide, for a 1–2 second cut.
		const visual = scene.text.replace(narration[0][0], "").replace(/^:::flash\s*\n([\s\S]*?)^:::\s*$/gm, (_, lines) => {
			const words = lines.split("\n").map((line) => line.trim()).filter(Boolean);
			if (!words.length) throw new Error(`${scene.title}: :::flash needs at least one line`);
			return `<div class="flash">${words.map((word) => `<b>${encode(word)}</b>`).join("")}</div>`;
		}).trim();
		if (!visual) throw new Error(`${scene.title}: missing visual content`);
		const html = new Book().blocks(visual);
		const flash = /class="flash"/.test(html);
		// Motion carries rhythm: cards cut hard, code sits dead still so it can be read, everything else snaps in.
		const kind = flash ? "cut" : /<pre/.test(html) ? "still" : "snap";
		return { title: scene.title, beats, flash, html, hold, kind };
	});
	if (!scenes.length) throw new Error("video needs at least one # scene");
	// The pause after each beat is the only dead air in the video, so a fast script sets it low.
	const pause = Number(meta.pause ?? 0.35);
	if (!Number.isFinite(pause) || pause < 0 || pause > 3) throw new Error("pause must be 0–3 seconds");
	// A fast video scales its visuals up to fill the frame instead of leaving a dead middle.
	const scale = Number(meta.visual ?? 1);
	if (!Number.isFinite(scale) || scale < 0.5 || scale > 2) throw new Error("visual scale must be 0.5–2");
	return { title: meta.title ?? "Explainer", scenes, tts, pause, scale };
}

// Voxtral is the default voice. A Mac without MISTRAL_API_KEY still renders, spoken by the local say voice, which
// is why every consumer resolves the declared voice before synthesizing.
export function resolveTts(tts, env = process.env, platform = process.platform) {
	if (tts.provider === "say") {
		if (platform !== "darwin") throw new Error("The say tts-provider needs macOS; set MISTRAL_API_KEY, or use tts-provider: mistral.");
		return tts;
	}
	if (env.MISTRAL_API_KEY) return tts;
	if (platform === "darwin") return { ...tts, provider: "say", voice: "Samantha" };
	throw new Error("Set MISTRAL_API_KEY: voxtral is the default voice, and the say fallback needs macOS.");
}

/** The storyboard page over the book's `css`; `?scene=&beat=` shows one beat. */
export function storyboardPage(video, css) {
	// Visuals are zoomed to fill the frame, so a wide figure has to be laid out at the pre-zoom width to fit.
	const fit = (px) => `${Math.round(px / video.scale)}px`;
	return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${encode(video.title)}</title>
<style>${css}
html,body{width:1280px;margin:0;background:var(--paper)}
.scene{position:relative;width:1280px;height:720px;padding:46px 76px 38px;overflow:hidden;border-bottom:1px solid var(--rule);display:flex;flex-direction:column}
.stage{flex:1;min-height:0;display:flex;align-items:center}
.visual{width:100%;display:flow-root}
.kicker{font-size:13px}.scene h1{font-size:52px;line-height:1.05;margin:18px 0 22px;letter-spacing:-.025em}
.visual{font-size:27px;line-height:1.4;zoom:${video.scale}}.visual p{margin-bottom:18px}.visual pre{font-size:23px;line-height:1.5;margin:20px 0}
.visual .fig{margin:12px 0}.visual .fig.wide{margin-left:0;margin-right:0}.visual svg{width:${fit(1120)};max-width:${fit(1120)}!important;max-height:${fit(360)}}
.visual figcaption{font-size:16px}.replay{display:none!important}.visual ul{margin:12px 0}.visual li{margin:8px 0}
.flash-scene{padding-bottom:96px}
.flash-scene .kicker{position:absolute;top:46px;left:76px}.flash-scene h1{display:none}.flash-scene .flash{height:auto}
/* Reserve the tallest beat so the visual stays still as captions change. */
.captions{display:grid;flex:none;margin-top:16px}
.caption{grid-area:1/1;min-width:0;align-self:end;min-height:74px;padding-top:18px;border-top:1px solid var(--rule);font:28px/1.25 'Avenir Next',sans-serif;color:var(--ink);overflow-wrap:anywhere}
::highlight(spoken){background-color:#ffc24780}
.progress{position:absolute;bottom:0;left:0;height:5px;background:var(--accent)}
.flash{display:flex;flex-direction:column;justify-content:center;font:700 96px/0.98 'Avenir Next',sans-serif;letter-spacing:-.045em}
.flash b:nth-child(2){color:var(--accent)}.flash b:nth-child(3){color:var(--blue)}
</style>
${video.scenes.map((scene, i) => `<section class="scene${scene.flash ? " flash-scene" : ""}"><div class="kicker">${encode(video.title)} · ${String(i + 1).padStart(2, "0")} / ${video.scenes.length}</div><h1>${encode(scene.title)}</h1><div class="stage"><div class="visual">${scene.html}</div></div>${scene.flash ? "" : `<div class="captions">${scene.beats.map((line, j) => `<div class="caption"${j ? ' style="visibility:hidden"' : ""}>${encode(line)}</div>`).join("")}</div>`}<div class="progress" style="width:${(i + 1) / video.scenes.length * 100}%"></div></section>`).join("\n")}
<script>
const beatCounts = ${JSON.stringify(video.scenes.map(s => s.beats.length))};
const params = new URLSearchParams(location.search);
const scenes = [...document.querySelectorAll('.scene')];
let caption;
function showBeat(index, beat) {
 if (!Number.isInteger(index) || !Number.isInteger(beat) || !scenes[index] || beat < 0 || beat >= beatCounts[index]) return;
 const scene = scenes[index];
 scenes.forEach(s => { s.style.display = s === scene ? '' : 'none'; });
 const captions = scene.querySelectorAll('.caption');
 caption = captions[beat];
 captions.forEach(line => { line.style.visibility = line === caption ? 'visible' : 'hidden'; });
 const visual = scene.querySelector('.visual');
 visual.style.scale = '';
 const height = visual.getBoundingClientRect().height;
 const available = visual.parentElement.clientHeight;
 if (height > available) visual.style.scale = available / height;
 // shortcut: reveal groups evenly across narration beats; add explicit cue markers when precise choreography is needed.
 scene.querySelectorAll('.anim').forEach(figure => {
  const steps = [...figure.querySelectorAll('.step')];
  const order = s => Number(s.style.getPropertyValue('--i'));
  const max = Math.max(...steps.map(order), 0);
  let cutoff = Math.ceil(max * (beat + 1) / beatCounts[index]);
  // Keep a flow arrow's newly revealed destination visible with the arrow.
  if (steps.some(s => order(s) === cutoff && s.classList.contains('edge')) && steps.some(s => order(s) === cutoff + 1 && !s.classList.contains('edge'))) cutoff++;
  steps.forEach(s => { s.style.opacity = order(s) > cutoff ? '0' : ''; });
 });
}
if (params.has('scene')) showBeat(Number(params.get('scene')), Number(params.get('beat') || 0));
function wordRanges() {
 if (!caption) return [];
 const node = caption.firstChild;
 return [...node.data.matchAll(/\\S+/g)].map(match => {
  const range = new Range();
  range.setStart(node, match.index);
  range.setEnd(node, match.index + match[0].length);
  return range;
 });
}
if (params.has('capture')) {
 const boxes = wordRanges().map(range => [...range.getClientRects()].map(r => [r.x,r.y,r.width,r.height].map(Math.round)).filter(([, , w, h]) => w > 0 && h > 0));
 document.documentElement.dataset.boxes = JSON.stringify(boxes);
}
if (params.has('rehearsal')) {
 showBeat(0, 0);
 window.addEventListener('message', event => {
  if (event.source !== parent) return;
  if (event.data?.type === 'rehearsal:beat') showBeat(event.data.sceneIndex, event.data.beatIndex);
  if (event.data?.type === 'rehearsal:word' && CSS.highlights) {
   const range = wordRanges()[event.data.word];
   if (range) CSS.highlights.set('spoken', new Highlight(range));
   else CSS.highlights.delete('spoken');
  }
 });
}
</script></html>`;
}

// Pace report before spending minutes on speech and encoding: `node video.mjs script.md --check`.
// Speech rate is estimated per provider (measured: say 155 wpm ≈ 2.75 words/s, Voxtral ≈ 1.96), times tts-speed.
export const speechRate = (tts) => ((tts.provider === "say" ? tts.rate : 118) / 60) * tts.speed;
/** `tts`: the voice to estimate for, by default the one this machine will speak with. */
export function paceReport(video, tts = resolveTts(video.tts)) {
	const wordsPerSecond = speechRate(tts);
	const shots = video.scenes.map((scene) => {
		const words = scene.beats.reduce((sum, beat) => sum + beat.split(/\s+/).length, 0);
		// Only a scene's last beat can carry its hold; the others get the default pause.
		const holds = scene.beats.reduce((sum, _, i) => sum + (i === scene.beats.length - 1 ? scene.hold ?? video.pause : video.pause), 0);
		return { scene, words, seconds: words / wordsPerSecond + holds };
	});
	const words = shots.reduce((sum, shot) => sum + shot.words, 0);
	const total = shots.reduce((sum, shot) => sum + shot.seconds, 0);
	const lengths = shots.map((shot) => shot.seconds);
	const mean = total / shots.length;
	const sd = Math.sqrt(lengths.reduce((sum, length) => sum + (length - mean) ** 2, 0) / shots.length);
	const cards = video.scenes.filter((scene) => scene.flash).length;
	const bars = "▁▂▃▄▅▆▇█";
	const spark = lengths.map((length) => bars[Math.min(7, Math.round((length / Math.max(...lengths)) * 7))]).join("");
	const lines = [
		`${shots.length} shots, ${shots.reduce((sum, shot) => sum + shot.scene.beats.length, 0)} beats, ${words} words, about ${total.toFixed(0)}s (${(total / 60).toFixed(1)} min)`,
		`${(shots.length / (total / 60)).toFixed(1)} shots/min, ${(words / total).toFixed(2)} words/s, ${cards} word cards`,
		`rhythm ${spark}  mean ${mean.toFixed(1)}s  sd ${sd.toFixed(2)}s  cv ${(sd / mean).toFixed(2)}  longest/shortest ${(Math.max(...lengths) / Math.min(...lengths)).toFixed(1)}`,
	];
	const long = video.scenes.flatMap((scene) => scene.beats).filter((beat) => beat.split(/\s+/).length > 12).length;
	const held = video.scenes.filter((scene) => scene.beats.length > 1).length;
	if (long) lines.push(`${long} beats are over 12 words: split them for a faster cut rate`);
	// Only a scene boundary changes the visual, so beats sharing a scene are one shot however many they are.
	if (held) lines.push(`${held} scenes hold several beats on one visual: give each line its own scene`);
	if (shots.length / (total / 60) < 12) lines.push("under 12 shots/min: too slow to read as fast paced");
	// Monotony is measurable: four similar shots in a row, or nothing long enough to give the eye a rest.
	const monotonous = lengths.some((length, i) => i >= 3 && lengths.slice(i - 3, i + 1).every((other) => Math.abs(other - length) <= 0.2));
	if (monotonous) lines.push("four shots in a row within 0.2s of each other: vary the hold, not just the words");
	if (Math.max(...lengths) < mean * 2) lines.push("no shot reaches twice the mean: add one held shot for the punchline");
	if (sd / mean < 0.25) lines.push(`cv ${(sd / mean).toFixed(2)} is even; real editing runs 0.4–0.6`);
	// --check predicts the render, so it estimates the voice the run will really use.
	if (tts.provider !== video.tts.provider) lines.push("no MISTRAL_API_KEY: estimating the local say voice that will render");
	return lines.join("\n");
}
