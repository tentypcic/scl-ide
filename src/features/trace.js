export function renderTrace(history, cursors) {
  const $ = (q) => document.querySelector(q);
  const c = $('#traceCanvas'),
    key = $('#traceSelect').value;
  const data = history.filter((p) => Object.hasOwn(p.values, key));
  const empty = $('#traceEmpty');
  const hasSamples = data.length > 1;
  empty.classList.toggle('hidden', hasSamples);
  c.classList.toggle('hidden', !hasSamples);
  if (!hasSamples) {
    empty.textContent = key
      ? 'Wykonaj co najmniej dwa cykle PLC, aby zobaczyć przebieg.'
      : 'Dodaj zmienną do obserwowanych, aby rozpocząć pomiar.';
    $('#cursorDelta').textContent = '';
    return [];
  }
  const palette = getComputedStyle(c);
  const ctx = c.getContext('2d'),
    rect = c.getBoundingClientRect(),
    dpr = window.devicePixelRatio || 1;
  c.width = Math.max(1, rect.width * dpr);
  c.height = 165 * dpr;
  ctx.scale(dpr, dpr);
  const width = rect.width,
    height = 165;
  ctx.clearRect(0, 0, width, height);
  ctx.font = '8px Consolas,monospace';
  ctx.fillStyle = palette.color;
  const vals = data.map((p) => p.values[key]);
  let lo = Math.min(0, ...vals),
    hi = Math.max(1, ...vals);
  if (lo === hi) hi = lo + 1;
  let left = 40,
    right = width - 14,
    top = 10,
    bottom = 135;
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    let y = top + ((bottom - top) * i) / 3;
    ctx.strokeStyle = palette.getPropertyValue('--trace-grid').trim();
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    let label = hi - ((hi - lo) * i) / 3;
    ctx.fillText(label.toFixed(hi - lo > 10 ? 0 : 1), 2, y + 3);
  }
  const x = (i) => left + ((right - left) * i) / (data.length - 1),
    y = (v) => bottom - ((v - lo) / (hi - lo)) * (bottom - top);
  ctx.beginPath();
  ctx.moveTo(x(0), bottom);
  ctx.lineTo(x(0), y(vals[0]));
  for (let i = 1; i < data.length; i++) {
    ctx.lineTo(x(i), y(vals[i - 1]));
    ctx.lineTo(x(i), y(vals[i]));
  }
  ctx.lineTo(right, bottom);
  ctx.closePath();
  ctx.fillStyle = '#2ba48512';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x(0), y(vals[0]));
  for (let i = 1; i < data.length; i++) {
    ctx.lineTo(x(i), y(vals[i - 1]));
    ctx.lineTo(x(i), y(vals[i]));
  }
  ctx.strokeStyle = '#34977c';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = palette.color;
  ctx.fillText((data[0].time / 1000).toFixed(2) + ' s', left, 156);
  ctx.textAlign = 'right';
  ctx.fillText((data.at(-1).time / 1000).toFixed(2) + ' s', right, 156);
  ctx.textAlign = 'left';
  cursors = cursors.filter((p) => data.includes(p));
  for (const [n, p] of cursors.entries()) {
    const px = x(data.indexOf(p));
    ctx.strokeStyle = n ? '#e7af45' : '#49beb2';
    ctx.beginPath();
    ctx.moveTo(px, top);
    ctx.lineTo(px, bottom);
    ctx.stroke();
    ctx.fillText(n ? 'B' : 'A', px + 2, top + 7);
  }
  $('#cursorDelta').textContent =
    cursors.length === 2
      ? 'Δt ' +
        (cursors[1].time - cursors[0].time) +
        ' ms · Δy ' +
        Number((cursors[1].values[key] - cursors[0].values[key]).toFixed(5))
      : cursors.length
        ? 'A · ' + cursors[0].time + ' ms'
        : 'Kliknij wykres · A / B';
  return cursors;
}
