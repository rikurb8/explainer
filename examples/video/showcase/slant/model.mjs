// A fictional tape. Each close is the next candle's open; volume is relative to normal.
const closes = [47.9,48.2,48.5,48.4,48.1,47.7,47.9,47.6,47.75,48.2,48.6,48.3,48.45,48.9,49.2,49.6,49.3,49.55,49.1,48.85,48.6,48.95,49.1,48.9,49.2,49.65,49.4,49.7,49.55,49.85,51];
const volume = [1,.8,1.3,1,.6,1.1,.9,.7,.5,1.2,1.4,.8,.6,1,1.2,1.6,.9,.7,.8,1.3,1.1,.7,.5,.9,1.3,1.4,.8,1,.9,1.2,3];

// Both renderers reveal the same artwork, including the wicks and volume histogram.
function chart() {
  const y = (price) => 60 + (51 - price) * 90;
  const grid = [51, 50, 49, 48].map(price => `
    <path d="M0 ${y(price)}h910" stroke="${price === 50 ? '#b7aaff' : '#30323c'}" stroke-dasharray="${price === 50 ? '10 8' : 'none'}"/>
    <text x="930" y="${y(price) + 10}" fill="${price === 50 ? '#c4baff' : '#acafbf'}">$${price}</text>`);
  const bars = closes.map((price, i) => {
    const open = closes[i - 1] ?? 47.6, x = i * 29 + 15, top = y(Math.max(open, price)), height = Math.abs(price - open) * 90;
    const color = price >= open ? '#d2ff43' : '#ac9bff', vol = volume[i] * 30;
    return `<g fill="${color}">
      <path d="M${x} ${top - 8 - i % 4 * 3}V${top + height + 10 + i % 3 * 4}" stroke="${color}" stroke-width="3"/>
      <rect x="${x - 9}" y="${top}" width="18" height="${height}" rx="2"/>
      <rect x="${x - 9}" y="${490 - vol}" width="18" height="${vol}" opacity="${i === closes.length - 1 ? 1 : .46}"/></g>`;
  });
  return `<svg viewBox="0 0 1010 500" class="mono">${grid.join('')}${bars.join('')}</svg>`;
}

// A twisted sheet of contour lines, wider than the camera's pan.
function ribbon() {
  const paths = Array.from({ length: 54 }, (_, i) => `<path d="M0 ${780 + i * 12} C${930 - i * 6} ${1600 - i * 15} ${1360 - i * 12} ${900 + i * 9} ${1430 + i * 7} ${440 + i * 5} S${1890 + i * 6} ${-280 + i * 24} 2400 ${660 - i * 15}"/>`);
  return `<svg viewBox="0 0 2400 1300" overflow="visible"><linearGradient id="silk" x2="1" y2=".35"><stop stop-color="#5042f5"/><stop offset=".46" stop-color="#825cff"/><stop offset=".72" stop-color="#dddaff"/><stop offset="1" stop-color="#6345ff"/></linearGradient><g fill="none" stroke="url(#silk)" stroke-width="2.4">${paths.join('')}</g></svg>`;
}

export function model() {
  const entry = closes.at(-1), relative = volume.at(-1), risk = 50, stop = 49;
  const shares = Math.floor(risk / (entry - stop));
  return {
    beats: 7, entry, relative, risk, stop, shares, chart: chart(), ribbon: ribbon(),
    prompt: ['Find', 'stocks', 'crossing', '$50', 'on', 'at least', '2× volume'],
  };
}
