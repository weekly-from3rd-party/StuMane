// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: check-circle;

/* ============================================================
   TODO ― Nothing 白基調 今日のやることウィジェット
   ------------------------------------------------------------
   iOS リマインダーから、今日が期限（期限切れを含む）の未完了の
   項目を表示します（Scriptable 用）。追加・完了はリマインダー
   アプリで行います。ウィジェットをタップするとリマインダーが開きます。

   対応サイズ
     ホーム画面：小 / 中 / 大 / 特大（iPad）
     ロック画面：長方形 / 円形 / インライン

   ウィジェット設定の「Parameter」（任意・カンマ区切り）
     仕事,買い物 … そのリストだけ表示
     dark        … 暗色テーマ（文字が白。暗い壁紙向け）
     クリア      … ホーム画面の表示を「クリア」にしたとき用（薄い部分を濃く・文字を太く・画像を白に）
     日付なし     … 大・特大の上の日付（12.02 WED など）を出さない
     透明        … 背景を透明に（設定方法は TODAY / TOMORROW と同じ）
     例）透明,仕事

   アプリ内で ▶ 実行すると、サイズを選んでプレビューできます。
   ============================================================ */

// ---------- 設定 ----------
const CONFIG = {
  theme: "auto",    // "auto"（iOS のライト・ダークに合わせる・既定）/ "light"（いつも白）/ "dark"（いつも黒）
  lists: [],        // 表示するリマインダーのリスト名。空 = すべて（例: ["仕事", "買い物"]）
  undated: false,   // true にすると、期限のない項目も「今日」の後ろに並べる
};
const DIR = "todo";   // 透明背景の保存先フォルダ
const OPEN = "x-apple-reminderkit://";   // タップで開くリマインダーアプリ

// ---------- パラメータ ----------
const PARAMS = String(args.widgetParameter || "")
  .split(/[,、]/).map(s => s.trim()).filter(Boolean);
const THEME = PARAMS.map(p => p.toLowerCase()).find(p => p === "dark" || p === "light") || CONFIG.theme;
const CLEAR = PARAMS.some(p => /^(透明|clear)$/i.test(p));
const NO_DATE = PARAMS.some(p => /^(日付なし|nodate)$/i.test(p));   // 大・特大の日付の見出しを出さない（2026-12-02 ユーザー依頼）
const LISTS = (() => {
  const names = PARAMS.filter(p => !/^(dark|light|透明|clear|クリア|glass|日付なし|nodate)$/i.test(p));
  return names.length ? names : CONFIG.lists;
})();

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

// 項目 1 件＝1 行：「○ 項目名 …… 14:00」。済んだもの（今日完了）は「● 項目名」を灰色＋取り消し線（V2・PDF「03 — TODO · M」）
const ROWSTYLE = {
  small:  { ring: 10, gap: 7,  titleSize: 13,   timeSize: 11,   time: false },
  medium: { ring: 11, gap: 9,  titleSize: 13.5, timeSize: 11.5, time: true },
  large:  { ring: 12, gap: 10, titleSize: 14.5, timeSize: 12,   time: true },
};
const GAP = 5;        // 行と行の間
const NOTE_H = 16;    // 「+N件」「やることなし」などの 1 行
const SEP_H = 20;     // 「TOMORROW · FRI」の行（下の間を含む）
const SEC_GAP = 12;   // 今日と明日の間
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

  let D;
  try {
    D = await loadData();
  } catch (err) {
    return errorWidget(w, accessory);
  }

  w.url = OPEN;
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

// ---------- 小：TODO・ドットの「済み/全部」・上から 2〜3 件 ----------
function buildSmall(w, D) {
  w.setPadding(14, 14, 12, 14);
  const top = hstack(w);
  top.centerAlignContent();
  addText(top, "TODO", mono(10.5), P.dim);
  top.addSpacer();
  addText(top, "TODAY", mono(10.5), P.dim);
  w.addSpacer(6);
  const cw = widgetBox("small").w - 28;
  leftLine(w, r => addDots(r, ratio(D), Math.min(26, cw / dotsWidth(ratio(D), 7) * 7), P.ink));
  w.addSpacer(8);
  const s = ROWSTYLE.small;
  const box = vstack(w);
  box.spacing = 5;
  const f = fitTodo(D.today, D.doneItems, 52, s);
  if (!f.open.length) addText(box, emptyText(D), sys(12), P.dim).lineLimit = 2;
  f.open.forEach(it => addTodoRow(box, it, s));
  if (f.more) addNote(box, "+" + f.more + "件", s.ring + s.gap, mono(10.5, "medium"), P.faint);
  f.done.forEach(it => addTodoRow(box, it, s));
  w.addSpacer();
}

// ---------- 中（PDF）：左に TODO・ドットの「済み/全部」・TODAY、右に未完（白丸）と済み（黒丸＋取り消し線）。余白があれば明日 ----------
function buildMedium(w, D) {
  w.setPadding(14, 16, 12, 16);
  const s = ROWSTYLE.medium;
  const box = widgetBox("medium");
  const budget = box.h - 26 - 2;
  const main = hstack(w);
  main.topAlignContent();

  const leftW = GLASS ? 88 : 84;
  const dc = vstack(main);
  dc.size = new Size(leftW, 0);
  leftLine(dc, r => addText(r, "TODO", mono(10.5), P.dim));
  dc.addSpacer();
  leftLine(dc, r => addDots(r, ratio(D), Math.min(30, (leftW - 6) / dotsWidth(ratio(D), 7) * 7), P.ink));
  dc.addSpacer();
  leftLine(dc, r => addText(r, "TODAY", mono(10.5), P.dim));
  hgap(main, 12);

  const col = vstack(main);
  col.spacing = GAP;
  const f = fitTodo(D.today, D.doneItems, budget, s);
  if (!f.open.length) addNote(col, emptyText(D), 0, sys(12.5), P.dim);
  f.open.forEach(it => addTodoRow(col, it, s));
  if (f.more) addNote(col, "+" + f.more + "件", s.ring + s.gap, mono(10.5, "medium"), P.faint);
  f.done.forEach(it => addTodoRow(col, it, s));
  const rest = budget - f.height - GAP;
  if (!f.more && D.tomorrow.length && rest >= SEP_H + rowHeight(s)) addTomorrow(col, D, rest, s);
}

// ---------- 大：見出し（ドットの「済み/全部」・TODO と日付）→ 今日 → 明日 ----------
function buildLarge(w, D) {
  const pad = [16, 18, 14, 18];
  w.setPadding(pad[0], pad[1], pad[2], pad[3]);
  const box = widgetBox("large"), cw = box.w - pad[1] - pad[3];
  const head = addCountHead(w, D, D.now, "TODO", 30);
  w.addSpacer(11);
  addDashRule(w, cw);
  w.addSpacer(11);
  const s = ROWSTYLE.large;
  const budget = box.h - pad[0] - pad[2] - head - 23 - 2;
  // 明日の見出し＋1 件ぶんを残して、今日を先に詰める
  const keep = D.tomorrow.length ? SEC_GAP + SEP_H + rowHeight(s) : 0;
  let f = fitTodo(D.today, D.doneItems, budget - keep, s);
  if (!f.open.length && D.today.length) f = fitTodo(D.today, D.doneItems, budget, s);
  const list = vstack(w);
  list.spacing = GAP;
  if (!f.open.length) addNote(list, emptyText(D), 0, sys(12.5), P.dim);
  f.open.forEach(it => addTodoRow(list, it, s));
  if (f.more) addNote(list, "+" + f.more + "件", s.ring + s.gap, mono(10.5, "medium"), P.faint);
  f.done.forEach(it => addTodoRow(list, it, s));
  const rest = budget - f.height - SEC_GAP;
  if (D.tomorrow.length && rest >= SEP_H + rowHeight(s)) {
    w.addSpacer(SEC_GAP);
    addTomorrow(w, D, rest, s);
  }
  w.addSpacer();
}

// ---------- 特大（iPad）：今日｜明日 の 2 列（列の間は縦の点線） ----------
function buildExtraLarge(w, D) {
  const pad = [18, 18, 16, 18];
  w.setPadding(pad[0], pad[1], pad[2], pad[3]);
  const box = widgetBox("extraLarge"), colW = Math.floor((box.w - pad[1] - pad[3] - 14 * 2 - 2) / 2);
  const s = ROWSTYLE.large;
  const main = hstack(w);
  main.topAlignContent();
  main.spacing = 14;
  const height = box.h - pad[0] - pad[2];
  [0, 1].forEach(i => {
    if (i) addDashRuleV(main, height - 8);
    const col = vstack(main);
    col.size = new Size(colW, 0);
    const day = i ? D.tomorrowStart : D.now;
    if (i) col.url = calshow(D.tomorrowStart);
    const head = i ? addCountHead(col, null, day, "TOMORROW", 26, String(D.tomorrow.length)) : addCountHead(col, D, day, "TODAY", 26);
    col.addSpacer(10);
    addDashRule(col, colW);
    col.addSpacer(10);
    const list = vstack(col);
    list.spacing = GAP;
    const f = i ? fitTodo(D.tomorrow, [], height - head - 21 - 2, s) : fitTodo(D.today, D.doneItems, height - head - 21 - 2, s);
    if (!f.open.length) addNote(list, i ? "やることなし" : emptyText(D), 0, sys(12.5), P.dim);
    f.open.forEach(it => addTodoRow(list, it, s, i === 1));
    if (f.more) addNote(list, "+" + f.more + "件", s.ring + s.gap, mono(10.5, "medium"), P.faint);
    f.done.forEach(it => addTodoRow(list, it, s));
    col.addSpacer();
  });
}

// 見出し：ドットの「済み/全部」（明日は件数）／右に言葉（太字）と曜日・日付。高さを返す
function addCountHead(parent, D, day, word, size, text) {
  const h = hstack(parent);
  h.topAlignContent();
  const img = addDots(h, text || ratio(D), size, P.ink);
  h.addSpacer();
  const r = vstack(h);
  r.size = new Size(0, size);
  rightLine(r, x => addText(x, word, mono(11.5, "semibold"), P.ink));
  r.addSpacer();
  if (!NO_DATE) rightLine(r, x => addText(x, WEEK[day.getDay()] + " " + md(day), mono(10.5), P.dim));
  return img.imageSize.height;
}

// 明日：「TOMORROW · FRI」と項目（灰色）
function addTomorrow(parent, D, budget, s) {
  const url = calshow(D.tomorrowStart);   // 明日の分はカレンダーの明日を開く
  const sec = vstack(parent);
  sec.url = url;
  const hd = hstack(sec);
  hd.centerAlignContent();
  addText(hd, "TOMORROW · " + WEEK[D.tomorrowStart.getDay()], mono(10.5), P.dim);
  hd.addSpacer();
  addText(hd, D.tomorrow.length + "件", mono(10.5), P.faint);
  sec.addSpacer(7);
  const box = vstack(sec);
  box.spacing = GAP;
  const f = fitTodo(D.tomorrow, [], budget - SEP_H, s, true);
  f.open.forEach(it => addTodoRow(box, it, s, true));
}

// 「済み/全部」（今日完了した数／今日のやること全部）
function ratio(D) { return Math.min(D.done, 99) + "/" + Math.min(D.total, 99); }

// ---------- ロック画面：長方形（3 行） ----------
function buildRect(w, D) {
  w.addAccessoryWidgetBackground = false;
  const rows = [];
  if (!D.today.length) rows.push({ day: "今日", time: "", title: "やることなし", dim: true });
  D.today.slice(0, D.tomorrow.length ? 2 : 3).forEach((it, i) => rows.push({ day: i ? "" : "今日", time: it.label, title: it.title }));
  const room = 3 - rows.length;
  if (room > 0 && D.tomorrow.length) {
    D.tomorrow.slice(0, room).forEach((it, i) => rows.push({ day: i ? "" : "明日", time: it.label, title: it.title }));
  }
  const box = vstack(w);
  box.spacing = 1;
  rows.forEach(r => {
    const s = hstack(box);
    s.centerAlignContent();
    s.spacing = 4;
    const d = hstack(s);
    d.size = new Size(27, 0);
    addText(d, r.day, sys(12, "bold"));
    d.addSpacer();
    const t = addText(s, r.title, sys(13, "medium"));
    if (r.dim) t.textOpacity = 0.6;
    s.addSpacer();
    if (r.time) addText(s, r.time, mono(12, "medium")).minimumScaleFactor = 0.7;
  });
}

// ---------- ロック画面：円形（PDF：ドットの「済み/全部」） ----------
function buildCircular(w, D) {
  w.addAccessoryWidgetBackground = true;
  centerLine(w, "TODO", sys(10, "semibold"));
  w.addSpacer(3);
  const r = hstack(w);
  r.addSpacer();
  addDots(r, ratio(D), Math.min(18, 48 / dotsWidth(ratio(D), 7) * 7), Color.white());
  r.addSpacer();
}

// ---------- ロック画面：インライン ----------
function buildInline(w, D) {
  const s = D.today.length ? "TODO " + ratio(D) + " · " + D.today[0].title : "今日のやることはありません";
  addText(w, s, sys(12, "medium"));
}

// ---------- エラー ----------
function errorWidget(w, accessory) {
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  if (accessory) {
    addText(w, "リマインダー未許可", sys(12, "semibold"));
    return w;
  }
  w.setPadding(14, 14, 14, 14);
  addText(w, "リマインダーにアクセスできません", sys(14, "semibold"), P.ink).lineLimit = 2;
  w.addSpacer(5);
  addText(w, "Scriptable でこのスクリプトを一度実行し、アクセスを許可してください。", sys(12), P.dim).lineLimit = 3;
  return w;
}

// ============================================================
// 行
// ============================================================
// 1 件＝1 行：「○ 項目名 …… 14:00 / LATE」。いちばん急ぐ 1 件だけ赤い輪と赤い時刻。済んだもの＝「● 項目名」（灰色＋取り消し線）
function addTodoRow(parent, it, s, quiet) {
  const row = hstack(parent);
  row.centerAlignContent();
  addCheck(row, s.ring, it.doneToday, it.hl && !quiet);
  hgap(row, s.gap);
  if (it.doneToday) addStruck(row, it.title, sys(s.titleSize, "medium"), P.dim);
  else addText(row, it.title, sys(s.titleSize, "medium"), quiet ? P.dim : P.ink);
  row.addSpacer();
  if (s.time && it.label && !it.doneToday) addText(row, it.label, mono(s.timeSize, "medium"), it.hl && !quiet ? P.accent : it.late ? P.ink : P.dim);
  return row;
}

// 丸：済み＝黒い丸、まだ＝灰色の輪（いちばん急ぐものは赤い輪）
function addCheck(parent, size, done, red) {
  const cv = canvas(new Size(size, size));
  if (done) {
    cv.fill(P.ink).fillEllipse(new Rect(0, 0, size, size));
  } else {
    const lw = 1.3;
    cv.stroke(red ? P.accent : P.faint, lw).strokeEllipse(new Rect(lw / 2, lw / 2, size - lw, size - lw));
  }
  return cv.add(parent);
}

// 取り消し線：ウィジェットの文字には無いので、横線の画像を文字の背景に敷く。
// 横長の画像なので、引き伸ばし・はみ出し・収まりのどれで描かれても、線は文字の幅いっぱいで真ん中を通る
function addStruck(parent, str, font, color) {
  const box = hstack(parent);
  const dc = new DrawContext();
  dc.size = new Size(400, 20);
  dc.opaque = false;
  dc.respectScreenScale = true;
  // 背景の画像は tintColor で塗れないので、明暗の自動（AUTO）ではライト・ダークのどちらでも見える灰色
  dc.setFillColor(TONE.has(color) ? new Color("#8c8c8c") : imgColor(color));
  dc.fillRect(new Rect(0, 9.3, 400, 1.4));
  box.backgroundImage = dc.getImage();
  return addText(box, str, font, color);
}

function rowHeight(s) { return Math.max(s.titleSize, s.timeSize, s.ring) * 1.32; }

// 未完を上から入るだけ（入りきらなければ「+N件」の行も確保）、余ったところに今日済んだもの
function fitTodo(open, done, budget, s, noMore) {
  const f = fitList(open, budget, s, noMore);
  let h = open.length ? f.height : NOTE_H, k = 0;   // 未完が無いときは「完了」などの 1 行
  if (!f.more) {
    for (; k < done.length; k++) {
      const add = (h ? GAP : 0) + rowHeight(s);
      if (h + add > budget) break;
      h += add;
    }
  }
  return { open: f.shown, more: f.more, done: done.slice(0, k), height: h };
}
// 上から順に入るだけ取る。入りきらなければ「+N件」の行も確保する（noMore = 確保しない）
function fitList(list, budget, s, noMore) {
  if (!list.length) return { shown: [], more: 0, height: 0 };
  for (let k = list.length; k >= 0; k--) {
    const more = list.length - k;
    let h = k * rowHeight(s) + Math.max(0, k - 1) * GAP;
    if (more && !noMore) h += (k ? GAP : 0) + NOTE_H;
    if (h <= budget) return { shown: list.slice(0, k), more: noMore ? 0 : more, height: h };
  }
  return { shown: [], more: noMore ? 0 : list.length, height: noMore ? 0 : NOTE_H };
}


function emptyText(D) {
  return D.done ? "今日のやることは完了" : "今日のやることはありません";
}

function count(n) { return pad2(Math.min(n, 99)); }

// ============================================================
// データ
// ============================================================
async function loadData() {
  const now = new Date();
  const t0 = dayStart(now, 0), t1 = dayStart(now, 1), t2 = dayStart(now, 2);
  const cals = await listCalendars();
  const [due, tmr, done, all] = await Promise.all([
    cals ? Reminder.incompleteDueBetween(new Date(2000, 0, 1), t1, cals) : Reminder.incompleteDueBetween(new Date(2000, 0, 1), t1),
    cals ? Reminder.incompleteDueBetween(t1, t2, cals) : Reminder.incompleteDueBetween(t1, t2),
    cals ? Reminder.completedToday(cals) : Reminder.completedToday(),
    CONFIG.undated ? (cals ? Reminder.allIncomplete(cals) : Reminder.allIncomplete()) : Promise.resolve([]),
  ]);
  const today = due.map(r => toItem(r, now, t0)).sort(byUrgency)
    .concat(all.filter(r => !r.dueDate).map(r => toItem(r, now, t0)).sort(byUrgency));
  const tomorrow = tmr.map(r => toItem(r, now, t0)).sort(byUrgency);
  if (today.length) today[0].hl = true;   // いちばん急ぐ 1 件
  const doneItems = done.slice().sort((a, b) => (b.completionDate || 0) - (a.completionDate || 0))
    .map(r => ({ title: clean(r.title), doneToday: true, label: "" }));
  return { now, tomorrowStart: t1, today, tomorrow, doneItems, done: done.length, total: done.length + today.length };
}

// Parameter / CONFIG のリスト名 → リマインダーのリスト。指定なしは null（すべて）
async function listCalendars() {
  if (!LISTS.length) return null;
  const found = [];
  for (const name of LISTS) {
    try {
      found.push(await Calendar.forRemindersByTitle(name));
    } catch (e) {
      // 見つからないリスト名は無視する
    }
  }
  return found;
}

function toItem(r, now, t0) {
  const due = r.dueDate || null;
  const timed = !!(due && r.dueDateIncludesTime);
  const late = !!due && (timed ? due < now : due < t0);
  return {
    title: clean(r.title),
    due, timed, late, hl: false,
    priority: r.priority || 0,
    label: late ? "LATE" : timed ? hm(due) : "",
  };
}

// 期限切れ → 時刻あり（早い順）→ 日付だけ。同じなら優先度の高い順
function byUrgency(a, b) {
  const rank = it => (it.late ? 0 : it.timed ? 1 : 2);
  const pr = it => (it.priority ? it.priority : 10);
  return (rank(a) - rank(b)) || ((a.due && b.due) ? a.due - b.due : 0) || (pr(a) - pr(b)) || a.title.localeCompare(b.title);
}

// 次の期限の時刻か日付の変わり目で更新（最短 1 分・最長 30 分）
function nextRefresh(D) {
  const now = D.now.getTime();
  const marks = [D.tomorrowStart.getTime() + 60 * 1000, now + 30 * 60 * 1000];
  D.today.concat(D.tomorrow).forEach(it => { if (it.timed && it.due.getTime() > now) marks.push(it.due.getTime()); });
  return new Date(Math.max(now + 60 * 1000, Math.min(...marks)));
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
function addDotRow(parent, states, pitch) {
  const size = new Size(states.length * pitch, pitch);
  const cv = canvas(size);
  const d = pitch * 0.72, off = (pitch - d) / 2, lw = Math.max(1, pitch * 0.12);
  states.forEach((s, i) => {
    if (s === "r" || s === "R") {
      cv.stroke(s === "R" ? P.accent : P.ink, lw).strokeEllipse(new Rect(i * pitch + off + lw / 2, off + lw / 2, d - lw, d - lw));
    } else {
      cv.fill(s === 1 ? P.ink : s === "a" ? P.accent : P.ghost).fillEllipse(new Rect(i * pitch + off, off, d, d));
    }
  });
  return cv.add(parent);
}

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
