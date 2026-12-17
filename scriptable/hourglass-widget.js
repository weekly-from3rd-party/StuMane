// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: hourglass-half;

/* ============================================================
   HOURGLASS ― iOS のタイマーと連動する砂時計（Scriptable 用）
   ------------------------------------------------------------
   ショートカット「砂時計」から、iOS の時計アプリのタイマーと同時に
   開始します。上の砂が減って下に積もり、横に残り時間が出ます。

   しくみ
     ショートカット → このスクリプト（開始・終了時刻を記録し、分を返す）
                  → 時計アプリの「タイマーを開始」（返した分で開始）
     ※ Scriptable は時計アプリのタイマーを読めないので、時計アプリ側で
        止めたり変えたりしてもウィジェットには伝わりません。止めるときは
        ショートカットで「停止」も選んでください。

   ショートカットに渡す値（Run Script の Parameter）。開始したときだけ「分」を返す
     6:00    … 次の 6:00 まで（「7:30」など、ほかの時刻でも可）
     25      … 25 分
     停止    … 記録を消す（時計アプリのタイマーは自分で止める）

   ショートカットの作り方は scriptable/HOURGLASS.md を見てください。

   対応サイズ
     ロック画面：長方形 / 円形 / インライン
     ホーム画面：小 / 中 / 大

   ウィジェット設定の「Parameter」（任意・カンマ区切り）
     左 / 右 … 砂時計と残り時間（30 分刻みのドット数字）を 90 度回す（長方形・小）
     だけ    … 縦長の砂時計だけを枠いっぱいに横倒しで描く（寝た姿勢で見ると縦長。向きは 左 / 右 で）
     dark    … ホーム画面で暗色
     クリア      … ホーム画面の表示を「クリア」にしたとき用（薄い部分を濃く・文字を太く・画像を白に）
     日付なし     … 中・大の日付（12.02 WED）を出さない
   ============================================================ */

// ---------- 設定 ----------
const CONFIG = {
  theme: "auto",          // "auto"（iOS のライト・ダークに合わせる・既定）/ "light"（いつも白）/ "dark"（いつも黒）。ホーム画面のときだけ
  shortcut: "砂時計",      // タップで開くショートカットの名前
};
const DIR = "hourglass";   // 記録の保存先フォルダ（iCloud）

// ---------- パラメータ ----------
const PARAMS = String(args.widgetParameter || "")
  .split(/[,、]/).map(s => s.trim()).filter(Boolean);
const THEME = PARAMS.map(p => p.toLowerCase()).find(p => p === "dark" || p === "light") || CONFIG.theme;
// 「だけ」：砂時計だけを枠いっぱいに横倒しで描く（向きの指定がなければ左）
let ONLY = false, TURN = null;
function applyParams(list) {
  ONLY = list.some(p => /^(だけ|only)$/i.test(p));
  TURN = list.some(p => /^(右|right)$/i.test(p)) ? "right" : list.some(p => /^(左|left)$/i.test(p)) || ONLY ? "left" : null;
}
applyParams(PARAMS);
// 中・大の日付（2026-12-02 ユーザー依頼「砂時計も日付を出す・出さないを選べるように」）。「日付なし」で出さない
const NO_DATE = PARAMS.some(p => /^(日付なし|nodate)$/i.test(p));
const WEEK = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

// ---------- 色（NOTHING.SYSTEM V2：白・インク・赤 1 つ。2026-12-17 ユーザー依頼「このデザインで新調」） ----------
const PALETTES = {
  light: {
    bg: new Color("#ffffff"), ink: new Color("#111111"), dim: new Color("#666666"),
    faint: new Color("#999999"), line: new Color("#dddddd"), ghost: new Color("#e4e4e4"), accent: new Color("#d71921"),
  },
  dark: {
    bg: new Color("#0f0f0f"), ink: new Color("#f2f2f2"), dim: new Color("#9a9a9a"),
    faint: new Color("#6e6e6e"), line: new Color("#3a3a3a"), ghost: new Color("#2a2a2a"), accent: new Color("#d71921"),
  },
};
// Parameter「クリア」：iOS のホーム画面「クリア」表示向け。色が消えて不透明度だけで描かれるので、
// 薄字・罫線・消灯ドットを濃く、文字を 1 段太く、強調（赤）は文字色に。画像は明るさで描かれるので白にする（imgColor）
const GLASS = PARAMS.some(p => /^(クリア|glass)$/i.test(p));
// 明暗の自動切り替え（2026-12-17 ユーザー依頼「ダークモードにしたら黒基調に変わるように」）。
// Parameter に dark・light が無ければ、iOS のライト・ダークに合わせて白・黒が切り替わる（Color.dynamic）。
// クリア・ロック画面は今まで通り固定の色
const AUTO = THEME === "auto" && !GLASS && !/^accessory/.test(String(config.widgetFamily || ""));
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

// 砂時計の色：枠・砂・落ちている砂粒・空き。ロック画面は iOS が単色で塗るので白の濃淡。
// V2（PDF「08 — HOURGLASS · S」）：ホーム画面は枠を描かず、中（空き＝薄いグレー・砂＝黒・落ちている砂粒＝赤）だけ
const SAND = {
  home: { frame: null, sand: P.ink, grain: P.accent, empty: P.ghost, text: P.ink },
  lock: { frame: new Color("#ffffff", 0.55), sand: Color.white(), grain: Color.white(), empty: new Color("#ffffff", 0.14), text: Color.white() },
};

// 砂時計の形：各段の中の幅（砂が入るマス）。0 の段は枠、真ん中の段がくびれ。横は 9 ドット
const shape = W => ({ W, neck: (W.length - 1) / 2, cap: W.slice(1, (W.length - 1) / 2).reduce((a, b) => a + b, 0) });
const HG = shape([0, 7, 7, 5, 5, 3, 1, 1, 1, 3, 5, 5, 7, 7, 0]);                                  // 9×15（上下 28 粒）
const HG_TALL = shape([0, 7, 7, 7, 5, 5, 3, 3, 1, 1, 1, 1, 1, 3, 3, 5, 5, 7, 7, 7, 0]);           // 9×21（「だけ」用・上下 39 粒）

// 5×7 のドット文字（V2：四角いドット。数字は PDF の形。「.」は 2×2 の四角・2026-12-17 ユーザー指定）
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
  ".": ["0000", "0000", "0000", "0000", "0000", "0110", "0110"],
};

// ============================================================
// ウィジェット本体
// ============================================================
async function makeWidget(family, sample) {
  const now = new Date();
  let S = stateAt(await loadState(), now);
  // アプリ内プレビューで止まっているときは、見本（6 時間のうち 2 時間たった状態）で見せる
  if (sample && S.mode === "idle") {
    S = stateAt({ start: new Date(now.getTime() - 2 * 3600000), end: new Date(now.getTime() + 4 * 3600000), label: "見本" }, now);
  }
  const w = new ListWidget();
  w.url = "shortcuts://run-shortcut?name=" + encodeURIComponent(CONFIG.shortcut);
  w.refreshAfterDate = nextRefresh(S, now);
  const lock = family.indexOf("accessory") === 0;
  if (!lock) w.backgroundColor = P.bg;

  if (family === "accessoryInline") {
    addText(w, S.mode === "run" ? "砂時計 " + hm(S.end) + " まで" : S.mode === "done" ? "砂時計 " + hm(S.end) + " 終了" : "砂時計 待機中", Font.mediumSystemFont(12));
    return w;
  }
  if (family === "accessoryCircular") {
    w.addAccessoryWidgetBackground = true;
    centered(w, image(S, null, new Size(60, 60), 3.6, SAND.lock, false));
    return w;
  }
  if (family === "accessoryRectangular") {
    if (TURN) return tiltedWidget(w, S, new Size(150, 62), SAND.lock);
    const row = hstack(w);
    row.centerAlignContent();
    addImage(row, image(S, null, null, 4, SAND.lock));   // 高さ 60pt（小さい機種の枠 64pt に収める）
    row.addSpacer(10);
    const col = vstack(row);
    col.spacing = 1;
    textLines(col, S, now, { label: 12, time: 17, sub: 11 }, null);
    row.addSpacer();
    return w;
  }
  if (family === "small") {
    w.setPadding(14, 14, 12, 14);
    if (TURN) return tiltedWidget(w, S, new Size(120, 120), SAND.home);
    // PDF「08 — HOURGLASS · S」：左に砂時計、右に残り時間・LEFT・赤い「/全体」。残り時間は動くのでタイマー表示（PDF のルール 06）
    const row = hstack(w);
    row.centerAlignContent();
    addImage(row, image(S, null, null, 7.6, SAND.home));
    hgap(row, 10);
    const col = vstack(row);
    col.size = new Size(Math.floor(widgetBox("small").w - 28 - 9 * 7.6 - 10), 0);
    leftLine(col, r => addText(r, title(S), mono(10.5, "semibold"), P.dim).minimumScaleFactor = 0.7);
    col.addSpacer(6);
    leftLine(col, r => bigTime(r, S, mono(18, "semibold"), "left", P.ink));   // 色を決めておく（無いと iOS の既定の色になる）
    col.addSpacer(4);
    leftLine(col, r => addText(r, S.mode === "run" ? "LEFT" : S.mode === "done" ? "DONE" : "READY", mono(10.5), P.dim));
    if (S.mode !== "idle") {
      col.addSpacer(4);
      leftLine(col, r => addText(r, "/" + total(S), mono(13, "semibold"), P.accent));
    }
    row.addSpacer();
    return w;
  }
  // 中・大：左に大きな砂時計、右に文字。大は上に日付の行、中は右の列のいちばん上に日付
  const big = family === "large";
  w.setPadding(big ? 18 : 12, big ? 18 : 14, big ? 16 : 11, big ? 18 : 14);
  if (big && !NO_DATE) {
    const d = hstack(w);
    d.centerAlignContent();
    addText(d, md(now), mono(15, "semibold"), P.ink);
    d.addSpacer(8);
    addText(d, WEEK[now.getDay()], mono(11, "semibold"), P.dim);
    d.addSpacer();
    w.addSpacer(10);
  }
  const row = hstack(w);
  row.topAlignContent();
  addImage(row, image(S, null, null, big ? 12 : 7.4, SAND.home));
  row.addSpacer(16);
  const col = vstack(row);
  if (!big && !NO_DATE) {
    addText(col, md(now) + " " + WEEK[now.getDay()], mono(10.5, "semibold"), P.dim);
    col.addSpacer(2);
  }
  textLines(col, S, now, { label: big ? 15 : 13, time: big ? 34 : 30, sub: big ? 12 : 11 }, P);
  col.addSpacer();
  const left = hstack(col);
  left.centerAlignContent();
  addText(left, "LEFT", mono(10, "semibold"), P.dim);
  hgap(left, 6);
  addText(left, Math.round(S.frac * 100) + "%", mono(12.5, "semibold"), P.ink);
  if (S.mode !== "idle") {
    hgap(left, 10);
    addText(left, "/" + total(S), mono(12.5, "semibold"), P.accent);
  }
  row.addSpacer();
  if (big) w.addSpacer();
  return w;
}

// 見出し・残り時間・時刻の 3 行
function textLines(col, S, now, size, colors) {
  const c = colors || { ink: null, dim: null };
  addText(col, title(S), Font.semiboldSystemFont(size.label), c.ink);
  col.addSpacer(colors ? 4 : 0);
  const t = hstack(col);
  bigTime(t, S, mono(size.time, "semibold"), "left", c.ink);
  t.addSpacer();
  col.addSpacer(colors ? 4 : 0);
  const sub = S.mode === "run" ? (colors ? hm(S.start) + " → " + hm(S.end) : "→ " + hm(S.end))
    : S.mode === "done" ? hm(S.end) + " に終了" : "タップで開始";
  addText(col, sub, colors ? mono(size.sub) : mono(size.sub, "medium"), c.dim);
}

// 残り時間：動いている間は iOS のタイマー表示（秒まで自動で進む）
function bigTime(parent, S, font, align, color) {
  if (S.mode !== "run") {
    const t = addText(parent, S.mode === "done" ? "0:00:00" : "--:--:--", font, color || null);
    t.minimumScaleFactor = 0.6;
    return t;
  }
  const d = parent.addDate(S.end);
  d.applyTimerStyle();
  d.font = font;
  if (color) d.textColor = color;
  d.lineLimit = 1;
  d.minimumScaleFactor = 0.6;
  if (align === "center") d.centerAlignText();
  else d.leftAlignText();
  return d;
}

// 全体の長さ：「25」（分）／2 時間以上は「6H」
function total(S) {
  const min = Math.round((S.end - S.start) / 60000);
  return min >= 120 ? (Math.round(min / 30) / 2) + "H" : String(min);
}

function title(S) {
  return S.mode === "idle" ? "READY" : S.mode === "done" ? "DONE" : S.label;
}

// 90 度回した表示：砂時計の下に、残り時間を 30 分刻みのドット数字で（「だけ」は縦長の砂時計だけを枠いっぱいに）
function tiltedWidget(w, S, frame, colors) {
  if (ONLY) {
    centered(w, image(S, "", frame, 0, colors, true, HG_TALL));
    return w;
  }
  const left = Math.round(S.frac * S.hours * 2) / 2;
  const label = S.mode === "run" ? (left % 1 ? Math.floor(left) + ".5" : String(left)) : S.mode === "done" ? "0" : "";
  centered(w, image(S, label, frame, 0, colors, true));
  return w;
}

// ============================================================
// 砂時計を描く
// ============================================================
// label があれば、寝た姿勢から見て砂時計の下にドット数字を置き、全体を 90 度回す
function image(S, label, frame, pitch, colors, tilted, form) {
  const H = form || HG, rows = H.W.length;
  const marks = [];   // 寝た姿勢の座標でのドット { x, y, d, color }
  let vw, vh, p;
  if (tilted) {
    vw = frame.height; vh = frame.width;
    const cols = label ? lineCols(label) : 0;
    p = Math.min(vw / 9, (vh * (label ? 0.62 : 0.97)) / rows);
    const q = label ? Math.min(vw / cols, (vh - rows * p - p) / 7) : 0;
    const total = rows * p + (label ? p + 7 * q : 0);
    const y0 = (vh - total) / 2;
    hourglassMarks(marks, (vw - 9 * p) / 2, y0, p, S.frac, S.mode === "run", colors, H);
    if (label) textMarks(marks, label, (vw - cols * q) / 2, y0 + rows * p + p, q, colors);
  } else {
    p = pitch;
    vw = 9 * p; vh = rows * p;
    hourglassMarks(marks, 0, 0, p, S.frac, S.mode === "run", colors, H);
  }
  const size = tilted ? frame : frame || new Size(vw, vh);
  const ox = tilted ? 0 : (size.width - vw) / 2, oy = tilted ? 0 : (size.height - vh) / 2;
  const cv = canvas(size);   // 明暗の自動（AUTO）では、落ちている砂粒（赤）だけ別の画像に
  marks.forEach(m => {
    let x = m.x + ox, y = m.y + oy;
    if (tilted) {
      // 寝た姿勢の (u, v) → 左 90 度：(v, 高さ−u)／右 90 度：(幅−v, u)
      const u = m.x, v = m.y;
      x = TURN === "right" ? size.width - v : v;
      y = TURN === "right" ? u : size.height - u;
    }
    const dc = cv.fill(m.color);
    if (m.sq) dc.fillRect(new Rect(x - m.d / 2, y - m.d / 2, m.d, m.d));   // ドット数字は四角（V2）
    else dc.fillEllipse(new Rect(x - m.d / 2, y - m.d / 2, m.d, m.d));
  });
  return cv;
}

// 砂時計のドット。上の砂は くびれ側から、下の砂は 底から 中央寄りに詰める
function hourglassMarks(marks, x0, y0, p, frac, running, colors, H) {
  const last = H.W.length - 1, n = H.neck;
  const up = Math.round(H.cap * frac), down = H.cap - up;
  const range = (a, b) => Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => a + (b > a ? i : -i));
  const upSet = fillCells(range(n - 1, 1), up, H.W), downSet = fillCells(range(last - 1, n + 1), down, H.W);
  for (let r = 0; r <= last; r++) {
    for (let c = 0; c < 9; c++) {
      const w = H.W[r], off = Math.abs(c - 4);
      let color = null;
      if (r === 0 || r === last) color = colors.frame;
      else if (r === n && c === 4) color = running && up > 0 ? colors.grain : colors.empty;   // 落ちている砂粒
      else if (w && off <= (w - 1) / 2) color = upSet.has(r + "," + c) || downSet.has(r + "," + c) ? colors.sand : colors.empty;
      else if (off === (w + 1) / 2) color = colors.frame;
      if (color) marks.push({ x: x0 + (c + 0.5) * p, y: y0 + (r + 0.5) * p, d: p * 0.8, color });
    }
  }
}

function fillCells(rows, n, W) {
  const set = new Set();
  for (const r of rows) {
    const w = W[r];
    const cs = Array.from({ length: w }, (_, i) => 4 - (w - 1) / 2 + i).sort((a, b) => Math.abs(a - 4) - Math.abs(b - 4));
    for (const c of cs) {
      if (n-- <= 0) return set;
      set.add(r + "," + c);
    }
  }
  return set;
}

// ドット数字（V2：四角い点・消えている点は描かない）
function textMarks(marks, text, x0, y0, q, colors) {
  let x = x0;
  text.split("").forEach((ch, i) => {
    const g = GLYPHS[ch] || GLYPHS["0"];
    if (i) x += q;
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < g[0].length; c++) {
        if (g[r][c] === "1") marks.push({ x: x + (c + 0.5) * q, y: y0 + (r + 0.5) * q, d: q * 0.86, color: colors.text, sq: true });
      }
    }
    x += g[0].length * q;
  });
}

function lineCols(t) {
  return t.split("").reduce((n, c, i) => n + (GLYPHS[c] || GLYPHS["0"])[0].length + (i ? 1 : 0), 0);
}

// ============================================================
// 記録（iCloud の hourglass/state.json = { start, end, label }）
// ============================================================
function store() {
  try {
    return FileManager.iCloud();
  } catch (e) {
    return FileManager.local();
  }
}

function statePath(fm) {
  return fm.joinPath(fm.joinPath(fm.documentsDirectory(), DIR), "state.json");
}

async function loadState() {
  const fm = store();
  const p = statePath(fm);
  if (!fm.fileExists(p)) return null;
  try {
    await fm.downloadFileFromiCloud(p);
    const s = JSON.parse(fm.readString(p));
    return s && s.start && s.end ? { start: new Date(s.start), end: new Date(s.end), label: String(s.label || "") } : null;
  } catch (e) {
    return null;
  }
}

function saveState(s) {
  const fm = store();
  const dir = fm.joinPath(fm.documentsDirectory(), DIR);
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
  fm.writeString(statePath(fm), JSON.stringify(s ? { start: s.start.getTime(), end: s.end.getTime(), label: s.label } : {}));
}

// 今の状態：run（動いている）/ done（終わって 12 時間以内）/ idle
function stateAt(s, now) {
  if (!s || !(s.end > s.start)) return { mode: "idle", frac: 1, hours: 0, label: "" };
  const total = s.end - s.start;
  const frac = Math.min(1, Math.max(0, (s.end - now) / total));
  const mode = now < s.end ? "run" : now - s.end < 12 * 3600 * 1000 ? "done" : "idle";
  return { mode, frac: mode === "idle" ? 1 : frac, hours: total / 3600000, start: s.start, end: s.end, label: s.label };
}

// 砂 1 粒ぶんごと（最短 5 分）か終わる時刻に描き直す
function nextRefresh(S, now) {
  if (S.mode !== "run") return new Date(now.getTime() + 30 * 60 * 1000);
  const step = Math.max(5 * 60 * 1000, (S.end - S.start) / (ONLY ? HG_TALL : HG).cap);
  return new Date(Math.min(S.end.getTime() + 5000, now.getTime() + step));
}

// ショートカットから：「6:00」→ 次の 6:00 まで ／「25」→ 25 分 ／「停止」→ 記録を消す。開始した分を返す
// 時刻は「6:30」「6時30分」「午後11:00」「2026/10/07 6:30」なども読める（最後に出てくる時刻を使う）
function startFrom(input, now) {
  const t = String(input || "").trim()
    .replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/：/g, ":");
  if (/^(停止|stop|止める)$/i.test(t)) {
    saveState(null);
    return { minutes: 0, message: "砂時計を止めました。時計アプリのタイマーは、時計アプリで止めてください。" };
  }
  let end, label;
  // 「25分」「1時間」「1.5時間」「1時間30分」は長さとして読む（時刻より先に見る）
  const dur = t.match(/^(?:(\d+(?:\.\d+)?)\s*時間)?\s*(?:(\d+(?:\.\d+)?)\s*分)?$/);
  if (dur && (dur[1] || dur[2])) {
    const min = (dur[1] ? +dur[1] * 60 : 0) + (dur[2] ? +dur[2] : 0);
    if (min > 0 && min <= 24 * 60) {
      end = new Date(now.getTime() + Math.round(min * 60) * 1000);
      label = min % 60 === 0 && min >= 60 ? min / 60 + " 時間" : min + " 分";
    }
  }
  const at = end ? null : parseClock(t);
  if (end) {
    // 長さで決まった
  } else if (at) {
    end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), at.h, at.m);
    if (end <= now) end = new Date(end.getTime() + 24 * 3600 * 1000);
    label = at.h + ":" + pad2(at.m) + " まで";
  } else if (/^\d+(\.\d+)?$/.test(t) && +t > 0 && +t <= 24 * 60) {
    end = new Date(now.getTime() + Math.round(+t * 60) * 1000);
    label = String(+t) + " 分";
  } else {
    return { minutes: 0, message: "「6:00」のような時刻か、「25」のような分を渡してください。" };
  }
  // 時計アプリのタイマーは分単位なので、終わる時刻を分にそろえる
  const minutes = Math.max(1, Math.round((end - now) / 60000));
  const start = new Date(now.getTime());
  saveState({ start, end: new Date(start.getTime() + minutes * 60000), label });
  return { minutes, message: label + "（" + minutes + " 分）で開始しました。" };
}

// 文字の中の時刻（最後のもの）→ { h, m }。午前・午後 / AM・PM に対応
function parseClock(t) {
  const all = Array.from(t.matchAll(/(\d{1,2})\s*(?::|時)\s*(\d{1,2})?\s*分?/g));
  if (!all.length) return null;
  const x = all[all.length - 1];
  let h = +x[1], m = x[2] === undefined ? 0 : +x[2];
  const pm = /午後|PM/i.test(t), am = /午前|AM/i.test(t);
  if (pm && h < 12) h += 12;
  if (am && h === 12) h = 0;
  return h < 24 && m < 60 ? { h, m } : null;
}

// ============================================================
// 小道具
// ============================================================
function addText(parent, str, font, color) {
  const t = parent.addText(String(str));
  t.font = font;
  if (color) t.textColor = color;
  t.lineLimit = 1;
  return t;
}

// 砂時計の画像（image() が返す canvas）を置く
function addImage(parent, cv) {
  return cv.add(parent);
}

function centered(parent, img) {
  const r = hstack(parent);
  r.addSpacer();
  addImage(r, img);
  r.addSpacer();
  return r;
}

function hstack(parent) { const s = parent.addStack(); s.layoutHorizontally(); return s; }
// ウィジェットの枠の大きさ（実寸は取れないので、画面の大きさから機種別の表で選ぶ。DASHBOARD の枠ではその幅）
function widgetBox(family) {
  if (typeof __DASH__ !== "undefined" && __DASH__.width) return { w: __DASH__.width, h: family === "medium" || family === "small" ? 170 : 342 };
  let z = { width: 393, height: 852 }, pad = false;
  try { z = Device.screenSize(); pad = Device.isPad(); } catch (e) { /* 既定のまま */ }
  const short = Math.min(z.width, z.height), long = Math.max(z.width, z.height);
  const t = pad ? [155, 342, 342] : short >= 428 ? [170, 364, 382] : short >= 390 ? [158, 338, 354] : long >= 812 ? [155, 329, 345] : [148, 321, 324];
  return { w: family === "small" ? t[0] : family === "extraLarge" ? 715 : t[1], h: family === "large" || family === "extraLarge" ? t[2] : t[0] };
}
// 横の固定の間（固定スペーサーは高さの見積もりで高さとして数えられるので、幅だけの空スタックを使う）
function hgap(parent, w) { const g = parent.addStack(); g.size = new Size(w, 0); return g; }
function leftLine(parent, add) { const r = hstack(parent); const x = add(r); r.addSpacer(); return x; }
function vstack(parent) { const s = parent.addStack(); s.layoutVertically(); return s; }

// クリアのときは 1 段太く、11pt 未満の小さい文字は 1pt 大きく
function mono(size, weight) {
  const w = GLASS ? { medium: "semibold", semibold: "semibold" }[weight] || "medium" : weight;
  const name = { medium: "mediumMonospacedSystemFont", semibold: "semiboldMonospacedSystemFont" }[w]
    || "regularMonospacedSystemFont";
  return Font[name](GLASS && size < 11 ? size + 1 : size);
}

function pad2(n) { return String(n).padStart(2, "0"); }
function hm(d) { return pad2(d.getHours()) + ":" + pad2(d.getMinutes()); }
function md(d) { return pad2(d.getMonth() + 1) + "." + pad2(d.getDate()); }

async function preview(w, family) {
  const fn = {
    small: "presentSmall", medium: "presentMedium", large: "presentLarge",
    accessoryRectangular: "presentAccessoryRectangular",
    accessoryCircular: "presentAccessoryCircular",
    accessoryInline: "presentAccessoryInline",
  }[family];
  if (fn && typeof w[fn] === "function") await w[fn]();
  else await w.presentSmall();
}

// プレビューに使う Parameter（ウィジェットに入れる値と同じ）。▶ のプレビューには Parameter が渡らないため
async function chooseParam() {
  const opts = ["なし（普通の向き）", "左", "右", "だけ", "だけ,右"];
  const a = new Alert();
  a.title = "Parameter を選んでプレビュー";
  a.message = "ウィジェットの Parameter に入れる値と同じです。";
  opts.forEach(o => a.addAction(o));
  a.addCancelAction("キャンセル");
  const i = await a.presentSheet();
  if (i < 0) return false;
  applyParams(i === 0 ? [] : opts[i].split(","));
  return true;
}

async function chooseAction() {
  const opts = [["ショートカットで開始", "run"], ["ロック画面（長方形）", "accessoryRectangular"], ["ロック画面（円形）", "accessoryCircular"],
    ["小", "small"], ["中", "medium"], ["止める", "stop"]];
  const a = new Alert();
  a.title = "砂時計";
  opts.forEach(o => a.addAction(o[0]));
  a.addCancelAction("キャンセル");
  const i = await a.presentSheet();
  return i >= 0 ? opts[i][1] : null;
}

// ============================================================
// 実行（ファイルの最後に置くこと）
// ============================================================
// DASHBOARD（特大に複数並べるスクリプト）から読み込まれたときは、描画だけを貸して自分では表示しない
if (typeof __DASH__ !== "undefined") {
  __DASH__.makeWidget = makeWidget;
} else {
  if (args.shortcutParameter !== undefined && args.shortcutParameter !== null && !config.runsInWidget) {
    // ショートカットから呼ばれた：記録して、タイマーに渡す分を返す。
    // 停止・読めない値のときは何も返さない（ショートカットの「もし」は「値がある」で判定できる）
    const r = startFrom(args.shortcutParameter, new Date());
    if (r.minutes > 0) Script.setShortcutOutput(r.minutes);
  } else {
    const family = config.widgetFamily || (config.runsInApp ? await chooseAction() : "accessoryRectangular");
    if (family === "run") {
      Safari.open("shortcuts://run-shortcut?name=" + encodeURIComponent(CONFIG.shortcut));
    } else if (family === "stop") {
      startFrom("停止", new Date());
      const a = new Alert();
      a.title = "砂時計を止めました";
      a.message = "時計アプリのタイマーは、時計アプリで止めてください。";
      a.addAction("OK");
      await a.presentAlert();
    } else if (family && (!config.runsInApp || await chooseParam())) {
      const widget = await makeWidget(family, config.runsInApp);
      if (config.runsInApp) await preview(widget, family);
      else Script.setWidget(widget);
    }
  }
  Script.complete();
}
