// Everything both renderers draw is computed here once, from real hashes: nothing in the film is hand-placed.
const KEYS = 200, VNODES = 16, TAU = Math.PI * 2;
export const colors = ['#5b9cf5', '#4fd1a5', '#f2c14e', '#c58af9', '#ff6b5e'];
const CX = 960, CY = 560, LANES = [232, 252, 272], ARC = 318;

// FNV-1a with a murmur finaliser, so sequential key names spread evenly.
export function hash(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}

const round = (n) => Math.round(n * 10) / 10;
const polar = (turn, r) => ({ x: round(CX + r * Math.sin(turn * TAU)), y: round(CY - r * Math.cos(turn * TAU)) });
const box = (n, s) => { const w = (1680 - (n - 1) * 40) / n; return { x: round(120 + s * (w + 40)), y: 330, w: round(w), h: 300 }; };

export function model() {
  const markers = Array.from({ length: 5 }, (_, s) => Array.from({ length: VNODES }, (_, v) =>
    ({ s, turn: hash(`cache-${s}#${v}`) / 2 ** 32 }))).flat().sort((a, b) => a.turn - b.turn);
  // A key belongs to the next marker clockwise among the first n servers.
  const owner = (turn, n) => { const live = markers.filter((m) => m.s < n); return (live.find((m) => m.turn >= turn) ?? live[0]); };

  const keys = Array.from({ length: KEYS }, (_, i) => {
    const h = hash(`user:${i}`);
    return { i, turn: h / 2 ** 32, mod4: h % 4, mod5: h % 5 };
  });
  for (const k of keys) { k.ring4 = owner(k.turn, 4).s; k.ring5 = owner(k.turn, 5).s; }

  // Slot each key into its bucket's grid; `boxes` is how many buckets are drawn, `field` who owns the key.
  const place = (boxes, field, into) => {
    const filled = Array(boxes).fill(0);
    for (const k of keys) {
      const b = box(boxes, k[field]), slot = filled[k[field]]++;
      k[into] = { x: round(b.x + (b.w - 8 * 30) / 2 + (slot % 9) * 30), y: b.y + 40 + Math.floor(slot / 9) * 30 };
    }
  };
  place(4, 'mod4', 'p4'); place(5, 'mod4', 'p4w'); place(5, 'mod5', 'p5');
  // Neighbours on the ring take different lanes so dots do not stack.
  [...keys].sort((a, b) => a.turn - b.turn).forEach((k, rank) => { k.rank = rank; k.ring = polar(k.turn, LANES[rank % 3]); });

  // The worked example is the key with the longest walk to its server, so the arc is visible.
  const walk = (k) => (owner(k.turn, 4).turn - k.turn + 1) % 1;
  const demo = keys.reduce((best, k) => (walk(k) > walk(best) ? k : best));
  const from = polar(demo.turn, ARC), to = polar(owner(demo.turn, 4).turn, ARC);
  const arc = { d: `M${from.x} ${from.y}A${ARC} ${ARC} 0 0 1 ${to.x} ${to.y}`, length: round(walk(demo) * TAU * ARC) };

  const mid = polar(demo.turn + walk(demo) / 2, ARC + 28);
  const label = { ...mid, anchor: mid.x < CX ? 'end' : 'start', text: `user:${demo.i} → cache-${demo.ring4}` };

  const moved = (a, b) => keys.filter((k) => k[a] !== k[b]).length;
  return {
    beats: 7, colors, keys, demo: demo.i, arc, label, vnodes: VNODES, center: { x: CX, y: CY },
    boxes4: [0, 1, 2, 3, 4].map((s) => box(4, Math.min(s, 3))), boxes5: [0, 1, 2, 3, 4].map((s) => box(5, s)),
    markers: markers.map((m) => ({ s: m.s, a: polar(m.turn, 286), b: polar(m.turn, 304) })),
    movedMod: moved('mod4', 'mod5'), movedRing: moved('ring4', 'ring5'), total: KEYS,
    pctMod: Math.round(moved('mod4', 'mod5') / KEYS * 100), pctRing: Math.round(moved('ring4', 'ring5') / KEYS * 100),
  };
}
