// 見本画像：ウィジェットの木（harness の run() の結果）を HTML にして、Playwright で PNG に書き出す。
// SwiftUI の並べ方をおおまかにまねる（書体は代わりのもの。実機とは細部が違う。見た目の確認用で、npm test には入れない）
//   const { sheet } = require('./render');
//   await sheet({ title, items: [{ label, w: run().w, box: [幅, 高さ], lock }] }, 'out.png');
// 日本語の書体は環境変数 FONT_JP（TTF のパス）があれば使い、無ければ入っているもの（IPA など）
const fs = require('fs');
const { timerText } = require('./harness');

const SANS = "'V2JP', 'Noto Sans JP', 'IPAPGothic', sans-serif";   // style 属性の中に入るので一重引用符
const MONO = "'JetBrains Mono', 'DejaVu Sans Mono', monospace";
let GLASSY = false;   // クリア表示のまね（色を捨て、不透明度だけで白く描く）
let DARKY = false;    // ダークのまね：明暗で変わる色（Color.dynamic）をダークの色で描く
const pick = c => c && c.dyn ? (DARKY ? c.dyn.dark : c.dyn.light) : c;
const rgba = c => { c = pick(c); if (GLASSY) return `rgba(255,255,255,${c.alpha})`; const h = c.hex.replace('#', ''); return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${c.alpha})`; };
// 画像を tintColor で塗る（テンプレート画像）：色は塗りの色、濃さは描いた点の不透明度
const tinted = (c, tint) => { const t = pick(tint); return GLASSY ? rgba(c) : rgba({ hex: t.hex, alpha: c.alpha * t.alpha }); };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function font(f) {
  const n = f.name, mono = n.includes('Monospaced');
  const wt = /semibold/i.test(n) ? 600 : /bold/i.test(n) ? 700 : /medium/i.test(n) ? 500 : 400;
  return `font-family:${mono ? MONO : SANS};font-weight:${wt};font-size:${f.size}px;line-height:${mono ? 1.2 : 1.28};`;
}

// SwiftUI で「その向きに伸びる」もの：伸びるスペーサー・タイマー表示・伸びる子を持つスタック（大きさの指定がない向き）
function grows(n, axis, parentDir) {
  if (n.kind === 'spacer') return n.length === undefined && parentDir === axis;
  if (n.kind === 'date') return axis === 'h' && n.style === 'timer';
  if (n.kind !== 'stack' && n.kind !== 'widget') return false;
  if (n.size && (axis === 'h' ? n.size.width : n.size.height) > 0) return false;
  return n.children.some(c => grows(c, axis, n.dir));
}

function svg(img, w, h, tint) {
  const z = img.size, parts = img.draw.map(o => {
    const r = o.r, c = o.c ? (tint ? tinted(o.c, tint) : rgba(o.c)) : 'black';
    if (o.t === 'fr') return `<rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" fill="${c}"/>`;
    const e = `cx="${r.x + r.width / 2}" cy="${r.y + r.height / 2}" rx="${r.width / 2}" ry="${r.height / 2}"`;
    if (o.t === 'fe') return `<ellipse ${e} fill="${c}"/>`;
    if (o.t === 'se') return `<ellipse ${e} fill="none" stroke="${c}" stroke-width="${o.lw}"/>`;
    return '';
  });
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${z.width} ${z.height}" preserveAspectRatio="xMidYMid meet" style="display:block">${parts.join('')}</svg>`;
}

function node(n, parentDir, ctx) {
  if (n.kind === 'spacer') {
    if (n.length === undefined) return '<div style="flex:1 1 0;min-width:0;min-height:0"></div>';
    return `<div style="flex:0 0 auto;${parentDir === 'h' ? 'width' : 'height'}:${n.length}px"></div>`;
  }
  const st = [], gh = grows(n, 'h', parentDir), gv = grows(n, 'v', parentDir);
  const fixedW = n.kind === 'image' || (n.size && n.size.width > 0);
  // タイマー表示は横に伸びるが、中身より縮まない（SwiftUI と同じ）
  if (parentDir === 'h') st.push(n.kind === 'date' && gh ? 'flex:1 0 auto' : gh ? 'flex:1 1 0;min-width:0' : fixedW ? 'flex:0 0 auto' : 'flex:0 1 auto;min-width:0');
  else st.push(gv ? 'flex:1 1 0;min-height:0' : 'flex:0 0 auto');
  if ((parentDir === 'h' && gv) || (parentDir === 'v' && gh)) st.push('align-self:stretch');
  if (n.kind === 'text' || n.kind === 'date') {
    const txt = n.kind === 'date' ? (n.style === 'timer' ? timerText(n) : String(n.date)) : n.text;
    st.push(font(n.font));
    st.push('color:' + (ctx.lock ? `rgba(255,255,255,${n.textOpacity === undefined ? 1 : n.textOpacity})` : n.textColor ? rgba(n.textColor) : '#000'));
    if (!ctx.lock && n.textOpacity !== undefined) st.push('opacity:' + n.textOpacity);
    if (n.lineLimit > 1) st.push(`display:-webkit-box;-webkit-line-clamp:${n.lineLimit};-webkit-box-orient:vertical;white-space:normal;overflow:hidden;word-break:break-all`);
    else st.push('white-space:nowrap;overflow:hidden;text-overflow:ellipsis');
    if (n.kind === 'date') st.push('text-align:' + (n.align || 'left'));
    const msf = n.minimumScaleFactor ? ` data-msf="${n.minimumScaleFactor}" data-fs="${n.font.size}"` : '';
    return `<div style="${st.join(';')}"${msf}>${esc(txt)}</div>`;
  }
  if (n.kind === 'image') {
    const w = n.imageSize.width, h = n.imageSize.height;
    st.push(`width:${w}px;height:${h}px`);
    if (n.imageOpacity !== undefined) st.push('opacity:' + n.imageOpacity);
    const tint = n.tintColor ? rgba(n.tintColor) : ctx.lock ? 'white' : '#111';
    let inner;
    if (n.symbol) inner = `<svg width="${w}" height="${h}" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="${tint}" stroke-width="1.6"/><text x="12" y="16" font-size="9" text-anchor="middle" fill="${tint}" font-family="sans-serif">${esc(n.symbol.slice(0, 2))}</text></svg>`;
    else if (n.src.draw && n.src.draw.length) inner = svg(n.src, w, h, n.tintColor);
    else inner = `<div style="width:${w}px;height:${h}px;background:#ccc;border-radius:4px"></div>`;
    return `<div style="${st.join(';')}">${inner}</div>`;
  }
  // スタック・ウィジェット
  const h = n.dir === 'h';
  st.push('display:flex;flex-direction:' + (h ? 'row' : 'column'));
  if (n.spacing) st.push(`gap:${n.spacing}px`);
  if (n.padding) st.push(`padding:${n.padding[0]}px ${n.padding[3]}px ${n.padding[2]}px ${n.padding[1]}px`);
  if (n.size && n.size.width > 0) st.push(`width:${n.size.width}px`);
  if (n.size && n.size.height > 0) st.push(`height:${n.size.height}px`);
  if (h) st.push('align-items:' + ({ top: 'flex-start', bottom: 'flex-end', center: 'center' }[n.al] || 'flex-start'), 'justify-content:center');
  else st.push('align-items:flex-start;justify-content:center');
  if (n.backgroundColor && !ctx.lock) st.push('background:' + rgba(n.backgroundColor));
  // スタックの背景画像（取り消し線など）：枠いっぱいに引き伸ばす
  if (n.backgroundImage && n.backgroundImage.draw && n.kind === 'stack') st.push(`background-image:url('data:image/svg+xml;utf8,${encodeURIComponent(svg(n.backgroundImage, n.backgroundImage.size.width, n.backgroundImage.size.height).replace('preserveAspectRatio="xMidYMid meet"', 'preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"'))}');background-size:100% 100%`);
  if (n.cornerRadius) st.push(`border-radius:${n.cornerRadius}px;overflow:hidden`);
  st.push('box-sizing:border-box');
  return `<div style="${st.join(';')}">${n.children.map(c => node(c, n.dir, ctx)).join('')}</div>`;
}

// ウィジェット 1 つ（枠・角丸・背景つき）
function widget(item) {
  GLASSY = !!item.glass;
  DARKY = !!item.dark;
  const [W, H] = item.box, w = item.w, lock = !!item.lock;
  const pad = w.padding || (lock ? [0, 0, 0, 0] : [16, 16, 16, 16]);
  const bg = lock ? 'rgba(255,255,255,0.14)' : item.glass ? 'rgba(255,255,255,0.10)' : w.backgroundColor ? rgba(w.backgroundColor) : '#fff';
  const radius = lock ? (item.round ? W / 2 : 14) : item.radius || 22;
  const inner = { kind: 'widget', dir: 'v', children: w.children, spacing: w.spacing };
  const body = node(Object.assign({}, inner, { size: null }), 'v', { lock }).replace(/^<div style="/, '<div style="width:100%;height:100%;');
  const out = `<div class="cell"><div style="width:${W}px;height:${H}px;border-radius:${radius}px;background:${bg};overflow:hidden;box-sizing:border-box;display:flex;flex-direction:column;padding:${pad[0]}px ${pad[3]}px ${pad[2]}px ${pad[1]}px;${lock || item.glass ? '' : 'box-shadow:0 0 0 0.5px rgba(0,0,0,0.04)'}${item.glass ? ';backdrop-filter:blur(20px)' : ''}">${body}</div><div class="lab">${esc(item.label || '')}</div></div>`;
  GLASSY = false;
  DARKY = false;
  return out;
}

function page(spec) {
  const ff = process.env.FONT_JP && fs.existsSync(process.env.FONT_JP) ? `@font-face{font-family:"V2JP";src:url("file://${process.env.FONT_JP}");font-weight:100 900}` : '';
  const back = g => g.lock ? ' style="background:#1b1b1d;padding:22px;border-radius:24px"' : g.wall ? ` style="background:${g.wall};padding:22px;border-radius:24px"` : '';
  const groups = (spec.groups || [{ items: spec.items }]).map(g => `${g.title ? `<div class="gt">${esc(g.title)}</div>` : ''}<div class="row"${back(g)}>${g.items.map(widget).join('')}</div>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>${ff}
  body{margin:0;background:${spec.bg || '#ededed'};font-family:${SANS};-webkit-font-smoothing:antialiased}
  .wrap{padding:28px 32px 34px;display:inline-block}
  .t{font:600 13px ${MONO};letter-spacing:.18em;color:#666;margin-bottom:18px}
  .gt{font:500 11px ${MONO};letter-spacing:.16em;color:#777;margin:18px 0 10px}
  .row{display:flex;flex-wrap:wrap;gap:22px;align-items:flex-start}
  .cell{display:flex;flex-direction:column;gap:8px}
  .lab{font:500 10.5px ${MONO};letter-spacing:.12em;color:#888}
  </style></head><body><div class="wrap"><div class="t">${esc(spec.title || '')}</div>${groups}</div>
  <script>
  // minimumScaleFactor：はみ出す文字を縮める
  document.querySelectorAll('[data-msf]').forEach(el => { const fs = +el.dataset.fs, min = fs * +el.dataset.msf;
    for (let s = fs; s >= min && el.scrollWidth > el.clientWidth + 0.5; s -= fs * 0.02) el.style.fontSize = s + 'px'; });
  document.title = 'ok';
  </script></body></html>`;
}

async function sheet(spec, out, html) {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  const p = await b.newPage({ deviceScaleFactor: spec.scale || 2, viewport: { width: spec.width || 1200, height: 800 } });
  const doc = page(spec);
  if (html) fs.writeFileSync(html, doc);
  await p.setContent(doc, { waitUntil: 'load' });
  await p.waitForFunction(() => document.title === 'ok');
  await p.evaluate(() => document.fonts.ready);
  await (await p.$('.wrap')).screenshot({ path: out });
  await b.close();
}

module.exports = { sheet, page, node };
