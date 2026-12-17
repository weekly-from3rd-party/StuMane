// 明暗の自動切り替え（2026-12-17 ユーザー依頼「ダークモードにしたら黒基調に」）の検査。
// 既定（Parameter に dark・light が無い）のホーム画面のウィジェットで、ダークにしたとき色が残らないか：
//  ・文字・背景の色は明暗で変わる色（Color.dynamic）か赤だけ
//  ・描いた画像は「白の濃淡＋明暗で変わるインクで塗る（tintColor）」か「赤だけで塗らない」。黒などの固定の色を描かない
//  ・赤い地（赤いアプリ）の上は白のまま
// light・dark では今まで通り固定の色だけ（明暗で変わる色・塗り直しを使わない）
const fs = require('fs'), path = require('path');
const { run, FILES, reset, FDate } = require('./harness');
let fail = 0; const check = (n, ok, x = '') => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'NG  ') + n + (x ? '  ' + x : '')); };

const ROOT = path.join(__dirname, '..');
const RED = '#d71921';
const isRed = c => !!c && !c.dyn && c.hex.toLowerCase() === RED;
const redGround = c => !!c && (isRed(c) || (c.dyn && c.dyn.light.hex.toLowerCase() === RED));
const hexes = img => [...new Set((img.ops || []).map(o => o.c.hex.toLowerCase()))];

// 明暗の自動の検査：問題の一覧を返す
function audit(n, at = 'W', onRed = false) {
  const bad = [], put = m => bad.push(at + ' ' + m);
  if (n.kind === 'text' || n.kind === 'date') {
    const c = n.textColor;
    if (!c) put('文字の色が無い「' + (n.text || '') + '」');
    else if (!c.dyn && !isRed(c) && !(onRed && c.hex.toLowerCase() === '#ffffff')) put('固定の文字色 ' + c + '「' + (n.text || '') + '」');
  }
  if (n.kind === 'image') {
    const t = n.tintColor;
    if (n.symbol) {
      if (!(t && (t.dyn || isRed(t) || (onRed && t.hex.toLowerCase() === '#ffffff')))) put('線画の色が明暗で変わらない ' + (t || 'なし'));   // 赤いアプリの線画は赤（明暗どちらも同じ）
    } else if (n.src.ops && n.src.ops.length) {
      const hx = hexes(n.src);
      if (onRed) { if (t) put('赤い地の上の画像を塗っている'); if (hx.some(h => h !== '#ffffff')) put('赤い地の上に白以外 ' + hx); }
      else if (hx.includes(RED)) { if (hx.length > 1) put('赤と無彩色が 1 枚に混ざっている ' + hx); if (t) put('赤の画像を塗っている'); }
      else if (hx.join() !== '#ffffff' || !(t && t.dyn)) put('画像が明暗で変わらない ' + hx + ' tint ' + (t || 'なし'));
    }
  }
  if (n.kind === 'stack' || n.kind === 'widget') {
    const b = n.backgroundColor;
    if (b && !b.dyn && !isRed(b)) put('固定の地の色 ' + b);
    if (n.kind === 'widget' && !(b && b.dyn)) put('ウィジェットの地が明暗で変わらない ' + (b || 'なし'));
    if (n.backgroundImage && n.backgroundImage.ops) {
      const hx = hexes(n.backgroundImage);
      if (hx.some(h => h !== RED && h !== '#8c8c8c')) put('下に敷いた画像に赤・灰色（取り消し線）以外 ' + hx);
    }
    const red = onRed || redGround(b);
    (n.children || []).forEach((c, i) => bad.push(...audit(c, at + '/' + i, red)));
  }
  return bad;
}
// light・dark：明暗で変わる色も、描いた画像の塗り直しも使わない（線画の色は固定ならよい）
function fixed(n, at = 'W') {
  const bad = [];
  [n.textColor, n.backgroundColor, n.tintColor].forEach(c => { if (c && c.dyn) bad.push(at + ' 明暗で変わる色 ' + c); });
  if (n.kind === 'image' && !n.symbol && n.tintColor) bad.push(at + ' 画像を塗っている');
  (n.children || []).forEach((c, i) => bad.push(...fixed(c, at + '/' + i)));
  return bad;
}

// ---- データ ----
const D = require('./data');
const T = (d, h, m = 0) => new FDate(2026, 9, 5 + d, h, m);
const NOW = T(0, 10, 30);
const rem = (title, due, o = {}) => ({ title, dueDate: due, dueDateIncludesTime: true, isCompleted: false, completionDate: null, priority: 0, calendar: { title: '仕事' }, ...o });
const REMS = [rem('レポート提出', T(-1, 9)), rem('洗濯', T(0, 9)), rem('ゼミ資料を印刷', T(0, 15)), rem('牛乳を買う', T(1, 0)),
  rem('メール返信', T(0, 8), { isCompleted: true, completionDate: T(0, 9) }), rem('図書館に返す', T(0, 8), { isCompleted: true, completionDate: T(0, 10) })];
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const days = list => list.map(k => ymd(T(-k, 0)));
const HABITS = { '筋トレ': days([0, 1, 2, 3, 4, 6]), '読書': days([1, 2, 3]), '勉強': days([2, 5, 9]) };
const NAMES = { calendar: 'today-tomorrow-widget.js', countdown: 'countdown-widget.js', habit: 'habit-widget.js', todo: 'todo-widget.js', clock: 'clock-widget.js', launcher: 'launcher-widget.js', hourglass: 'hourglass-widget.js' };

async function seed() {
  reset();
  FILES.set('/icloud/habit/records.json', JSON.stringify(HABITS));
  Object.entries(NAMES).forEach(([n, f]) => FILES.set('/icloud/' + n + '.js', fs.readFileSync(path.join(ROOT, f), 'utf8')));
  await run({ file: 'hourglass-widget.js', shortcut: '25', now: new FDate(NOW.getTime() - 5 * 60000) });   // 砂時計を動かしておく（赤い砂粒が出る）
}

const CASES = [
  ['カレンダー', 'today-tomorrow-widget.js', { events: D.A, now: D.T(0, 12) }],
  ['カウントダウン', 'countdown-widget.js', {}],
  ['TODO', 'todo-widget.js', { reminders: REMS }],
  ['習慣', 'habit-widget.js', {}],
  ['時計', 'clock-widget.js', {}],
  ['ランチャー', 'launcher-widget.js', {}],
  ['ランチャー（キー）', 'launcher-widget.js', { param: 'キー' }],
  ['砂時計', 'hourglass-widget.js', {}],
  ['90 度の時計', 'tilt-clock-widget.js', {}],
];
const FAMS = [['small', {}], ['medium', {}], ['large', {}], ['extraLarge', { pad: true }]];

(async () => {
  await seed();
  for (const [label, file, o] of CASES) {
    const probs = [], errs = [];
    for (const [fam, fo] of FAMS) {
      if (file === 'tilt-clock-widget.js' && fam !== 'small' && fam !== 'medium') continue;
      const r = await run(Object.assign({ file, family: fam, now: NOW }, fo, o));
      errs.push(...r.errs.map(e => fam + ' ' + e));
      probs.push(...audit(r.w).map(p => fam + ' ' + p));
    }
    check(label + '：既定はダークにすると色が全部切り替わる（文字・地・画像）', !errs.length && !probs.length, errs.concat(probs).slice(0, 6).join(' ｜ '));
  }
  // dashboard（中の 7 本も既定のまま）：並べ方 A〜E
  {
    const probs = [];
    for (const lay of ['A', 'B', 'C', 'D', 'E']) {
      const r = await run({ file: 'dashboard-widget.js', family: 'extraLarge', pad: true, now: NOW, reminders: REMS, events: D.A, param: lay });
      probs.push(...r.errs.map(e => lay + ' ' + e), ...audit(r.w).map(p => lay + ' ' + p));
    }
    check('dashboard：既定は枠の中まで全部切り替わる（並べ方 A〜E）', !probs.length, probs.slice(0, 6).join(' ｜ '));
  }
  // light・dark：今まで通り固定の色
  for (const theme of ['light', 'dark']) {
    const probs = [];
    for (const [label, file, o] of CASES) {
      for (const [fam, fo] of FAMS) {
        if (file === 'tilt-clock-widget.js' && fam !== 'small' && fam !== 'medium') continue;
        const param = [o.param, theme].filter(Boolean).join(',');
        const r = await run(Object.assign({ file, family: fam, now: NOW }, fo, o, { param }));
        probs.push(...fixed(r.w).map(p => label + ' ' + fam + ' ' + p));
      }
    }
    const r = await run({ file: 'dashboard-widget.js', family: 'extraLarge', pad: true, now: NOW, reminders: REMS, events: D.A, param: theme });
    probs.push(...fixed(r.w).map(p => 'dashboard ' + p));
    check(theme + '：今まで通り固定の色だけ（明暗で変わる色・画像の塗り直しなし）', !probs.length, probs.slice(0, 6).join(' ｜ '));
  }
  // ダークの色：背景は #0f0f0f、文字は #f2f2f2、赤はそのまま
  {
    const r = await run({ file: 'today-tomorrow-widget.js', family: 'large', now: D.T(0, 12), events: D.A });
    const cols = [];
    (function walk(n) { if (n.textColor && n.textColor.dyn) cols.push(n.textColor.dyn.light.hex + '>' + n.textColor.dyn.dark.hex); (n.children || []).forEach(walk); })(r.w);
    check('ダークの色：背景 #0f0f0f・文字 #111111→#f2f2f2・灰 #666666→#9a9a9a', r.w.backgroundColor.dyn.dark.hex === '#0f0f0f' && cols.includes('#111111>#f2f2f2') && cols.includes('#666666>#9a9a9a'), [...new Set(cols)].join(' '));
  }
  // 透明・クリア・ロック画面は今まで通り（明暗で変わる色を使わない）
  {
    const probs = [];
    for (const [file, o] of [['today-tomorrow-widget.js', { events: D.A, now: D.T(0, 12), param: 'クリア' }], ['countdown-widget.js', { param: 'クリア' }], ['launcher-widget.js', { param: 'クリア' }],
      ['today-tomorrow-widget.js', { events: D.A, now: D.T(0, 12), family: 'accessoryRectangular' }], ['hourglass-widget.js', { family: 'accessoryRectangular' }], ['tilt-clock-widget.js', { family: 'accessoryCircular' }]]) {
      const r = await run(Object.assign({ file, family: 'medium', now: NOW }, o));
      probs.push(...fixed(r.w).map(p => file + ' ' + (o.param || o.family) + ' ' + p));
    }
    check('クリア・ロック画面は今まで通り固定の色', !probs.length, probs.slice(0, 4).join(' ｜ '));
  }

  console.log(fail ? `\n${fail} 件失敗` : '\n全ケース OK');
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.log('THROW', e.stack); process.exitCode = 1; });
