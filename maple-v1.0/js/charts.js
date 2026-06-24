const Charts = (function () {
  function donut(data, size = 170) {
    const total = data.reduce((s, d) => s + (d.value || 0), 0) || 1;
    const cx = size / 2, cy = size / 2, r = size / 2 - 16, w = 22, c = 2 * Math.PI * r;
    let acc = 0;
    const segs = data.map(d => {
      const frac = (d.value || 0) / total;
      const s = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${d.color}" stroke-width="${w}"
        stroke-dasharray="${frac * c} ${c - frac * c}" stroke-dashoffset="${-acc * c}"
        transform="rotate(-90 ${cx} ${cy})" stroke-linecap="butt"/>`;
      acc += frac; return s;
    }).join('');
    return `<div class="donut"><svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#EFF1F4" stroke-width="${w}"/>
      ${segs}
      <text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="26" font-weight="700" fill="#222">${total}</text>
      <text x="${cx}" y="${cy + 18}" text-anchor="middle" font-size="11" fill="#999">总数</text>
    </svg></div>`;
  }
  function bars(data, opts = {}) {
    const max = opts.max || Math.max(1, ...data.map(d => d.value));
    const rows = data.map(d => {
      const pct = Math.max(0, d.value / max) * 100;
      return `<div class="bar-row">
        <span class="bar-label">${esc(d.label)}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        <span class="bar-val">${d.value}${opts.suffix || ''}${d.n != null ? ` · n=${d.n}` : ''}</span>
      </div>`;
    }).join('');
    return `<div class="bars">${rows}</div>`;
  }
  return { donut, bars };
})();