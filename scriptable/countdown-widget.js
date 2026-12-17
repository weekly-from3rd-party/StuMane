// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: hourglass-half;

/* ============================================================
   COUNTDOWN ― Nothing 白基調 残り日数ウィジェット
   ------------------------------------------------------------
   「今年あと○日」などの残り時間と、試験日・旅行・誕生日などの
   カウントダウンを表示します（Scriptable 用）。

   カウントダウンの登録
     ★ いちばん簡単：▶ →「カウントダウンを編集」（コードは触らない）
        カレンダーの予定・リマインダーを一覧からタップで選ぶ／名前と日付を自分で入れる
        （iCloud の countdown/items.json に保存。iPhone と iPad で同じ）
     ほかの方法
     1. 下の CONFIG.events に書く（「カウントダウンを編集」を一度開くと一覧に移り、以後は一覧が使われる）
        date は "YYYY-MM-DD"（その日）か "MM-DD"（毎年。誕生日など）
     2. iOS カレンダーに専用のカレンダー（例「カウントダウン」）を作り、
        その名前を CONFIG.calendars に書く → 1 年先までの予定が並ぶ
     3. リマインダーから読む（期限のあるもの）：▶ →「リマインダーから読む」で選ぶ
        ・優先度「高」のもの ・決めたリストのもの ・フラグ付きのもの（ショートカット経由。COUNTDOWN.md）

   対応サイズ
     ホーム画面：小 / 中 / 大 / 特大（iPad）
     ロック画面：長方形 / 円形 / インライン

   ウィジェット設定の「Parameter」（任意・カンマ区切り）
     年 / 月 / 週 … 小サイズで、今年・今月・今週の残りを表示
     期末試験     … 名前にこの語を含むカウントダウンだけ表示
     dark         … 暗色テーマ（文字が白。暗い壁紙向け）
     透明         … 背景を透明に（設定方法は TODAY / TOMORROW と同じ）
     クリア       … ホーム画面の表示を「クリア」にしたとき用（薄い部分を濃く・文字を太く）
     日付なし      … 大・特大の上の日付（12.02 WED など）を出さない
     例）透明,期末試験

   表示する内容（サイズごと）
     ▶ →「表示する内容を選ぶ」→ サイズ → カウントダウン・残り時間（今年・今月・今週・今日）を
     タップで ✓（選んだ順に上から。小 1・中 4・大 6・特大 12 件まで）→「保存して閉じる」。
     選んだ数で縦に等分して並べます（少ないほど大きく表示）。選ばなければ近い順＋今年の残り。

   アプリ内で ▶ 実行すると、サイズを選んでプレビューできます。
   ============================================================ */

// ---------- 設定 ----------
const CONFIG = {
  theme: "auto",    // "auto"（iOS のライト・ダークに合わせる・既定）/ "light"（いつも白）/ "dark"（いつも黒）
  events: [         // カウントダウン（例。自由に書き換えてください）
    { title: "冬休み", date: "2026-12-24" },
    { title: "期末試験", date: "2027-01-25" },
    { title: "誕生日", date: "03-14" },
  ],
  calendars: [],    // この名前のカレンダーの予定もカウントダウンに加える（例: ["カウントダウン"]）
  // リマインダーから読む（期限のある未完了のもの）。▶ →「リマインダーから読む」で変えると、そちらが優先（iCloud の countdown/settings.json）
  reminders: { priority: false, lists: [], flagged: false },
};
const DIR = "countdown";   // 透明背景の保存先フォルダ

// ---------- パラメータ ----------
const PARAMS = String(args.widgetParameter || "")
  .split(/[,、]/).map(s => s.trim()).filter(Boolean);
const THEME = PARAMS.map(p => p.toLowerCase()).find(p => p === "dark" || p === "light") || CONFIG.theme;
const CLEAR = PARAMS.some(p => /^(透明|clear)$/i.test(p));
const NO_DATE = PARAMS.some(p => /^(日付なし|nodate)$/i.test(p));   // 大・特大の日付の見出しを出さない（2026-12-02 ユーザー依頼）
const MODES = { "年": "YEAR", year: "YEAR", "月": "MONTH", month: "MONTH", "週": "WEEK", week: "WEEK" };
const OTHER = PARAMS.filter(p => !/^(dark|light|透明|clear|クリア|glass|日付なし|nodate)$/i.test(p));
const MODE = OTHER.map(p => MODES[p.toLowerCase()]).find(Boolean) || null;
const TITLES = OTHER.filter(p => !MODES[p.toLowerCase()]);

// ---------- 色（NOTHING.SYSTEM V2：白・インク・赤 1 つ。2026-12-17 ユーザー依頼「このデザインで新調」） ----------
const PALETTES = {
  light: {
    bg: new Color("#ffffff"), ink: new Color("#111111"), dim: new Color("#666666"),
    faint: new Color("#999999"), line: new Color("#dddddd"),
    ghost: new Color("#e4e4e4"), accent: new Color("#d71921"),
  },
  dark: {
    bg: new Color("#0f0f0f"), ink: new Color("#f2f2f2"), dim: new Color("#9a9a9a"),
    faint: new Color("#6e6e6e"), line: new Color("#3a3a3a"),
    ghost: new Color("#2a2a2a"), accent: new Color("#d71921"),
  },
};
// Parameter「クリア」：iOS のホーム画面「クリア」表示向け。色が消えて不透明度だけで描かれるので、
// 薄字・罫線・消灯ドットを濃く、文字を 1 段太く、強調を赤い点から縦の棒（形）にする
const GLASS = PARAMS.some(p => /^(クリア|glass)$/i.test(p));
// 明暗の自動切り替え（2026-12-17 ユーザー依頼「ダークモードにしたら黒基調に変わるように」）。
// Parameter に dark・light が無ければ、iOS のライト・ダークに合わせて白・黒が切り替わる（Color.dynamic）。
// 透明・クリア・ロック画面は今まで通り固定の色
const AUTO = THEME === "auto" && !CLEAR && !GLASS && !/^accessory/.test(String(config.widgetFamily || ""));
// 画像（DrawContext）には明暗で変わる色が使えない。無彩色は白の濃淡（インクに対する濃さ）で描いて、
// 表示するときに tintColor（明暗で変わるインク）で塗る。赤は塗られないよう別の画像にする（canvas）
const TONE = new Map();
function autoPalette() {
  const L = PALETTES.light, D = PALETTES.dark, tone = { ink: 1, dim: 0.63, faint: 0.425, line: 0.16, ghost: 0.115 };
  const out = {};
  Object.keys(L).forEach(k => {
    out[k] = k === "accent" ? L[k] : Color.dynamic(L[k], D[k]);
    if (tone[k] !== undefined) TONE.set(out[k], tone[k]);
  });
  return out;
}
const P = (() => {
  if (AUTO) return autoPalette();
  const base = PALETTES[THEME] || PALETTES.light;
  if (!GLASS) return base;
  const ink = THEME === "dark" ? "#f2f2f2" : "#111111";
  // 赤は色が消えて薄く見えるので、強調も文字色（不透明）にする。強調は形（縦の棒）で分かる
  return Object.assign({}, base, { faint: new Color(ink, 0.85), line: new Color(ink, 0.5), ghost: new Color(ink, 0.3), accent: new Color(ink) });
})();

const WEEK = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

const ROOMY = (() => {
  try {
    const z = Device.screenSize();
    return !Device.isPad() && Math.max(z.width, z.height) >= 812;
  } catch (e) {
    return false;
  }
})();

// 5×7 のドット文字（V2：Doto に似せた四角いドット。消えている点は描かない。数字は PDF の形を写した）
// 「.」「:」は 2×2 の四角（PDF は＋の形だったが、ユーザーの指定で四角に。2026-12-17）。両側に 1 列ずつ空けて数字と離す
const GLYPHS = {
  "0": ["00100", "01010", "10001", "10001", "10001", "01010", "00100"],
  "1": ["00100", "01100", "10100", "00100", "00100", "00100", "11111"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00001", "00010", "00110", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "10110", "11001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00010", "00100", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  "/": ["00001", "00001", "00010", "00100", "01000", "10000", "10000"],
  ":": ["0000", "0110", "0110", "0000", "0110", "0110", "0000"],
  ".": ["0000", "0000", "0000", "0000", "0000", "0110", "0110"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
};

// ============================================================
// ウィジェット本体
// ============================================================
async function makeWidget(family) {
  const accessory = family.indexOf("accessory") === 0;
  const w = new ListWidget();
  w.spacing = 0;
  if (!accessory) {
    if (CLEAR) {
      const bg = loadClearBg(family);
      if (!bg) return calibrationWidget(w);
      w.backgroundImage = bg;
    } else {
      w.backgroundColor = P.bg;
    }
  }

  const D = await loadData();
  w.url = calshow(D.items.length ? D.items[0].date : D.now);
  w.refreshAfterDate = nextRefresh(D);

  switch (family) {
    case "small": buildSmall(w, D); break;
    case "large": buildLarge(w, D); break;
    case "extraLarge": buildExtraLarge(w, D); break;
    case "accessoryRectangular": buildRect(w, D); break;
    case "accessoryCircular": buildCircular(w, D); break;
    case "accessoryInline": buildInline(w, D); break;
    default: buildMedium(w, D);
  }
  return w;
}

// ---------- 小：いちばん上の項目（名前まで／大きな赤いドット数字／進み具合の点／DAYS · 日付） ----------
function buildSmall(w, D) {
  const pad = [14, 14, 12, 14];
  w.setPadding(pad[0], pad[1], pad[2], pad[3]);
  const e = MODE ? { k: "p", p: period(D, MODE) } : showEntries(D, "small")[0];
  if (!e) return;
  const cw = widgetBox("small").w - pad[1] - pad[3];
  const v = bigValue(e, D, false);
  w.url = calshow(e.k === "cd" ? e.it.date : D.now);
  leftLine(w, r => { const t = addText(r, v.title, sys(12.5), P.dim); t.minimumScaleFactor = 0.75; return t; });
  w.addSpacer();
  leftLine(w, r => addDots(r, v.n, Math.min(44, cw / dotsWidth(v.n, 7) * 7), P.accent));
  w.addSpacer();
  leftLine(w, r => addDotRow(r, miniBar(e, D, 12), cw / 12));
  w.addSpacer(7);
  leftLine(w, r => { const t = addText(r, v.line, mono(11.5, "semibold"), P.ink); t.minimumScaleFactor = 0.8; return t; });
}

// ---------- 中（PDF「02 — COUNTDOWN · M」）：いちばん上の項目を大きく＋週の点、下に DAYS・WK と 2 件目 ----------
function buildMedium(w, D) {
  const pad = [14, 16, 12, 16];
  w.setPadding(pad[0], pad[1], pad[2], pad[3]);
  const list = showEntries(D, "medium");
  if (!list.length) return emptyNote(w);
  const cw = widgetBox("medium").w - pad[1] - pad[3];
  mainSide(w, D, list[0], { cw, digits: 42, pitch: 11.5, rows: 5, title: 12.5, label: 12, gap: 8, fill: true, second: list[1] || null, wd: false });
}

// ---------- 大：見出し → いちばん上の項目を大きく＋週の点 → 残りの項目を等分した行 ----------
// DASHBOARD の狭い列（3 分割の 1/3）では、PDF の dashboard のとおり縦に積む（名前・数字・点・DAYS と 2 件目）
function buildLarge(w, D) {
  const pad = [16, 18, 12, 18];
  w.setPadding(pad[0], pad[1], pad[2], pad[3]);
  const list = showEntries(D, "large");
  const cw = widgetBox("large").w - pad[1] - pad[3];
  if (!list.length) return emptyNote(w);
  if (narrow()) {
    mainStack(w, D, list[0], { cw, digits: 96, second: list[1] || null });
    if (list.length > 2) {
      w.addSpacer(12);
      addDashRule(w, cw);
      addRows(w, D, list.slice(2), cw, 0);
    } else {
      w.addSpacer();
    }
    return;
  }
  if (!NO_DATE) {
    addDateHead(w, D.now, "COUNTDOWN", 26);
    w.addSpacer(10);
    addDashRule(w, cw);
    w.addSpacer(12);
  }
  mainSide(w, D, list[0], { cw, digits: NO_DATE ? 56 : 48, pitch: 13, rows: 5, title: 13, label: 12, gap: 8, gap2: 12, second: null, wd: true });
  if (list.length > 1) {
    w.addSpacer(12);
    addDashRule(w, cw);
    addRows(w, D, list.slice(1), cw, 0);
  } else {
    w.addSpacer();
  }
}

// ---------- 特大（iPad）：見出し → 左にいちばん上の項目、右に残りの項目（最大 11）を等分した行 ----------
function buildExtraLarge(w, D) {
  const pad = [16, 18, 14, 18];
  w.setPadding(pad[0], pad[1], pad[2], pad[3]);
  const box = widgetBox("extraLarge"), cw = box.w - pad[1] - pad[3];
  const list = showEntries(D, "extraLarge");
  if (!list.length) return emptyNote(w);
  let head = 0;
  if (!NO_DATE) {
    addDateHead(w, D.now, "COUNTDOWN", 24);
    w.addSpacer(10);
    addDashRule(w, cw);
    w.addSpacer(12);
    head = 24 + 23;
  }
  const colW = Math.floor((cw - 18 * 2 - 2) / 2);
  const main = hstack(w);
  main.topAlignContent();
  main.spacing = 18;
  const left = vstack(main);
  left.size = new Size(colW, 0);
  mainSide(left, D, list[0], { cw: colW, digits: 64, pitch: 13, rows: 5, title: 13, label: 12, gap: 10, gap2: 14, second: null, wd: true });
  left.addSpacer();
  addDashRuleV(main, box.h - pad[0] - pad[2] - head - 8);
  const right = vstack(main);
  right.size = new Size(colW, 0);
  if (list.length > 1) addRows(right, D, list.slice(1), colW, 0);
  else right.addSpacer();
}

// 見出し：ドットの MM.DD ／ 右に曜日（太字）と言葉
function addDateHead(parent, d, sub, size) {
  const h = hstack(parent);
  h.topAlignContent();
  addDots(h, md(d), size, P.ink);
  h.addSpacer();
  const r = vstack(h);
  r.size = new Size(0, size);
  rightLine(r, x => addText(x, WEEK[d.getDay()], mono(11.5, "semibold"), P.ink));
  r.addSpacer();
  rightLine(r, x => addText(x, sub, mono(10.5), P.dim));
}

function emptyNote(w) {
  w.addSpacer();
  addNote(w, "カウントダウンはありません（▶ →「カウントダウンを編集」）", 0, sys(12), P.dim);
  w.addSpacer();
}

// メイン（横）：左に「名前まで」と大きな赤いドット数字、右に進み具合の点（14 列）、下に「DAYS · 6/12」「WK 41 / 70」（と 2 件目）
function mainSide(parent, D, e, o) {
  const v = bigValue(e, D, o.wd), pr = progress(e, D, 14 * o.rows);
  const cols = Math.min(14, pr.states.length), gap = 12;
  // 幅を決め打ちにする（伸びるスタックに任せると、大きい数字が枠の外へはみ出すことがある）
  let pitch = o.pitch, leftW = o.cw - cols * pitch - gap;
  if (leftW < dotsWidth(v.n, 24)) { pitch = Math.max(8, (o.cw - gap - dotsWidth(v.n, 24)) / cols); leftW = o.cw - cols * pitch - gap; }
  const h = Math.min(o.digits, leftW / dotsWidth(v.n, 7) * 7);
  const top = hstack(parent);
  top.topAlignContent();
  const left = vstack(top);
  left.size = new Size(Math.floor(leftW), 0);
  leftLine(left, r => { const t = addText(r, v.title, sys(o.title), P.dim); t.minimumScaleFactor = 0.75; return t; });
  left.addSpacer(o.gap);
  leftLine(left, r => addDots(r, v.n, h, P.accent));
  hgap(top, gap);
  addDotGrid(top, pr.states, 14, pitch);
  if (o.fill) parent.addSpacer();
  else parent.addSpacer(o.gap2);
  const bt = hstack(parent);
  bt.centerAlignContent();
  addText(bt, v.line, mono(o.label, "semibold"), P.ink).minimumScaleFactor = 0.8;
  bt.addSpacer();
  addText(bt, pr.label, mono(o.label), P.dim).minimumScaleFactor = 0.8;
  if (o.second) {
    bt.addSpacer();
    addText(bt, secondText(o.second), sys(o.label), P.dim).minimumScaleFactor = 0.7;
  }
}

// メイン（縦。DASHBOARD の狭い列）：「COUNTDOWN · 名前」／大きな赤いドット数字／進み具合の点（列の幅いっぱい）／DAYS と 2 件目
function mainStack(parent, D, e, o) {
  const v = bigValue(e, D, true), pr = progress(e, D, 70);
  const name = e.k === "cd" ? e.it.title : PERIOD_NAMES[e.p.label];
  const hd = hstack(parent);
  hd.centerAlignContent();
  addText(hd, "COUNTDOWN · ", mono(10.5), P.dim);
  addText(hd, name, sys(11.5), P.dim).minimumScaleFactor = 0.7;
  hd.addSpacer();
  parent.addSpacer(8);
  leftLine(parent, r => addDots(r, v.n, Math.min(o.digits, o.cw / dotsWidth(v.n, 7) * 7), P.accent));
  parent.addSpacer(12);
  leftLine(parent, r => addDotGrid(r, pr.states, 14, Math.floor(o.cw / 14 * 10) / 10));
  parent.addSpacer(10);
  const bt = hstack(parent);
  bt.centerAlignContent();
  addText(bt, v.line, mono(11), P.dim).minimumScaleFactor = 0.8;
  bt.addSpacer();
  if (o.second) addText(bt, secondText(o.second), sys(11.5), P.dim).minimumScaleFactor = 0.7;
}

// 残りの項目：等分した行（行の間は点線）。カウントダウン＝「名前 …… ドットの日数　6/12」、残り時間＝「YEAR 点の列 …… 14 d」
function addRows(parent, D, list, cw, slots) {
  const n = Math.max(list.length, slots || 0);
  for (let i = 0; i < n; i++) {
    if (i) addDashRule(parent, cw);
    const band = vstack(parent);
    band.addSpacer();
    const e = list[i];
    if (e) {
      const row = hstack(band);
      row.centerAlignContent();
      if (e.k === "cd") {
        const t = addText(row, e.it.title, sys(14, "semibold"), P.ink);
        t.minimumScaleFactor = 0.75;
        row.addSpacer();
        if (e.it.days) addDots(row, String(e.it.days), 15, P.ink);
        else addText(row, "TODAY", mono(12, "semibold"), P.ink);
        const dt = hstack(row);
        dt.size = new Size(46, 0);
        dt.addSpacer();
        addText(dt, slash(e.it.date), mono(11), P.dim);
      } else {
        const p = e.p, v = leftValue(p);
        fixedText(row, p.label, mono(11, "semibold"), P.dim, (GLASS ? 12 : 11) * 0.62 * 5 + 6);
        addDotRow(row, miniBar(e, D, 10), 8);
        row.addSpacer();
        addDots(row, v.n, 15, P.ink);
        hgap(row, 4);
        addText(row, v.short, mono(11, "semibold"), P.dim);   // 残りの単位：日 d／時間 h／分 m（2026-11-30 ユーザー指定）
      }
      band.url = calshow(e.k === "cd" ? e.it.date : D.now);
    }
    band.addSpacer();
  }
}

// DASHBOARD の狭い列（3 分割の 1/3・幅 237）
function narrow() {
  return typeof __DASH__ !== "undefined" && __DASH__.width && __DASH__.width < 300;
}

// メインの言葉と数字：「茨城大まで」／177／「DAYS · 6/12」（wd で曜日も）。残り時間は「今年の残り」／87／「DAYS · 2026」
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
function bigValue(e, D, wd) {
  if (e.k === "cd") {
    const it = e.it;
    return { title: it.days ? it.title + "まで" : it.title, n: String(it.days), line: (it.days ? "DAYS" : "TODAY") + " · " + slash(it.date) + (wd ? " " + WEEK[it.date.getDay()] : "") };
  }
  const p = e.p, v = leftValue(p);
  const when = { YEAR: String(D.now.getFullYear()), MONTH: MONTHS[D.now.getMonth()], WEEK: md(D.now), TODAY: md(D.now) }[p.label];
  return { title: PERIOD_NAMES[p.label] + "の残り", n: v.n, line: (v.unit === "H" ? "HOURS" : v.unit === "M" ? "MIN" : "DAYS") + " · " + when };
}

// 2 件目：「農工大 274」
function secondText(e) {
  if (e.k === "cd") return e.it.title + " " + (e.it.days ? e.it.days : "TODAY");
  const v = leftValue(e.p);
  return PERIOD_NAMES[e.p.label] + " " + v.n + v.short;
}

// 進み具合の点（PDF のルール 04：済み＝黒・今＝赤い輪・これから＝薄いグレー）。max 個を超えるときは 1 つの点を何週（何日）かまとめる
// カウントダウン：数え始めの週から目標の週まで（目標は赤い点）「WK 41 / 70」。今年＝週、今月・今週＝日、今日＝時間
function progress(e, D, max) {
  let n, cur, label, unitName;
  if (e.k === "cd") {
    const it = e.it;
    n = Math.floor(daysBetween(it.start, it.date) / 7) + 1;
    cur = Math.min(n - 1, Math.max(0, Math.floor(daysBetween(it.start, D.today) / 7)));
    unitName = "WK";
  } else {
    const now = D.now, y = now.getFullYear(), m = now.getMonth();
    if (e.p.label === "YEAR") { n = Math.floor((daysBetween(new Date(y, 0, 1), new Date(y + 1, 0, 1)) - 1) / 7) + 1; cur = Math.floor(daysBetween(new Date(y, 0, 1), D.today) / 7); unitName = "WK"; }
    else if (e.p.label === "MONTH") { n = new Date(y, m + 1, 0).getDate(); cur = now.getDate() - 1; unitName = "DAY"; }
    else if (e.p.label === "WEEK") { n = 7; cur = (now.getDay() + 6) % 7; unitName = "DAY"; }
    else { n = 24; cur = now.getHours(); unitName = "H"; }
  }
  label = unitName + " " + (cur + 1) + " / " + n;
  const per = Math.max(1, Math.ceil(n / (max || 70)));
  const dots = Math.ceil(n / per), c = Math.floor(cur / per);
  const states = Array.from({ length: dots }, (_, i) => (i < c ? 1 : i === c ? "R" : e.k === "cd" && i === dots - 1 ? "a" : 0));
  return { states, cur: c, label };
}

// 小さい点の列（n 個）に縮めた進み具合
function miniBar(e, D, n) {
  const pr = progress(e, D, 70), N = pr.states.length;
  const k = N > 1 ? Math.round(pr.cur / (N - 1) * (n - 1)) : n - 1;
  return Array.from({ length: n }, (_, i) => (i < k ? 1 : i === k ? "R" : e.k === "cd" && i === n - 1 ? "a" : 0));
}

function slash(d) { return (d.getMonth() + 1) + "/" + d.getDate(); }

// 残りをドット数字にする値：日（単位なし）／今日は H か M
function leftValue(p) {
  if (p.label !== "TODAY") return { n: String(p.left), unit: "", short: "d" };
  return p.minutes >= 60 ? { n: String(Math.floor(p.minutes / 60)), unit: "H", short: "h" } : { n: String(p.minutes), unit: "M", short: "m" };
}

// ---------- 表示する内容（▶ →「表示する内容を選ぶ」。iCloud の countdown/show-<サイズ>.json） ----------
// 値は "cd:名前"（カウントダウン）か "p:YEAR" など（残り時間）。選んだ順に上から
const SHOW_MAX = { small: 1, medium: 2, large: 6, extraLarge: 12 };   // 中は V2 でメイン＋2 件目
const SHOW_LABEL = { small: "小", medium: "中", large: "大", extraLarge: "特大" };
const PERIOD_NAMES = { YEAR: "今年", MONTH: "今月", WEEK: "今週", TODAY: "今日" };

function showEntries(D, family) {
  const max = SHOW_MAX[family] || 4;
  let list = [];
  if (!TITLES.length) {
    (D.picks[family] || []).forEach(key => {
      if (key.indexOf("p:") === 0) {
        const p = D.periods.find(x => x.label === key.slice(2));
        if (p) list.push({ k: "p", p });
      } else {
        const it = D.items.find(x => "cd:" + x.title === key);
        if (it) list.push({ k: "cd", it });
      }
    });
  }
  if (!list.length) {
    // おまかせ：近いカウントダウンから、最後に今年の残り。カウントダウンが無ければ残り時間
    list = D.items.slice(0, max > 1 ? max - 1 : 1).map(it => ({ k: "cd", it }));
    if (max > 1 || !list.length) list.push({ k: "p", p: period(D, "YEAR") });
    if (!D.items.length) list = D.periods.map(p => ({ k: "p", p }));
  }
  list = list.slice(0, max);
  // 赤は出ている中でいちばん近い 1 件
  const first = list.filter(e => e.k === "cd").sort((a, b) => a.it.days - b.it.days)[0];
  return list.map(e => e.k === "cd" ? { k: "cd", it: Object.assign({}, e.it, { hl: e === first }) } : e);
}

async function loadShowPicks() {
  const out = {};
  for (const f of Object.keys(SHOW_MAX)) {
    const v = await readJson("show-" + f + ".json", []);
    out[f] = Array.isArray(v) ? v.map(String) : [];
  }
  return out;
}

async function showMenu() {
  const fams = ["small", "medium", "large"].concat(Device.isPad() ? ["extraLarge"] : []);
  const f = await sheet("どのサイズの表示を選びますか", fams.map(x => SHOW_LABEL[x] + "（最大 " + SHOW_MAX[x] + " 件）"));
  if (f < 0) return;
  const family = fams[f], max = SHOW_MAX[family];
  const D = await loadData();
  const opts = D.periods.map(p => ({ key: "p:" + p.label, label: "残り時間：" + PERIOD_NAMES[p.label] + "（" + p.label + "）" }))
    .concat(D.items.filter((it, i, a) => a.findIndex(x => x.title === it.title) === i)
      .map(it => ({ key: "cd:" + it.title, label: it.title + "（" + md(it.date) + "）" })));
  let pick = (D.picks[family] || []).filter(k => opts.some(o => o.key === k));
  for (;;) {
    const labels = opts.map(o => (pick.includes(o.key) ? "✓ " + (pick.indexOf(o.key) + 1) + "  " : "　 ") + o.label);
    const k = await sheet(SHOW_LABEL[family] + "サイズに出す内容（最大 " + max + " 件・選んだ順に上から）",
      labels.concat(["保存して閉じる", "選択を外す（おまかせ：近い順＋今年）"]));
    if (k < 0) return;
    if (k === opts.length) break;
    if (k === opts.length + 1) { pick = []; break; }
    const key = opts[k].key;
    if (pick.includes(key)) pick = pick.filter(x => x !== key);
    else if (pick.length >= max) await notice("最大 " + max + " 件です", "ほかの ✓ を外してから選んでください。");
    else pick.push(key);
  }
  writeJson("show-" + family + ".json", pick);
}

// ---------- ロック画面：長方形（名前まで／ドットの数字と DAYS · 日付） ----------
function buildRect(w, D) {
  w.addAccessoryWidgetBackground = false;
  const e = MODE ? { k: "p", p: period(D, MODE) } : showEntries(D, "small")[0];
  if (!e) return;
  const v = bigValue(e, D, false);
  const box = vstack(w);
  box.spacing = 3;
  leftLine(box, r => { const t = addText(r, v.title, sys(13, "semibold")); t.minimumScaleFactor = 0.7; return t; });
  const row = hstack(box);
  row.bottomAlignContent();
  addDots(row, v.n, Math.min(28, 90 / dotsWidth(v.n, 7) * 7), Color.white());
  hgap(row, 8);
  const t = addText(row, v.line, mono(11, "semibold"));
  t.textOpacity = 0.8;
  t.minimumScaleFactor = 0.7;
  row.addSpacer();
}

// ---------- ロック画面：円形（名前／ドットの数字） ----------
function buildCircular(w, D) {
  w.addAccessoryWidgetBackground = true;
  const e = MODE ? { k: "p", p: period(D, MODE) } : showEntries(D, "small")[0];
  if (!e) return;
  const v = bigValue(e, D, false);
  const name = e.k === "cd" ? e.it.title.slice(0, 4) : PERIOD_NAMES[e.p.label];
  centerLine(w, name, sys(10, "semibold")).minimumScaleFactor = 0.7;
  w.addSpacer(3);
  const r = hstack(w);
  r.addSpacer();
  addDots(r, v.n, Math.min(18, 46 / dotsWidth(v.n, 7) * 7), Color.white());
  r.addSpacer();
}

// ---------- ロック画面：インライン（PDF：THU 12.17 · 茨城大 177D） ----------
function buildInline(w, D) {
  const e = MODE ? { k: "p", p: period(D, MODE) } : showEntries(D, "small")[0];
  let s = WEEK[D.now.getDay()] + " " + md(D.now) + " · ";
  if (e && e.k === "cd") s += e.it.days ? e.it.title + " " + e.it.days + "D" : "今日は " + e.it.title;
  else { const p = e ? e.p : period(D, "YEAR"), v = leftValue(p); s += PERIOD_NAMES[p.label] + " " + v.n + (v.unit || "D"); }
  addText(w, s, sys(12, "medium"));
}

// ============================================================
// 行
// ============================================================
// ============================================================
// データ
// ============================================================
async function loadData() {
  const now = new Date();
  const today = dayStart(now, 0);
  let items = [];
  const saved = await readJson("items.json", null);
  if (Array.isArray(saved)) (await resolveItems(saved, today)).forEach(it => items.push(it));
  else CONFIG.events.forEach(e => {
    const date = parseDate(String(e.date || ""), today);
    if (date) items.push({ title: clean(e.title), date });
  });
  if (CONFIG.calendars.length) {
    try {
      const evs = await CalendarEvent.between(today, dayStart(now, 366));
      evs.filter(e => e.calendar && CONFIG.calendars.includes(e.calendar.title) && e.startDate >= today)
        .forEach(e => items.push({ title: clean(e.title), date: dayStart(e.startDate, 0) }));
    } catch (e) {
      // カレンダーが読めなくても CONFIG の分は表示する
    }
  }
  (await reminderItems(today)).forEach(it => items.push(it));
  const seen = new Set();   // 同じ名前・同じ日は 1 つに
  items = items.filter(it => { const k = it.title + "|" + it.date.getTime(); if (seen.has(k)) return false; seen.add(k); return true; });
  if (TITLES.length) items = items.filter(it => TITLES.some(t => it.title.includes(t)));
  items.forEach(it => { it.days = daysBetween(today, it.date); it.hl = false; });
  items = items.filter(it => it.days >= 0);
  const starts = await loadStarts(items, today);
  items.forEach(it => {
    const s = parseDate(String(starts["cd:" + it.title] || ""), today);
    it.start = s && s <= it.date ? s : today;
  });
  items.sort((a, b) => (a.days - b.days) || a.title.localeCompare(b.title));
  if (items.length) items[0].hl = true;
  return { now, today, items, periods: periods(now), picks: await loadShowPicks() };
}

// ---------- 数え始め（週の点の始まり。iCloud の countdown/start.json：{ "cd:名前": "YYYY-MM-DD" }） ----------
// V2（2026-12-17）：登録した日から数える。前から登録してあるものは、この版で初めて表示した日から。▶ の編集で変えられる
async function loadStarts(items, today) {
  const v = await readJson("start.json", {});
  const starts = v && typeof v === "object" && !Array.isArray(v) ? v : {};
  let changed = false;
  items.forEach(it => {
    const k = "cd:" + it.title;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(starts[k] || ""))) { starts[k] = ymd(today); changed = true; }
  });
  if (changed) writeJson("start.json", starts);
  return starts;
}

// ---------- リマインダーから読む（2026-10-08 ユーザー依頼：優先度「高」・リスト・フラグを自分で選ぶ） ----------
// Scriptable はリマインダーのフラグを読めないので、フラグ付きはショートカットが名前の一覧を渡して保存しておく（flagged.json）
function store() {
  try {
    return FileManager.iCloud();
  } catch (e) {
    return FileManager.local();
  }
}

function dataPath(fm, name) {
  return fm.joinPath(fm.joinPath(fm.documentsDirectory(), DIR), name);
}

async function readJson(name, fallback) {
  const fm = store();
  const p = dataPath(fm, name);
  if (!fm.fileExists(p)) return fallback;
  try {
    await fm.downloadFileFromiCloud(p);
    return JSON.parse(fm.readString(p));
  } catch (e) {
    return fallback;
  }
}

function writeJson(name, value) {
  const fm = store();
  const dir = fm.joinPath(fm.documentsDirectory(), DIR);
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
  fm.writeString(dataPath(fm, name), JSON.stringify(value));
}

async function reminderSettings() {
  const d = CONFIG.reminders || {};
  const s = await readJson("settings.json", null);
  const r = s && s.reminders ? s.reminders : d;
  return { priority: !!r.priority, lists: Array.isArray(r.lists) ? r.lists.map(String) : [], flagged: !!r.flagged };
}

async function reminderItems(today) {
  const st = await reminderSettings();
  if (!st.priority && !st.lists.length && !st.flagged) return [];
  let flagged = [];
  if (st.flagged) {
    const f = await readJson("flagged.json", null);
    flagged = f && Array.isArray(f.titles) ? f.titles.map(t => clean(t)) : [];
  }
  let rems = [];
  try {
    rems = await Reminder.allIncomplete();
  } catch (e) {
    return [];   // リマインダーが読めなくても、ほかの分は表示する
  }
  return rems.filter(r => r.dueDate && dayStart(r.dueDate, 0) >= today).filter(r =>
    (st.priority && r.priority >= 1 && r.priority <= 4)   // iOS の優先度「高」は 1〜4
    || (st.lists.length && r.calendar && st.lists.includes(r.calendar.title))
    || (st.flagged && flagged.includes(clean(r.title))))
    .map(r => ({ title: clean(r.title), date: dayStart(r.dueDate, 0) }));
}

// ショートカットから：フラグ付きリマインダーの名前（一覧・改行区切り・リマインダーそのもの）を受け取って保存する
function saveFlagged(input) {
  const list = Array.isArray(input) ? input : String(input == null ? "" : input).split(/\r?\n/);
  const titles = list.map(x => (x && typeof x === "object" && x.title) ? x.title : x).map(x => String(x == null ? "" : x).trim()).filter(Boolean);
  writeJson("flagged.json", { titles, at: new Date().getTime() });
  return titles.length;
}

// ▶ →「リマインダーから読む」：3 つを自分でオン・オフ
async function editReminderSettings() {
  const st = await reminderSettings();
  for (;;) {
    const mark = on => (on ? "✓ " : "　 ");
    const k = await sheet("リマインダーから読む（期限のあるものだけ）", [
      mark(st.priority) + "優先度「高」のもの",
      mark(st.lists.length) + "リストのもの：" + (st.lists.length ? st.lists.join("・") : "なし"),
      mark(st.flagged) + "フラグ付きのもの（ショートカット経由）",
      "保存して閉じる",
    ]);
    if (k < 0) return;
    if (k === 3) break;
    if (k === 0) st.priority = !st.priority;
    if (k === 1) {
      const a = new Alert();
      a.title = "どのリストを読む？";
      a.message = "リマインダーのリスト名。複数なら読点（、）で区切る。空にするとオフ。";
      a.addTextField("例：カウントダウン", st.lists.join("、"));
      a.addAction("決定");
      a.addCancelAction("キャンセル");
      if ((await a.presentAlert()) === 0) st.lists = String(a.textFieldValue(0) || "").split(/[,、]/).map(x => x.trim()).filter(Boolean);
    }
    if (k === 2) {
      st.flagged = !st.flagged;
      if (st.flagged) await notice("ショートカットが必要です", "Scriptable はフラグを読めないので、ショートカット「カウントダウンのフラグ」が名前の一覧を渡します。作り方は COUNTDOWN.md にあります。");
    }
  }
  writeJson("settings.json", { reminders: st });
}

// ---------- ▶ →「カウントダウンを編集」：コードを触らずに、一覧から選ぶ（2026-10-08 ユーザー依頼） ----------
// items.json：[{ title, src: "cal" | "rem" | "manual", id, date }]。cal・rem は id で元の予定を探し直し、日付は元に合わせる
// （元の予定を消した・リマインダーを完了にした → 出さない）。manual の date は "YYYY-MM-DD" か毎年の "MM-DD"
function idOf(e) {
  return String(e.identifier || (e.title + "@" + new Date(e.startDate || e.dueDate).getTime()));
}

function ymd(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }

async function calendarEvents(today) {
  try {
    return await CalendarEvent.between(today, dayStart(today, 366));
  } catch (e) {
    return [];
  }
}

async function dueReminders() {
  try {
    return (await Reminder.allIncomplete()).filter(r => r.dueDate);
  } catch (e) {
    return [];
  }
}

async function resolveItems(saved, today) {
  const out = [];
  const needCal = saved.some(x => x.src === "cal"), needRem = saved.some(x => x.src === "rem");
  const evs = needCal ? await calendarEvents(today) : [];
  const rems = needRem ? await dueReminders() : [];
  saved.forEach(x => {
    if (x.src === "cal") {
      // 同じ予定（繰り返しなら同じ id が並ぶ）のうち、登録した日にいちばん近いもの
      const same = evs.filter(e => idOf(e) === x.id && e.startDate >= today);
      if (!same.length) return;
      const want = new Date(x.date + "T00:00:00").getTime();
      const e = same.reduce((a, b) => (Math.abs(b.startDate - want) < Math.abs(a.startDate - want) ? b : a));
      out.push({ title: clean(x.title), date: dayStart(e.startDate, 0) });
    } else if (x.src === "rem") {
      const r = rems.find(v => idOf(v) === x.id);
      if (r) out.push({ title: clean(x.title), date: dayStart(r.dueDate, 0) });
    } else {
      const date = parseDate(String(x.date || ""), today);
      if (date) out.push({ title: clean(x.title), date });
    }
  });
  return out;
}

const UI = { dim: new Color("#5c5c59"), faint: new Color("#0d0d0d", 0.45), accent: new Color("#ff3b30"), ground: new Color("#f2f1ee") };
const SRC_NAME = { cal: "カレンダー", rem: "リマインダー", manual: "自分で入力" };
const WEEK_JA = ["日", "月", "火", "水", "木", "金", "土"];

function uiLabel(text) {
  const row = new UITableRow();
  row.height = 40;
  const t = row.addText(text);
  t.titleFont = Font.systemFont(13);
  t.titleColor = UI.dim;
  return row;
}

function uiAction(title, sub, fn) {
  const row = new UITableRow();
  row.height = 52;
  row.dismissOnSelect = false;
  const t = row.addText(title, sub);
  t.titleFont = Font.semiboldSystemFont(17);
  t.subtitleColor = UI.dim;
  row.onSelect = fn;
  return row;
}

function shortDate(x) {
  const m = String(x.date || "").match(/^(?:(\d{4})-)?(\d{2})-(\d{2})$/);
  if (!m) return "";
  return m[2] + "." + m[3] + (m[1] ? "" : "（毎年）");
}

async function loadItemsForEdit() {
  const saved = await readJson("items.json", null);
  if (Array.isArray(saved)) return saved;
  // 初めて：CONFIG.events を一覧に移す
  return CONFIG.events.map(e => ({ title: clean(e.title), src: "manual", date: String(e.date || "") })).filter(x => x.date);
}

async function editItems() {
  const items = await loadItemsForEdit();
  const save = () => writeJson("items.json", items);
  save();
  const table = new UITable();
  table.showSeparators = true;
  const draw = () => {
    table.removeAllRows();
    table.addRow(uiLabel("登録中のカウントダウン（" + items.length + " 件）　行をタップで名前を変える・✕ で外す"));
    if (!items.length) table.addRow(uiLabel("まだありません。下から選んでください。"));
    items.forEach((x, i) => {
      const row = new UITableRow();
      row.height = 54;
      row.dismissOnSelect = false;
      const t = row.addText(x.title, shortDate(x) + "　" + (SRC_NAME[x.src] || ""));
      t.widthWeight = 85;
      t.titleFont = Font.mediumSystemFont(16);
      t.subtitleColor = UI.dim;
      const del = row.addButton("✕");
      del.widthWeight = 15;
      del.onTap = () => { items.splice(i, 1); save(); draw(); };
      row.onSelect = async () => {
        const starts = await readJson("start.json", {});
        const key = "cd:" + x.title;
        const k = await sheet(x.title, ["名前を変える", "数え始めを変える（いま " + (starts[key] || "まだ") + "）"]);
        if (k === 0) {
          const name = await askText("名前を変える", "ウィジェットに出る名前です。", x.title);
          if (name) {
            if (starts[key]) { starts["cd:" + name] = starts[key]; delete starts[key]; writeJson("start.json", starts); }
            x.title = name;
            save();
          }
        } else if (k === 1) {
          const t = await askText("数え始め", "週の点をこの日から数えます。例：2026/04/01", starts[key] || ymd(new Date()));
          const d = t ? normalizeStart(t) : null;
          if (d) { starts[key] = d; writeJson("start.json", starts); }
          else if (t) await notice("日付が読めません", "2026/04/01 のように書いてください。");
        }
        draw();
      };
      table.addRow(row);
    });
    table.addRow(uiAction("＋ カレンダーの予定から選ぶ", "1 年先までの予定。タップで入れる・外す", async () => { await pickFrom("cal", items, save); draw(); }));
    table.addRow(uiAction("＋ リマインダーから選ぶ", "期限のある未完了のもの。タップで入れる・外す", async () => { await pickFrom("rem", items, save); draw(); }));
    table.addRow(uiAction("＋ 自分で入れる", "名前と日付（毎年くり返す日も）", async () => { await addManual(items, save); draw(); }));
    table.reload();
  };
  draw();
  await table.present(true);
}

// カレンダー・リマインダーの一覧（月ごとの見出し）。タップで入れる・外す（✓）
async function pickFrom(src, items, save) {
  const today = dayStart(new Date(), 0);
  let list;
  if (src === "cal") {
    list = (await calendarEvents(today)).filter(e => e.startDate >= today)
      .sort((a, b) => a.startDate - b.startDate)
      .map(e => ({ id: idOf(e), title: clean(e.title), date: dayStart(e.startDate, 0), sub: e.isAllDay ? "終日" : hm(e.startDate), cal: e.calendar ? e.calendar.title : "" }));
  } else {
    list = (await dueReminders()).sort((a, b) => a.dueDate - b.dueDate)
      .map(r => ({ id: idOf(r), title: clean(r.title), date: dayStart(r.dueDate, 0), sub: dayStart(r.dueDate, 0) < today ? "期限切れ" : "", cal: r.calendar ? r.calendar.title : "" }));
  }
  const table = new UITable();
  table.showSeparators = true;
  const has = it => items.some(x => x.src === src && x.id === it.id && (src === "rem" || x.date === ymd(it.date)));
  const draw = () => {
    table.removeAllRows();
    table.addRow(uiLabel((src === "cal" ? "カレンダーの予定" : "リマインダー") + "　タップで入れる・外す。終わったら閉じる"));
    if (!list.length) table.addRow(uiLabel(src === "cal" ? "1 年先までの予定がありません（またはカレンダーへのアクセスが許可されていません）" : "期限のある未完了のリマインダーがありません"));
    let month = "";
    list.forEach(it => {
      const m = it.date.getFullYear() + "年" + (it.date.getMonth() + 1) + "月";
      if (m !== month) {
        month = m;
        const h = new UITableRow();
        h.isHeader = true;
        h.height = 34;
        h.addText(m).titleColor = UI.dim;
        table.addRow(h);
      }
      const row = new UITableRow();
      row.height = 52;
      row.dismissOnSelect = false;
      const d = row.addText(md(it.date), WEEK_JA[it.date.getDay()]);
      d.widthWeight = 16;
      d.titleFont = Font.mediumMonospacedSystemFont(14);
      d.subtitleColor = UI.dim;
      const t = row.addText(it.title, [it.sub, it.cal].filter(Boolean).join("・"));
      t.widthWeight = 72;
      t.subtitleColor = UI.dim;
      const mark = row.addText(has(it) ? "✓" : "");
      mark.widthWeight = 12;
      mark.rightAligned();
      mark.titleColor = UI.accent;
      mark.titleFont = Font.boldSystemFont(20);
      row.onSelect = () => {
        const k = items.findIndex(x => x.src === src && x.id === it.id && (src === "rem" || x.date === ymd(it.date)));
        if (k >= 0) items.splice(k, 1);
        else items.push({ title: it.title, src, id: it.id, date: ymd(it.date) });
        save();
        draw();
      };
      table.addRow(row);
    });
    table.reload();
  };
  draw();
  await table.present(true);
}

async function addManual(items, save) {
  const title = await askText("名前", "例：期末試験、旅行、誕生日", "");
  if (!title) return;
  const k = await sheet("くり返し", ["この日だけ", "毎年（誕生日など）"]);
  if (k < 0) return;
  const raw = await askText("日付", k === 0 ? "例：2026-12-24（2026/12/24 や 12/24 でも可。年がなければ次に来るその日）" : "例：03-14（3/14 でも可）", "");
  if (!raw) return;
  const date = normalizeDate(raw, k === 1);
  if (!date) {
    await notice("日付が読めません", "「2026-12-24」や「12/24」の形で入れてください。");
    return;
  }
  items.push({ title, src: "manual", date });
  save();
}

// 「2026/12/24」「12/24」「１２月２４日」→ "2026-12-24" / 毎年なら "12-24"
function normalizeDate(raw, yearly) {
  const t = String(raw).replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[年月\/.]/g, "-").replace(/日/g, "").trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  let y = null, mo, d;
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = t.match(/^(\d{1,2})-(\d{1,2})$/))) { mo = +m[1]; d = +m[2]; }
  else return null;
  if (!validDate(y || 2028, mo, d)) return null;
  if (yearly) return pad2(mo) + "-" + pad2(d);
  if (y === null) {
    const now = dayStart(new Date(), 0);
    y = now.getFullYear();
    if (new Date(y, mo - 1, d) < now) y++;
  }
  return y + "-" + pad2(mo) + "-" + pad2(d);
}

// 数え始めの日付（年を省いたら、今日より前のいちばん近いその日）
function normalizeStart(raw) {
  const t = String(raw).replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[年月\/.]/g, "-").replace(/日/g, "").trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/), y, mo, d;
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = t.match(/^(\d{1,2})-(\d{1,2})$/))) {
    const now = dayStart(new Date(), 0);
    mo = +m[1]; d = +m[2]; y = now.getFullYear();
    if (new Date(y, mo - 1, d) > now) y--;
  } else return null;
  return validDate(y, mo, d) ? y + "-" + pad2(mo) + "-" + pad2(d) : null;
}

async function askText(title, message, value) {
  const a = new Alert();
  a.title = title;
  a.message = message;
  a.addTextField("", value || "");
  a.addAction("決定");
  a.addCancelAction("キャンセル");
  if ((await a.presentAlert()) !== 0) return null;
  return String(a.textFieldValue(0) || "").trim() || null;
}

// "YYYY-MM-DD"（その日）/ "MM-DD"（毎年。過ぎていれば来年）
function parseDate(str, today) {
  let m = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return validDate(+m[1], +m[2], +m[3]);
  m = str.match(/^(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  const y = today.getFullYear();
  const d = validDate(y, +m[1], +m[2]);
  if (!d) return null;
  return d < today ? validDate(y + 1, +m[1], +m[2]) || new Date(y + 1, +m[1] - 1, +m[2]) : d;
}

function validDate(y, mo, d) {
  const x = new Date(y, mo - 1, d);
  return x.getMonth() === mo - 1 && x.getDate() === d ? x : null;
}

// 今年・今月・今週（月曜はじまり）・今日の経過率と残り
function periods(now) {
  const y = now.getFullYear(), m = now.getMonth();
  const today = dayStart(now, 0);
  const mon = (now.getDay() + 6) % 7;
  return [
    ["YEAR", new Date(y, 0, 1), new Date(y + 1, 0, 1)],
    ["MONTH", new Date(y, m, 1), new Date(y, m + 1, 1)],
    ["WEEK", dayStart(now, -mon), dayStart(now, 7 - mon)],
    ["TODAY", today, dayStart(now, 1)],
  ].map(([label, s, e]) => ({
    label,
    ratio: Math.min(1, Math.max(0, (now - s) / (e - s))),
    left: daysBetween(today, e) - 1,          // 今日を除いた残り日数
    minutes: Math.max(0, Math.floor((e - now) / 60000)),
  }));
}

function period(D, label) { return D.periods.find(p => p.label === label) || D.periods[0]; }

function leftText(p) {
  if (p.label !== "TODAY") return "あと " + p.left + "日";
  return p.minutes >= 60 ? "あと " + Math.floor(p.minutes / 60) + "時間" : "あと " + p.minutes + "分";
}

function daysBetween(a, b) { return Math.round((b - a) / 86400000); }

// 日付の変わり目で更新（大・特大の「今日の残り」のため最長 30 分）
function nextRefresh(D) {
  const now = D.now.getTime();
  return new Date(Math.max(now + 60 * 1000, Math.min(dayStart(D.now, 1).getTime() + 60 * 1000, now + 30 * 60 * 1000)));
}

// ============================================================
// 描画・小道具
// ============================================================
// クリア表示では画像（ドット）は明るさで描かれ、暗い色は消えてしまう。画像の色だけ白に置き換える
// AUTO のときは無彩色を白の濃淡に（表示するときに tintColor で塗る）
function imgColor(c) { return GLASS ? new Color("#ffffff", c.alpha) : TONE.has(c) ? new Color("#ffffff", TONE.get(c)) : c; }
// 画像 1 枚ぶんの入れ物。AUTO のときは赤だけ別の画像に描き、同じ大きさのスタックの背景に敷く
// （無彩色の画像は tintColor のインクで塗るので、赤が混ざっていると赤も塗られてしまう）
function canvas(size) {
  const make = () => {
    const dc = new DrawContext();
    dc.size = size;
    dc.opaque = false;
    dc.respectScreenScale = true;
    return dc;
  };
  const base = make();
  let red = null, tone = false;
  const pick = c => {
    if (AUTO && c === P.accent) return red || (red = make());
    if (TONE.has(c)) tone = true;
    return base;
  };
  return {
    fill(c) { const dc = pick(c); dc.setFillColor(imgColor(c)); return dc; },
    stroke(c, lw) { const dc = pick(c); dc.setStrokeColor(imgColor(c)); dc.setLineWidth(lw); return dc; },
    add(parent) {
      if (red && !tone) {
        const only = parent.addImage(red.getImage());
        only.imageSize = size;
        return only;
      }
      let host = parent;
      if (red) {
        host = parent.addStack();
        host.size = size;
        host.backgroundImage = red.getImage();
      }
      const img = host.addImage(base.getImage());
      img.imageSize = size;
      if (tone) img.tintColor = P.ink;
      return img;
    },
  };
}

// ドット文字の画像。点は四角（間を 14% あける）で、画面の画素にそろえてにじませない（V2）
function dotMatrix(text, height, color) {
  const glyphs = String(text).split("").map(c => GLYPHS[c] || GLYPHS["-"]);
  let scale = 3;
  try { scale = Device.screenScale() || 3; } catch (e) { /* 既定のまま */ }
  const px = Math.max(2, Math.round(height / 7 * scale));      // 1 マスの画素数
  const pitch = px / scale, dot = (px - Math.max(1, Math.round(px * 0.14))) / scale;
  const rows = Math.max(...glyphs.map(g => g.length));
  const cols = glyphs.reduce((n, g) => n + g[0].length, 0) + glyphs.length - 1;
  const size = new Size(cols * pitch, rows * pitch);
  const dc = new DrawContext();
  dc.size = size;
  dc.opaque = false;
  dc.respectScreenScale = true;
  dc.setFillColor(imgColor(color));
  let x = 0;
  glyphs.forEach(g => {
    g.forEach((line, r) => {
      for (let c = 0; c < line.length; c++) if (line[c] === "1") dc.fillRect(new Rect((x + c) * pitch, r * pitch, dot, dot));
    });
    x += g[0].length + 1;
  });
  return { image: dc.getImage(), size, tone: TONE.has(color) };
}

// ドット文字の幅（高さ h のとき）
function dotsWidth(text, h) {
  const glyphs = String(text).split("").map(c => GLYPHS[c] || GLYPHS["-"]);
  return (glyphs.reduce((n, g) => n + g[0].length, 0) + glyphs.length - 1) * h / 7;
}

function addDots(parent, text, height, color) {
  const d = dotMatrix(text, height, color);
  const img = parent.addImage(d.image);
  img.imageSize = d.size;
  if (d.tone) img.tintColor = P.ink;
  return img;
}

// 点の格子（cols 列）・点の列。1＝済み（黒）／0＝これから（薄いグレー）／"a"＝目標（赤い点）／"r"＝灰色の輪／
// "R"＝今（赤い輪と赤い点）／"K"＝今・済み（赤い輪と黒い点）。クリアでは赤が消えるので、目標は白抜きの輪
function addDotGrid(parent, states, cols, pitch) {
  const rows = Math.ceil(states.length / cols), wcols = Math.min(cols, states.length);
  const size = new Size(wcols * pitch, rows * pitch);
  const cv = canvas(size);
  const d = pitch * 0.66, lw = Math.max(1, pitch * 0.09), ring = pitch * 0.94 - lw;
  const disc = (cx, cy, dia, c) => { cv.fill(c).fillEllipse(new Rect(cx - dia / 2, cy - dia / 2, dia, dia)); };
  const circle = (cx, cy, c) => { cv.stroke(c, lw).strokeEllipse(new Rect(cx - ring / 2, cy - ring / 2, ring, ring)); };
  states.forEach((st, i) => {
    const cx = (i % cols + 0.5) * pitch, cy = (Math.floor(i / cols) + 0.5) * pitch;
    if (st === 1) disc(cx, cy, d, P.ink);
    else if (st === "a") { if (GLASS) circle(cx, cy, P.ink); else disc(cx, cy, d, P.accent); }
    else if (st === "r") circle(cx, cy, P.faint);
    else if (st === "R") { circle(cx, cy, P.accent); disc(cx, cy, d * 0.78, P.accent); }
    else if (st === "K") { circle(cx, cy, P.accent); disc(cx, cy, d * 0.78, P.ink); }
    else disc(cx, cy, d, P.ghost);
  });
  return cv.add(parent);
}

function addDotRow(parent, states, pitch) { return addDotGrid(parent, states, states.length, pitch); }

function addText(parent, str, font, color) {
  const t = parent.addText(String(str));
  t.font = font;
  if (color) t.textColor = color;
  t.lineLimit = 1;
  return t;
}

function fixedText(parent, str, font, color, width) {
  const box = hstack(parent);
  box.size = new Size(width, 0);
  const t = addText(box, str, font, color);
  t.minimumScaleFactor = 0.7;
  box.addSpacer();
  return t;
}

function addNote(parent, text, indent, font, color) {
  const s = hstack(parent);
  if (indent) hgap(s, indent);
  addText(s, text, font, color);
  s.addSpacer();
}

// 点線（区切り。PDF のルール 05）。ウィジェットの実寸は取れないので、長さは枠の大きさ（widgetBox）から割り出して渡す
function dashImage(len, vertical) {
  const t = GLASS ? 1.5 : 1, dash = 2, gap = 2;
  const dc = new DrawContext();
  dc.size = vertical ? new Size(t, len) : new Size(len, t);
  dc.opaque = false;
  dc.respectScreenScale = true;
  dc.setFillColor(imgColor(P.line));
  for (let a = 0; a < len - 0.5; a += dash + gap) {
    const l = Math.min(dash, len - a);
    dc.fillRect(vertical ? new Rect(0, a, t, l) : new Rect(a, 0, l, t));
  }
  return { image: dc.getImage(), size: dc.size, tone: TONE.has(P.line) };
}

function addDashRule(parent, width) {
  const d = dashImage(Math.max(1, Math.floor(width) - 1), false);
  const img = parent.addImage(d.image);
  img.imageSize = d.size;
  if (d.tone) img.tintColor = P.ink;
  return img;
}

function addDashRuleV(parent, height) {
  const d = dashImage(Math.max(1, Math.floor(height)), true);
  const img = parent.addImage(d.image);
  img.imageSize = d.size;
  if (d.tone) img.tintColor = P.ink;
  return img;
}

// 横の固定の間（固定スペーサーは高さの見積もりで高さとして数えられるので、幅だけの空スタックを使う）
function hgap(parent, w) {
  const g = parent.addStack();
  g.size = new Size(w, 0);
  return g;
}

function rightLine(parent, add) {
  const r = hstack(parent);
  r.addSpacer();
  return add(r);
}

// ウィジェットの枠の大きさ（実寸は取れないので、画面の大きさから機種別の表で選ぶ。DASHBOARD の枠ではその幅）
function widgetBox(family) {
  if (typeof __DASH__ !== "undefined" && __DASH__.width) return { w: __DASH__.width, h: family === "medium" || family === "small" ? 170 : 342 };
  let z = { width: 393, height: 852 }, pad = false;
  try { z = Device.screenSize(); pad = Device.isPad(); } catch (e) { /* 既定のまま */ }
  const short = Math.min(z.width, z.height), long = Math.max(z.width, z.height);
  const t = pad ? [155, 342, 342] : short >= 428 ? [170, 364, 382] : short >= 390 ? [158, 338, 354] : long >= 812 ? [155, 329, 345] : [148, 321, 324];
  return { w: family === "small" ? t[0] : family === "extraLarge" ? 715 : t[1], h: family === "large" || family === "extraLarge" ? t[2] : t[0] };
}

function leftLine(parent, add) {
  const r = hstack(parent);
  const x = add(r);
  r.addSpacer();
  return x;
}

function centerLine(parent, str, font) {
  const s = hstack(parent);
  s.addSpacer();
  const t = addText(s, str, font);
  s.addSpacer();
  return t;
}

function hstack(parent) { const s = parent.addStack(); s.layoutHorizontally(); return s; }
function vstack(parent) { const s = parent.addStack(); s.layoutVertically(); return s; }

// クリアのときは 1 段太く、11pt 未満の小さい文字は 1pt 大きく
function mono(size, weight) {
  const w = GLASS ? { medium: "semibold", semibold: "semibold" }[weight] || "medium" : weight;
  const name = { medium: "mediumMonospacedSystemFont", semibold: "semiboldMonospacedSystemFont" }[w]
    || "regularMonospacedSystemFont";
  return Font[name](GLASS && size < 11 ? size + 1 : size);
}
function sys(size, weight) {
  const w = GLASS ? { medium: "semibold", semibold: "bold", bold: "bold" }[weight] || "medium" : weight;
  const name = { medium: "mediumSystemFont", semibold: "semiboldSystemFont", bold: "boldSystemFont" }[w]
    || "systemFont";
  return Font[name](GLASS && size < 11 ? size + 1 : size);
}

function clean(s) { return String(s || "").replace(/\s+/g, " ").trim() || "（無題）"; }
function dayStart(d, offset) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset); }
function pad2(n) { return String(n).padStart(2, "0"); }
function hm(d) { return pad2(d.getHours()) + ":" + pad2(d.getMinutes()); }
function md(d) { return pad2(d.getMonth() + 1) + "." + pad2(d.getDate()); }
function calshow(d) { return "calshow:" + Math.floor(d.getTime() / 1000 - 978307200); }

// ============================================================
// 透明背景（壁紙の該当部分を切り抜いて背景に敷く）
// ============================================================
function clearBgPath(family) {
  const fm = FileManager.local();
  return fm.joinPath(fm.joinPath(fm.documentsDirectory(), DIR), "clear-" + family + ".png");
}

function loadClearBg(family) {
  const fm = FileManager.local();
  const p = clearBgPath(family);
  return fm.fileExists(p) ? fm.readImage(p) : null;
}

function saveClearBg(family, img) {
  const fm = FileManager.local();
  const dir = fm.joinPath(fm.documentsDirectory(), DIR);
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
  fm.writeImage(clearBgPath(family), img);
}

function calibrationWidget(w) {
  w.backgroundColor = new Color("#ff00ff");
  w.refreshAfterDate = new Date(Date.now() + 5 * 60 * 1000);
  const a = centerLine(w, "透明化の位置合わせ中", sys(13, "semibold"));
  a.textColor = Color.white();
  a.minimumScaleFactor = 0.7;
  w.addSpacer(3);
  const b = centerLine(w, "スクショ → Scriptable で設定", sys(10.5, "medium"));
  b.textColor = Color.white();
  b.minimumScaleFactor = 0.6;
  return w;
}

async function setupClear() {
  const sizes = [["小", "small"], ["中", "medium"], ["大", "large"]];
  if (Device.isPad()) sizes.push(["特大", "extraLarge"]);
  const i = await sheet("透明にするウィジェットのサイズ", sizes.map(s => s[0]));
  if (i < 0) return;
  const fam = sizes[i][1];

  if (!(await confirm("① 位置合わせ用のスクショ",
    "Parameter を「透明」にしてピンク表示になったウィジェットが写っている、ホーム画面のスクリーンショットを選んでください。"))) return;
  const shot = await pickPhoto();
  if (!shot) return;
  const rects = await findPink(shot);
  if (!rects.length) {
    await notice("ピンクの領域が見つかりません",
      "ピンク表示のウィジェットが写ったスクリーンショットを選んでください。ホーム画面のアイコン表示は「デフォルト」にしてください。");
    return;
  }
  const rect = chooseRect(rects, fam);

  if (!(await confirm("② 背景用のスクショ",
    "ホーム画面を長押ししてアイコンが揺れる状態にし、いちばん右の空白ページで撮ったスクリーンショットを選んでください。"))) return;
  const bg = await pickPhoto();
  if (!bg) return;
  if (bg.size.width !== shot.size.width || bg.size.height !== shot.size.height) {
    await notice("画像のサイズが一致しません", "2 枚とも同じ端末・同じ画面の向きで撮影してください。");
    return;
  }
  saveClearBg(fam, cropImage(bg, rect));
  await notice("透明背景を設定しました",
    "反映まで少し時間がかかることがあります。ウィジェットを動かしたときは、もう一度設定してください。");
}

async function findPink(img) {
  const wv = new WebView();
  await wv.loadHTML("<canvas id='c'></canvas>");
  const b64 = Data.fromPNG(img).toBase64String();
  const minRatio = Device.isPad() ? 0.15 : 0.25;
  const js = scanPink.toString() + `
    const im = new Image();
    im.onload = () => {
      const c = document.getElementById("c");
      c.width = im.width;
      c.height = im.height;
      const ctx = c.getContext("2d");
      ctx.drawImage(im, 0, 0);
      const data = ctx.getImageData(0, 0, im.width, im.height).data;
      completion(JSON.stringify(scanPink(data, im.width, im.height, ${minRatio})));
    };
    im.onerror = () => completion("[]");
    im.src = "data:image/png;base64,${b64}";`;
  try {
    return JSON.parse(await wv.evaluateJavaScript(js, true));
  } catch (e) {
    return [];
  }
}

// RGBA 配列からピンクの長方形（ウィジェット）の位置を返す。WebView 内で実行
function scanPink(d, W, H, minRatio) {
  const pink = (x, y) => {
    const i = (y * W + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
    return r > 200 && b > 200 && g < 120 && Math.abs(r - b) < 50;
  };
  const S = 4, gw = Math.ceil(W / S), gh = Math.ceil(H / S);
  const mask = new Uint8Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      if (pink(Math.min(gx * S, W - 1), Math.min(gy * S, H - 1))) mask[gy * gw + gx] = 1;
    }
  }
  const first = (from, to, test) => {
    const step = from <= to ? 1 : -1;
    for (let v = from; v !== to + step; v += step) if (test(v)) return v;
    return null;
  };
  const median = a => a.slice().sort((p, q) => p - q)[a.length >> 1];
  const out = [], stack = [];
  const take = k => { if (mask[k] === 1) { mask[k] = 2; stack.push(k); } };
  for (let p = 0; p < mask.length; p++) {
    if (mask[p] !== 1) continue;
    let x0 = gw, y0 = gh, x1 = -1, y1 = -1, n = 0;
    take(p);
    while (stack.length) {
      const q = stack.pop(), qx = q % gw, qy = (q - qx) / gw;
      n++;
      if (qx < x0) x0 = qx;
      if (qx > x1) x1 = qx;
      if (qy < y0) y0 = qy;
      if (qy > y1) y1 = qy;
      if (qx > 0) take(q - 1);
      if (qx < gw - 1) take(q + 1);
      if (qy > 0) take(q - gw);
      if (qy < gh - 1) take(q + gw);
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    const minSide = Math.min(W, H) * minRatio;
    if (bw * S < minSide || bh * S < minSide || n < bw * bh * 0.8) continue;
    const lo = v => Math.max(0, v), hx = v => Math.min(W - 1, v), hy = v => Math.min(H - 1, v);
    const ys = [0.3, 0.5, 0.7].map(t => hy(Math.round((y0 + t * bh) * S)));
    const xs = [0.3, 0.5, 0.7].map(t => hx(Math.round((x0 + t * bw) * S)));
    const edge = (lines, from, to, fallback, test) => median(lines.map(l => {
      const v = first(from, to, u => test(u, l));
      return v === null ? fallback : v;
    }));
    const L = edge(ys, lo(x0 * S - S), hx(x0 * S + S), x0 * S, (x, y) => pink(x, y));
    const R = edge(ys, hx(x1 * S + S), lo(x1 * S - S), hx(x1 * S), (x, y) => pink(x, y)) + 1;
    const T = edge(xs, lo(y0 * S - S), hy(y0 * S + S), y0 * S, (y, x) => pink(x, y));
    const B = edge(xs, hy(y1 * S + S), lo(y1 * S - S), hy(y1 * S), (y, x) => pink(x, y)) + 1;
    out.push({ x: L, y: T, w: R - L, h: B - T });
  }
  return out;
}

function chooseRect(rects, family) {
  const wide = family === "medium" || family === "extraLarge";
  let c = rects.filter(r => (r.w / r.h > 1.5) === wide);
  if (!c.length) c = rects;
  c.sort((a, b) => a.w * a.h - b.w * b.h);
  return family === "large" || family === "extraLarge" ? c[c.length - 1] : c[0];
}

function cropImage(img, r) {
  const dc = new DrawContext();
  dc.size = new Size(r.w, r.h);
  dc.respectScreenScale = false;
  dc.opaque = true;
  dc.drawImageAtPoint(img, new Point(-r.x, -r.y));
  return dc.getImage();
}

async function sheet(title, labels) {
  const a = new Alert();
  a.title = title;
  labels.forEach(l => a.addAction(l));
  a.addCancelAction("キャンセル");
  return a.presentSheet();
}

async function confirm(title, message) {
  const a = new Alert();
  a.title = title;
  a.message = message;
  a.addAction("写真を選ぶ");
  a.addCancelAction("キャンセル");
  return (await a.presentAlert()) === 0;
}

async function notice(title, message) {
  const a = new Alert();
  a.title = title;
  a.message = message;
  a.addAction("OK");
  await a.presentAlert();
}

async function pickPhoto() {
  try {
    return await Photos.fromLibrary();
  } catch (e) {
    return null;
  }
}

// ============================================================
// アプリ内プレビュー
// ============================================================
async function chooseAction() {
  const opts = [["カウントダウンを編集", "edit"], ["表示する内容を選ぶ", "show"], ["小", "small"], ["中", "medium"], ["大", "large"]];
  if (Device.isPad()) opts.push(["特大", "extraLarge"]);
  opts.push(["ロック画面（長方形）", "accessoryRectangular"], ["リマインダーから読む", "reminders"], ["透明背景を設定", "setup-clear"]);
  const i = await sheet("プレビュー・設定", opts.map(o => o[0]));
  return i >= 0 ? opts[i][1] : null;
}

async function preview(w, family) {
  const fn = {
    small: "presentSmall", medium: "presentMedium", large: "presentLarge",
    extraLarge: "presentExtraLarge",
    accessoryRectangular: "presentAccessoryRectangular",
    accessoryCircular: "presentAccessoryCircular",
    accessoryInline: "presentAccessoryInline",
  }[family];
  if (fn && typeof w[fn] === "function") await w[fn]();
  else await w.presentMedium();
}

// ============================================================
// 実行（ファイルの最後に置くこと）
// ============================================================
// DASHBOARD（特大に複数並べるスクリプト）から読み込まれたときは、描画だけを貸して自分では表示しない
if (typeof __DASH__ !== "undefined") {
  __DASH__.makeWidget = makeWidget;
} else {
  const FROM_SHORTCUT = args.shortcutParameter !== null && args.shortcutParameter !== undefined;
  const family = FROM_SHORTCUT ? "flagged" : config.widgetFamily || (config.runsInApp ? await chooseAction() : "medium");
  if (family === "flagged") {
    Script.setShortcutOutput("フラグ付き " + saveFlagged(args.shortcutParameter) + " 件を保存しました");
  } else if (family === "edit") {
    await editItems();
  } else if (family === "show") {
    await showMenu();
  } else if (family === "reminders") {
    await editReminderSettings();
  } else if (family === "setup-clear") {
    await setupClear();
  } else if (family) {
    const widget = await makeWidget(family);
    if (config.runsInApp) await preview(widget, family);
    else Script.setWidget(widget);
  }
  Script.complete();
}
