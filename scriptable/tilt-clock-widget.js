// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: clock;

/* ============================================================
   TILT ― 90 度回した時計（ロック画面用）
   ------------------------------------------------------------
   横向きに寝た姿勢から読めるよう、時刻を 90 度回して表示します
   （Scriptable 用）。表示は 30 分刻みで、3 つの書き方から選べます。
     小数（既定）… 23:10 → 23　　／ 23:40 → 23.5
     時刻       … 23:10 → 23:00 ／ 23:40 → 23:30
     半         … 23:10 → 23　　／ 23:40 → 23 ＋ 半の印（ドット 1 つが点く）

   回した表示は画像なので、iOS が描き直したときにしか変わりません。
   毎時 00 分と 30 分に描き直すよう頼みますが、実際の時刻は iOS が
   決めるため、数分遅れて切り替わることがあります。

   対応サイズ
     ロック画面：長方形（おすすめ）/ 円形 / インライン（回せないので文字だけ）
     ホーム画面：小 / 中 / 大（白基調のカードに同じ表示）

   ウィジェット設定の「Parameter」（任意・カンマ区切り）
     小数 / 時刻 / 半 … 書き方（23.5 / 23:30 / 23 ＋ 半の印）
     右    … 右に 90 度回す（既定は左に 90 度）
     dark  … ホーム画面で暗色（ロック画面は iOS が色を決める）
     例）時刻,右
   ============================================================ */

// ---------- 設定 ----------
const CONFIG = {
  theme: "auto",    // "auto"（iOS のライト・ダークに合わせる・既定）/ "light"（いつも白）/ "dark"（いつも黒）。ホーム画面のときだけ
  turn: "left",     // "left"（左に 90 度）/ "right"（右に 90 度）
  style: "decimal", // "decimal"（23.5）/ "colon"（23:30）/ "half"（23 ＋ 半の印）
};

// ---------- パラメータ ----------
const PARAMS = String(args.widgetParameter || "")
  .split(/[,、]/).map(s => s.trim()).filter(Boolean);
const THEME = PARAMS.map(p => p.toLowerCase()).find(p => p === "dark" || p === "light") || CONFIG.theme;
const TURN = PARAMS.some(p => /^(右|right)$/i.test(p)) ? "right"
  : PARAMS.some(p => /^(左|left)$/i.test(p)) ? "left" : CONFIG.turn;
const STYLES = { "小数": "decimal", "23.5": "decimal", decimal: "decimal", "時刻": "colon", "23:30": "colon", colon: "colon", "半": "half", half: "half" };
const STYLE = PARAMS.map(p => STYLES[p.toLowerCase()]).find(Boolean) || STYLES[CONFIG.style] || "decimal";

// ---------- 色（NOTHING.SYSTEM V2：白・インク・赤 1 つ。2026-12-17） ----------
// V2 は消えている点を描かない（ghost は半の印の「消えている」だけに使う）
const PALETTES = {
  light: { bg: new Color("#ffffff"), ink: new Color("#111111"), ghost: new Color("#e4e4e4"), accent: new Color("#d71921") },
  dark:  { bg: new Color("#0f0f0f"), ink: new Color("#f2f2f2"), ghost: new Color("#2a2a2a"), accent: new Color("#d71921") },
};
// ロック画面は iOS が単色に塗り直すので、白の濃淡で描く
const LOCK = { ink: Color.white(), ghost: new Color("#ffffff", 0.18) };
// 明暗の自動切り替え（2026-12-17 ユーザー依頼「ダークモードにしたら黒基調に変わるように」）。
// Parameter に dark・light が無ければ、ホーム画面では iOS のライト・ダークに合わせて白・黒が切り替わる（Color.dynamic）
const AUTO = THEME === "auto" && !/^accessory/.test(String(config.widgetFamily || ""));
// 画像（DrawContext）には明暗で変わる色が使えない。無彩色は白の濃淡で描いて、表示するときに tintColor で塗る。
// 赤は塗られないよう別の画像にする（canvas）
const TONE = new Map();
function autoPalette() {
  const L = PALETTES.light, D = PALETTES.dark, tone = { ink: 1, ghost: 0.115 };
  const out = {};
  Object.keys(L).forEach(k => {
    out[k] = k === "accent" ? L[k] : Color.dynamic(L[k], D[k]);
    if (tone[k] !== undefined) TONE.set(out[k], tone[k]);
  });
  return out;
}
const P = AUTO ? autoPalette() : PALETTES[THEME] || PALETTES.light;
function imgColor(c) { return TONE.has(c) ? new Color("#ffffff", TONE.get(c)) : c; }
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

// 5×7 のドット文字（V2：四角いドット。数字は PDF の形。「.」「:」は 2×2 の四角・2026-12-17 ユーザー指定）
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
  ":": ["0000", "0110", "0110", "0000", "0110", "0110", "0000"],
  "*": ["0", "0", "0", "1", "0", "0", "0"],   // 半の印（点いている）
  "o": ["0", "0", "0", "0", "0", "0", "0"],   // 半の印（消えている）
};

// ホーム画面の「● BEDTIME」（PDF「07 — TILT · S」。文字も回すので小さいドット文字で描く）
const LETTERS = {
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  I: ["111", "010", "010", "010", "010", "010", "111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
};

// 描く枠（pt）。長方形・円形は小さい機種にも収まる大きさにしておく
const FRAME = {
  accessoryRectangular: new Size(150, 62),
  accessoryCircular: new Size(60, 60),
  small: new Size(120, 120),
  medium: new Size(300, 120),
  large: new Size(290, 290),
};

// ============================================================
// ウィジェット本体
// ============================================================
function makeWidget(family, now) {
  const w = new ListWidget();
  w.url = "clock-alarm://";
  w.refreshAfterDate = nextHalf(now);
  if (family === "accessoryInline") {
    const t = w.addText(inlineLabel(now));
    t.font = Font.mediumSystemFont(12);
    t.lineLimit = 1;
    return w;
  }
  const lock = family.indexOf("accessory") === 0;
  if (lock) {
    w.addAccessoryWidgetBackground = family === "accessoryCircular";
  } else {
    w.backgroundColor = P.bg;
  }
  const frame = FRAME[family] || FRAME.small;
  const lines = timeLines(now, family === "accessoryCircular");
  const row = w.addStack();
  row.layoutHorizontally();
  row.addSpacer();
  tilted(lines, frame, lock ? LOCK : P, !lock).add(row);
  row.addSpacer();
  return w;
}

// 30 分刻みのドット文字の行。1 行目は時、2 行目は 30 分の印（oneLine = 円形用に 1 行へまとめる）
//   小数：["23"] / ["23", ".5"]　時刻：["23", ":00"] / ["23", ":30"]　半：["23", "o"] / ["23", "*"]
function timeLines(now, oneLine) {
  const h = String(now.getHours()), half = now.getMinutes() >= 30;
  const second = STYLE === "colon" ? (half ? ":30" : ":00") : STYLE === "half" ? (half ? "*" : "o") : (half ? ".5" : "");
  if (oneLine) return [h + second];
  return second ? [h, second] : [h];
}

// インライン（回せないので文字だけ）
function inlineLabel(now) {
  const h = now.getHours(), half = now.getMinutes() >= 30;
  if (STYLE === "colon") return h + ":" + (half ? "30" : "00");
  if (STYLE === "half") return h + "時" + (half ? "半" : "");
  return h + (half ? ".5" : "") + "時";
}

// 次の 00 分か 30 分（の 5 秒後）
function nextHalf(now) {
  const t = new Date(now.getTime());
  t.setSeconds(5, 0);
  t.setMinutes(now.getMinutes() < 30 ? 30 : 60);
  return t;
}

// ============================================================
// 90 度回したドット文字
// ============================================================
// 寝た姿勢から見た枠（縦長）で文字を並べ、それを 90 度回して frame に描く。点は四角（V2）。
// label＝ホーム画面：数字の下に「● BEDTIME」（赤）を小さく添える
function tilted(lines, frame, colors, label) {
  const vw = frame.height, vh = frame.width;           // 寝た姿勢から見た幅・高さ
  const cols = lines.map(lineCols);
  const widest = Math.max(...cols);
  const gap = lines.length > 1 ? 1.5 : 0;               // 行の間（ドット何個ぶん）
  const lp = label ? Math.min(vw / 52, 2.2) : 0;        // 「● BEDTIME」の 1 マス（約 47 マスの幅）
  const labelH = label ? lp * 7 + lp * 5 : 0;           // 文字の高さ＋数字との間
  const p = Math.min(vw / widest, (vh - labelH) / (7 * lines.length + gap * (lines.length - 1)));
  const blockH = p * (7 * lines.length + gap * (lines.length - 1));

  const cv = canvas(frame);   // 明暗の自動（AUTO）では、赤（● BEDTIME）だけ別の画像に
  const at = (u, v) => ({ x: TURN === "right" ? frame.width - v : v, y: TURN === "right" ? u : frame.height - u });
  const dot = (u, v, color, q) => {
    // 寝た姿勢の座標 (u, v) → 画面の座標。左に 90 度：上が左へ／右に 90 度：上が右へ
    const s = (q || p) * 0.86, c = at(u, v);
    cv.fill(color).fillRect(new Rect(c.x - s / 2, c.y - s / 2, s, s));
  };

  let top = (vh - blockH - labelH) / 2;
  lines.forEach((line, li) => {
    // 1 行目は中央、2 行目（.5）は右寄せ
    let left = li === 0 ? (vw - cols[li] * p) / 2 : (vw + cols[0] * p) / 2 - cols[li] * p;
    left = Math.max(0, Math.min(vw - cols[li] * p, left));   // 枠からはみ出さない
    const glyphs = line.split("").map(c => GLYPHS[c] || GLYPHS["0"]);
    glyphs.forEach((g, gi) => {
      const gw = g[0].length;
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < gw; c++) {
          // 消えている点は描かない（V2）。半の印「o」（30 分前）だけは薄い点で場所を示す
          if (g[r][c] === "1") dot(left + (c + 0.5) * p, top + (r + 0.5) * p, colors.ink);
          else if (g === GLYPHS["o"] && r === 3) dot(left + (c + 0.5) * p, top + (r + 0.5) * p, colors.ghost);
        }
      }
      left += (gw + 1) * p;
    });
    top += p * (7 + gap);
  });
  if (label) {
    // 数字の左端にそろえて「● BEDTIME」（赤）
    top += lp * 5 - p * gap;
    let left = Math.max(0, Math.min((vw - widest * p) / 2, vw - lp * 47));   // 「● BEDTIME」の幅は約 47 マス
    const c = at(left + lp * 2.5, top + lp * 3.5), r = lp * 2.2;
    cv.fill(colors.accent).fillEllipse(new Rect(c.x - r, c.y - r, r * 2, r * 2));
    left += lp * 8;
    "BEDTIME".split("").forEach(ch => {
      const g = LETTERS[ch];
      g.forEach((row, rr) => { for (let cc = 0; cc < row.length; cc++) if (row[cc] === "1") dot(left + (cc + 0.5) * lp, top + (rr + 0.5) * lp, colors.accent, lp); });
      left += (g[0].length + 1) * lp;
    });
  }
  return cv;
}

function lineCols(line) {
  return line.split("").reduce((n, c, i) => n + (GLYPHS[c] || GLYPHS["0"])[0].length + (i ? 1 : 0), 0);
}

// ============================================================
// 実行（ファイルの最後に置くこと）
// ============================================================
async function preview(w, family) {
  const fn = {
    small: "presentSmall", medium: "presentMedium", large: "presentLarge",
    accessoryRectangular: "presentAccessoryRectangular",
    accessoryCircular: "presentAccessoryCircular",
  }[family];
  if (fn && typeof w[fn] === "function") await w[fn]();
  else await w.presentSmall();
}

async function chooseFamily() {
  const opts = [["ロック画面（長方形）", "accessoryRectangular"], ["ロック画面（円形）", "accessoryCircular"], ["小", "small"], ["中", "medium"]];
  const a = new Alert();
  a.title = "プレビュー";
  a.message = "書き方はウィジェットの Parameter で選びます（小数 / 時刻 / 半）。いまは「" + { decimal: "小数", colon: "時刻", half: "半" }[STYLE] + "」";
  opts.forEach(o => a.addAction(o[0]));
  a.addCancelAction("キャンセル");
  const i = await a.presentSheet();
  return i >= 0 ? opts[i][1] : null;
}

const family = config.widgetFamily || (config.runsInApp ? await chooseFamily() : "accessoryRectangular");
if (family) {
  const widget = makeWidget(family, new Date());
  if (config.runsInApp) await preview(widget, family);
  else Script.setWidget(widget);
}
Script.complete();
