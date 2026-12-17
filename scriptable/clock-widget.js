// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: clock;

/* ============================================================
   CLOCK ― Nothing 白基調 時計ウィジェット
   ------------------------------------------------------------
   時刻（秒まで）・日付・1 日の 24 時間・世界時計を表示します
   （Scriptable 用）。タップで iOS の時計アプリを開きます。

   時刻の進み方
     iOS で自動的に進むのは「タイマー表示」だけなので、午前 0 時からの
     経過時間を表示して時計にしています。そのため秒は常に表示されます。
     0 時台は「24:30:15」のように表示します。

   対応サイズ
     ホーム画面：小 / 中 / 大 / 特大（iPad）
     ロック画面：長方形（世界時計）/ 円形（2 都市目）/ インライン（時差）

   ウィジェット設定の「Parameter」（任意・カンマ区切り）
     ロンドン,パリ … 表示する都市（下の CITIES にある名前）
     dark          … 暗色テーマ（文字が白。暗い壁紙向け）
     クリア      … ホーム画面の表示を「クリア」にしたとき用（薄い部分を濃く・文字を太く・画像を白に）
     日付なし     … 大・特大の上の日付（12.02 WED など）を出さない
     透明          … 背景を透明に（設定方法は TODAY / TOMORROW と同じ）
     例）透明,ニューヨーク

   アプリ内で ▶ 実行すると、サイズを選んでプレビューできます。
   ============================================================ */

// ---------- 設定 ----------
const CONFIG = {
  theme: "auto",                                      // "auto"（iOS のライト・ダークに合わせる・既定）/ "light"（いつも白）/ "dark"（いつも黒）
  home: "TOKYO",                                      // この端末の時刻につける名前
  cities: ["ロンドン", "東京"],                        // 世界時計（CITIES の名前か { label, tz }）
  open: "alarm",                                      // タップで開く画面：alarm / worldclock / timer / stopwatch
};
const DIR = "clock";   // 透明背景の保存先フォルダ

// 都市名 → [表示名, タイムゾーン]
const CITIES = {
  "東京": ["TOKYO", "Asia/Tokyo"], "ソウル": ["SEOUL", "Asia/Seoul"], "上海": ["SHANGHAI", "Asia/Shanghai"],
  "台北": ["TAIPEI", "Asia/Taipei"], "香港": ["HONG KONG", "Asia/Hong_Kong"], "シンガポール": ["SINGAPORE", "Asia/Singapore"],
  "バンコク": ["BANGKOK", "Asia/Bangkok"], "デリー": ["DELHI", "Asia/Kolkata"], "ドバイ": ["DUBAI", "Asia/Dubai"],
  "ロンドン": ["LONDON", "Europe/London"], "パリ": ["PARIS", "Europe/Paris"], "ベルリン": ["BERLIN", "Europe/Berlin"],
  "ニューヨーク": ["NEW YORK", "America/New_York"], "シカゴ": ["CHICAGO", "America/Chicago"],
  "ロサンゼルス": ["LOS ANGELES", "America/Los_Angeles"], "ホノルル": ["HONOLULU", "Pacific/Honolulu"],
  "シドニー": ["SYDNEY", "Australia/Sydney"], "オークランド": ["AUCKLAND", "Pacific/Auckland"],
};

// ---------- パラメータ ----------
const PARAMS = String(args.widgetParameter || "")
  .split(/[,、]/).map(s => s.trim()).filter(Boolean);
const THEME = PARAMS.map(p => p.toLowerCase()).find(p => p === "dark" || p === "light") || CONFIG.theme;
const CLEAR = PARAMS.some(p => /^(透明|clear)$/i.test(p));
const NO_DATE = PARAMS.some(p => /^(日付なし|nodate)$/i.test(p));   // 大・特大の日付の見出しを出さない（2026-12-02 ユーザー依頼）
const ZONES = (() => {
  const pick = PARAMS.filter(p => CITIES[p]);
  return (pick.length ? pick : CONFIG.cities).map(c => {
    if (typeof c === "string") return CITIES[c] ? { label: CITIES[c][0], tz: CITIES[c][1] } : null;
    return c && c.tz ? { label: String(c.label || c.tz).toUpperCase(), tz: c.tz } : null;
  }).filter(z => z && validZone(z.tz));
})();
const OPEN = "clock-" + ({ alarm: 1, worldclock: 1, timer: 1, stopwatch: 1 }[CONFIG.open] ? CONFIG.open : "alarm") + "://";
// 中・大・特大は場所ごとに開く画面を分ける（小・ロック画面は OPEN だけ）
const TAP = { time: "clock-alarm://", hours: "clock-timer://", world: "clock-worldclock://" };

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
// 薄字・罫線・消灯ドットを濃く、文字を 1 段太く、強調（赤）は文字色に。画像は明るさで描かれるので白にする（imgColor）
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
  return Object.assign({}, base, { faint: new Color(ink, 0.85), line: new Color(ink, 0.5), ghost: new Color(ink, 0.3), accent: new Color(ink) });
})();

// クリア表示では画像（ドット・線画）は明るさで描かれ、暗い色は消えてしまう。画像の色だけ白に置き換える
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

const WEEK = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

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

  const now = new Date();
  w.url = OPEN;
  w.refreshAfterDate = nextRefresh(now);

  switch (family) {
    case "small": buildSmall(w, now); break;
    case "large": buildLarge(w, now); break;
    case "extraLarge": buildExtraLarge(w, now); break;
    case "accessoryRectangular": buildRect(w, now); break;
    case "accessoryCircular": buildCircular(w, now); break;
    case "accessoryInline": buildInline(w, now); break;
    default: buildMedium(w, now);
  }
  return w;
}

// ---------- 小：曜日・日付／時刻／2 都市目／24 時間の点（12×2） ----------
function buildSmall(w, now) {
  const pad = [14, 14, 12, 14];
  w.setPadding(pad[0], pad[1], pad[2], pad[3]);
  const cw = widgetBox("small").w - pad[1] - pad[3];
  leftLine(w, r => addText(r, WEEK[now.getDay()] + " " + md(now), mono(10.5), P.dim));
  w.addSpacer(6);
  leftLine(w, r => addClock(r, now, null, mono(26, "semibold"), P.ink));
  const z = ZONES[0];
  if (z) {
    w.addSpacer(2);
    const c = hstack(w);
    c.centerAlignContent();
    addText(c, short(z.label), mono(10.5, "semibold"), P.dim);
    hgap(c, 6);
    addClock(c, now, z.tz, mono(10.5), P.dim);
    c.addSpacer();
  }
  w.addSpacer();
  leftLine(w, r => addDotGrid(r, hourStates(now), 12, Math.min(11, cw / 12)));
}

// ---------- 中（PDF「05 — CLOCK · M」）：左に「THU 12.17」・時刻（タイマー表示）・世界時計 1 都市、右に 24 時間の点（6×4） ----------
// 時刻は 1 分ごとには描き直せないので、ドットではなく iOS のタイマー表示（秒まで動く。PDF のルール 06）
function buildMedium(w, now) {
  const pad = [14, 16, 12, 16];
  w.setPadding(pad[0], pad[1], pad[2], pad[3]);
  const cw = widgetBox("medium").w - pad[1] - pad[3];
  const pitch = 17, gridW = 6 * pitch;
  const main = hstack(w);
  main.centerAlignContent();
  const left = vstack(main);
  left.size = new Size(Math.floor(cw - gridW - 14), 0);
  left.url = TAP.time;
  if (!NO_DATE) leftLine(left, r => addText(r, WEEK[now.getDay()] + " " + md(now), mono(11), P.dim));
  left.addSpacer(8);
  leftLine(left, r => addClock(r, now, null, mono(34, "semibold"), P.ink));
  left.addSpacer(8);
  const z = ZONES[0];
  const bt = hstack(left);
  bt.centerAlignContent();
  bt.url = TAP.world;
  if (z) {
    addText(bt, short(z.label), mono(11, "semibold"), P.ink);
    hgap(bt, 6);
    addText(bt, diffLabel(now, z.tz), mono(11), P.dim);
    hgap(bt, 8);
    addClock(bt, now, z.tz, mono(11), P.dim);
  } else {
    addText(bt, CONFIG.home, mono(11, "semibold"), P.ink);
    bt.addSpacer();
  }
  hgap(main, 14);
  const grid = vstack(main);
  grid.url = TAP.hours;
  addDotGrid(grid, hourStates(now), 6, pitch);
}

// ---------- 大：日付の見出し → 時刻（タイマー表示）と 24 時間の点（6×4）→ 世界時計 ----------
function buildLarge(w, now) {
  const pad = [16, 18, 14, 18];
  w.setPadding(pad[0], pad[1], pad[2], pad[3]);
  const cw = widgetBox("large").w - pad[1] - pad[3];
  largeTop(w, now, cw, 15);
  w.addSpacer(14);
  addDashRule(w, cw);
  w.addSpacer(12);
  worldSection(w, now, 3);
  w.addSpacer();
}

// ---------- 特大（iPad）：左に日付・時刻・24 時間｜右に世界時計 ----------
function buildExtraLarge(w, now) {
  const pad = [18, 18, 16, 18];
  w.setPadding(pad[0], pad[1], pad[2], pad[3]);
  const box = widgetBox("extraLarge"), colW = Math.floor((box.w - pad[1] - pad[3] - 14 * 2 - 2) / 2);
  const main = hstack(w);
  main.topAlignContent();
  main.spacing = 14;
  const left = vstack(main);
  left.size = new Size(colW, 0);
  largeTop(left, now, colW, 16);
  left.addSpacer();
  addDashRuleV(main, box.h - pad[0] - pad[2] - 8);
  const right = vstack(main);
  right.size = new Size(colW, 0);
  worldSection(right, now, 6);
  right.addSpacer();
}

// 日付の見出し（ドット MM.DD・曜日・ふだんの場所）→ 時刻（タイマー表示）と 24 時間の点（6×4）
function largeTop(parent0, now, cw, pitch) {
  const parent = vstack(parent0);
  if (!NO_DATE) {
    const h = hstack(parent);
    h.topAlignContent();
    addDots(h, md(now), 26, P.ink);
    h.addSpacer();
    const r = vstack(h);
    r.size = new Size(0, 26);
    rightLine(r, x => addText(x, WEEK[now.getDay()], mono(11.5, "semibold"), P.ink));
    r.addSpacer();
    rightLine(r, x => addText(x, CONFIG.home, mono(10.5), P.dim));
    parent.addSpacer(10);
    addDashRule(parent, cw);
    parent.addSpacer(14);
  }
  pitch = Math.min(pitch, Math.floor((cw - 150) / 6 * 10) / 10);
  const row = hstack(parent);
  row.centerAlignContent();
  const t = vstack(row);
  t.size = new Size(Math.floor(cw - 6 * pitch - 12), 0);
  t.url = TAP.time;
  leftLine(t, r => addClock(r, now, null, mono(cw < 300 ? 32 : 40, "semibold"), P.ink));
  t.addSpacer(4);
  leftLine(t, r => addText(r, "24H  " + pad2(now.getHours()) + ":00–", mono(10.5), P.dim));
  hgap(row, 12);
  const g = vstack(row);
  g.url = TAP.hours;
  addDotGrid(g, hourStates(now), 6, pitch);
}

// 見出し「WORLD」＋都市ごとに「名前 時差 …… 時刻」
function worldSection(parent0, now, max) {
  const parent = vstack(parent0);
  parent.url = TAP.world;
  leftLine(parent, r => addText(r, "WORLD", mono(10.5), P.dim));
  parent.addSpacer(8);
  const box = vstack(parent);
  box.spacing = 7;
  if (!ZONES.length) {
    addText(box, "都市が設定されていません", sys(12), P.dim);
    return;
  }
  ZONES.slice(0, max).forEach(z => {
    const row = hstack(box);
    row.centerAlignContent();
    addText(row, z.label, mono(11.5, "semibold"), P.ink).minimumScaleFactor = 0.7;
    hgap(row, 8);
    addText(row, diffLabel(now, z.tz), mono(11), P.dim);
    row.addSpacer();
    addClock(row, now, z.tz, mono(16, "semibold"), P.ink, "right");
  });
}

// ---------- ロック画面：長方形（世界時計 3 行） ----------
function buildRect(w, now) {
  w.addAccessoryWidgetBackground = false;
  const box = vstack(w);
  box.spacing = 1;
  const rows = ZONES.slice(0, 3);
  if (!rows.length) {
    addText(box, "都市が未設定", sys(13, "medium"));
    return;
  }
  rows.forEach(z => {
    const s = hstack(box);
    s.centerAlignContent();
    s.spacing = 4;
    const n = hstack(s);
    n.size = new Size(66, 0);
    addText(n, short(z.label), mono(12, "semibold")).minimumScaleFactor = 0.7;
    n.addSpacer();
    addClock(s, now, z.tz, mono(13, "medium"), null);
    s.addSpacer();
  });
}

// ---------- ロック画面：円形（2 都市目の時刻） ----------
function buildCircular(w, now) {
  w.addAccessoryWidgetBackground = true;
  const z = ZONES[0];
  centerLine(w, z ? short(z.label) : CONFIG.home, sys(10, "semibold")).minimumScaleFactor = 0.7;
  w.addSpacer(1);
  const s = hstack(w);
  s.addSpacer();
  addClock(s, now, z ? z.tz : null, mono(13, "semibold"), null, "center").minimumScaleFactor = 0.5;
  s.addSpacer();
}

// ---------- ロック画面：インライン（時差。時刻は進まないため出さない） ----------
function buildInline(w, now) {
  const s = ZONES.slice(0, 2).map(z => z.label + " " + diffLabel(now, z.tz)).join(" ・ ") || CONFIG.home;
  addText(w, s, sys(12, "medium"));
}

// ============================================================
// 時刻
// ============================================================
// 自動で進む時刻：その場所の午前 0 時からの経過時間をタイマー表示する（0 時台は「24:」）
// タイマー表示は横幅いっぱいに広がるので、揃え（left / center / right）を必ず指定する
function addClock(parent, now, tz, font, color, align) {
  const t = wall(now, tz);
  let ms = ((t.h * 60 + t.m) * 60 + t.s) * 1000 + now.getMilliseconds();
  if (t.h === 0) ms += 24 * 3600 * 1000;
  const d = parent.addDate(new Date(now.getTime() - ms));
  d.applyTimerStyle();
  d.font = font;
  if (color) d.textColor = color;
  d.lineLimit = 1;
  d.minimumScaleFactor = 0.7;
  if (align === "right") d.rightAlignText();
  else if (align === "center") d.centerAlignText();
  else d.leftAlignText();
  return d;
}

// その場所の年月日・時分秒（tz なし = この端末）
function wall(now, tz) {
  if (!tz) {
    return { y: now.getFullYear(), mo: now.getMonth() + 1, d: now.getDate(), h: now.getHours(), m: now.getMinutes(), s: now.getSeconds() };
  }
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric", second: "numeric",
  });
  const v = {};
  f.formatToParts(now).forEach(p => { v[p.type] = +p.value; });
  return { y: v.year, mo: v.month, d: v.day, h: v.hour % 24, m: v.minute, s: v.second };
}

function validZone(tz) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch (e) {
    return false;
  }
}

// この端末との時差（例 -8H / +5.5H / ±0H）
function diffLabel(now, tz) {
  const a = wall(now, tz), b = wall(now, null);
  const diff = (Date.UTC(a.y, a.mo - 1, a.d, a.h, a.m) - Date.UTC(b.y, b.mo - 1, b.d, b.h, b.m)) / 3600000;
  const n = Math.round(diff * 4) / 4;
  return (n > 0 ? "+" : n < 0 ? "-" : "±") + Math.abs(n) + "H";
}

// 狭い場所用の略称
const SHORT = { "LOS ANGELES": "LA", "NEW YORK": "NYC", "HONG KONG": "HKG", "SINGAPORE": "SIN", "SHANGHAI": "SHA", "HONOLULU": "HNL", "AUCKLAND": "AKL" };
function short(label) { return label.length > 8 ? SHORT[label] || label.slice(0, 3) : label; }

// 24 個の点：過ぎた時間＝黒・今の時間＝赤い輪・これから＝薄いグレー（PDF のルール 04）
function hourStates(now) {
  const h = now.getHours();
  return Array.from({ length: 24 }, (_, i) => (i < h ? 1 : i === h ? "R" : 0));
}



// 1 時間ごとに更新（赤い点と日付のため。時差が 30 分単位の都市があれば 30 分ごと）
function nextRefresh(now) {
  const half = ZONES.some(z => wall(now, z.tz).m !== now.getMinutes());
  const step = (half ? 30 : 60) * 60 * 1000;
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours()).getTime();
  let t = base;
  while (t <= now.getTime()) t += step;
  return new Date(t + 2000);
}

// ============================================================
// 描画・小道具
// ============================================================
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

// 点の列：1=点灯 / 0=消灯 / "a"=赤 / "r"=輪 / "R"=赤い輪
// DASHBOARD の狭い列（3 分割の 1/3 など）では、点の列が横にはみ出さないよう間隔を詰める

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
  const opts = [["小", "small"], ["中", "medium"], ["大", "large"]];
  if (Device.isPad()) opts.push(["特大", "extraLarge"]);
  opts.push(["ロック画面（長方形）", "accessoryRectangular"], ["透明背景を設定", "setup-clear"]);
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
  const family = config.widgetFamily || (config.runsInApp ? await chooseAction() : "medium");
  if (family === "setup-clear") {
    await setupClear();
  } else if (family) {
    const widget = await makeWidget(family);
    if (config.runsInApp) await preview(widget, family);
    else Script.setWidget(widget);
  }
  Script.complete();
}
