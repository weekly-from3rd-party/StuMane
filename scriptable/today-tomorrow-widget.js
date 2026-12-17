// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: calendar-alt;

/* ============================================================
   TODAY / TOMORROW ― Nothing 白基調カレンダーウィジェット
   ------------------------------------------------------------
   iOS カレンダー（購読中の Google カレンダー等も含む）から
   今日・明日の予定を読み込んで表示します（Scriptable 用）。

   対応サイズ
     ホーム画面：小 / 中 / 大 / 特大（iPad）
     ロック画面：長方形 / 円形 / インライン

   ウィジェット設定の「Parameter」（任意・カンマ区切り）
     学校        … ▶ で作ったグループ名。そのグループのカレンダーだけ表示
     大学,バイト … そのカレンダーだけ表示（カレンダー名を直接書いてもよい）
     dark        … 暗色テーマ（文字が白。暗い壁紙向け）
     透明        … 背景を透明に（下の「透明背景の設定」が必要）
     クリア      … ホーム画面の表示を「クリア」にしたとき用（薄い部分を濃く・文字を太く）
     日付なし     … 大・特大の上の日付（12.02 WED など）を出さない
     例）透明,大学

   アプリ内で ▶ 実行すると、サイズを選んでプレビューできます。

   カレンダーのグループ（ウィジェットごとに出すカレンダーを分ける）
     ▶ →「カレンダーのグループを編集」→「＋ 新しいグループ」→ 名前（例：学校）
     → カレンダーをタップで ✓ →「保存して閉じる」。
     ウィジェットの Parameter にグループ名を書くと、そのカレンダーだけ出ます。
     グループは iCloud（today-tomorrow/groups.json）に保存し、iPhone と iPad で共有します。

   透明背景の設定（端末ごと・各サイズ 1 つずつ）
     1. ウィジェットを置き、Parameter を「透明」にする → ピンク表示になる
     2. そのホーム画面のスクリーンショットを撮る
     3. ホーム画面を長押ししてアイコンが揺れる状態にし、
        いちばん右の空白ページでスクリーンショットを撮る
     4. Scriptable で ▶ →「透明背景を設定」→ 2 と 3 の画像を選ぶ
     ※ ウィジェットを動かしたら再設定。iPad は設定した画面の向きでのみ一致。
   ============================================================ */

// ---------- 設定 ----------
const CONFIG = {
  theme: "auto",    // "auto"（iOS のライト・ダークに合わせる・既定）/ "light"（いつも白）/ "dark"（いつも黒）
  calendars: [],    // 表示するカレンダー名。空 = すべて（例: ["大学", "バイト"]）
};

// ---------- パラメータ ----------
const PARAMS = String(args.widgetParameter || "")
  .split(/[,、]/).map(s => s.trim()).filter(Boolean);
const THEME = PARAMS.map(p => p.toLowerCase()).find(p => p === "dark" || p === "light") || CONFIG.theme;
const CLEAR = PARAMS.some(p => /^(透明|clear)$/i.test(p));
const NO_DATE = PARAMS.some(p => /^(日付なし|nodate)$/i.test(p));   // 大・特大の日付の見出しを出さない（2026-12-02 ユーザー依頼）
// Parameter の名前（グループ名かカレンダー名）。グループは loadData で展開する
const CAL_NAMES = (() => {
  const names = PARAMS.filter(p => !/^(dark|light|透明|clear|クリア|glass|日付なし|nodate)$/i.test(p));
  return names.length ? names : CONFIG.calendars;
})();
let PREVIEW_NAMES = null;   // ▶ のプレビューで選んだグループ（Parameter の代わり）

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
// 薄字・点線を濃く、文字を 1 段太く、今・次の予定の印を赤い時刻から縦の棒（形）にする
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
const MARK = GLASS ? 8 : 0;   // クリアのときだけ、時刻の前に縦の棒（3pt＋間 5pt）の場所を空ける

const WEEK = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

// 予定 1 件＝2 行：「開始  予定名」／「      〜終了・場所」（V2：頭の赤い点をやめ、今・次の予定は時刻だけ赤）
const ROWSTYLE = {
  medium: { timeW: 38, gap: 8,  startSize: 11.5, titleSize: 13,   subSize: 11, lineGap: 1, rowGap: 2 },
  large:  { timeW: 44, gap: 12, startSize: 12.5, titleSize: 14.5, subSize: 12, lineGap: 2, rowGap: 10 },
};
// 予定と予定の間は ROWSTYLE の rowGap（中 2。中は 4 件入れるため詰めた 2026-10-07）
const NOTE_H = 16;    // 「予定なし」「+N件」などの 1 行
const TMR_H = 20;     // 「TOMORROW · FRI」の行（下の間を含む）
const SEC_GAP = 12;   // 今日と明日の間
// 画面の大きい iPhone は縦に少し余裕がある（SE 級・iPad は控えめに詰める）
const ROOMY = (() => {
  try {
    const z = Device.screenSize();
    return !Device.isPad() && Math.max(z.width, z.height) >= 812;
  } catch (e) {
    return false;
  }
})();

function isPad() {
  try {
    return Device.isPad();
  } catch (e) {
    return false;
  }
}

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
      if (!bg) return calibrationWidget(w);   // 未設定：位置合わせ用のピンク表示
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

  w.url = calshow(D.now);               // タップでカレンダーを開く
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

// ---------- 中：左に日付、右に予定。余白があれば明日も ----------
function buildMedium(w, D) {
  w.setPadding(8, 13, 7, 13);           // 2 行の予定を 4 件入れるため上下を詰めた（2026-10-07 ユーザー承認）
  const s = ROWSTYLE.medium;
  const box = widgetBox("medium");
  const budget = ROOMY || isPad() ? 137 : 122;   // 4 件＝32.7×4＋2×3。SE 級は 3 件まで
  const live = D.today.events.filter(e => !e.past);
  const t = fitList(live, budget, s);

  const main = hstack(w);
  main.topAlignContent();
  main.spacing = 10;

  // 左：日付（ドットの日・曜日。今日が入りきらなければ下に「+N件」）
  const dc = vstack(main);
  dc.size = new Size(42, 0);
  dc.url = calshow(D.now);
  leftLine(dc, r => addDots(r, pad2(D.now.getDate()), 26, P.ink));
  dc.addSpacer(7);
  leftLine(dc, r => addText(r, WEEK[D.now.getDay()], mono(11, "semibold"), P.ink));
  dc.addSpacer();
  if (t.more) leftLine(dc, r => addText(r, "+" + t.more + "件", mono(10, "medium"), P.faint));

  addDashRuleV(main, box.h - 23);       // 縦の点線（枠の見積もりより少し短く）

  // 右：今日の予定 → 余った高さに明日
  const col = vstack(main);
  col.spacing = s.rowGap;
  col.url = calshow(D.now);
  if (live.length) t.shown.forEach(e => addEventRow(col, e, s));
  else addNote(col, todayEmptyText(D.today), 0, sys(12), P.dim);
  const rest = budget - t.height - s.rowGap;
  if (!t.more && rest >= TMR_H) addTomorrow(col, D, rest, s);
}

// ---------- 特大（iPad）：今日｜明日 の 2 列（列の間は縦の点線） ----------
function buildExtraLarge(w, D) {
  const pad = [18, 18, 16, 18];
  w.setPadding(pad[0], pad[1], pad[2], pad[3]);
  const box = widgetBox("extraLarge");
  const colW = Math.floor((box.w - pad[1] - pad[3] - 14 * 2 - 2) / 2);
  const main = hstack(w);
  main.topAlignContent();
  main.spacing = 14;
  xlColumn(main, D.today, D, colW, box.h - pad[0] - pad[2]);
  addDashRuleV(main, box.h - pad[0] - pad[2] - 8);
  xlColumn(main, D.tomorrow, D, colW, box.h - pad[0] - pad[2]);
}

function xlColumn(parent, day, D, colW, height) {
  const s = ROWSTYLE.large;
  const col = vstack(parent);
  col.size = new Size(colW, 0);
  col.url = calshow(day.isToday ? D.now : day.start);
  const head = addDateHead(col, day.start, day.events.length, 26);
  col.addSpacer(10);
  addDashRule(col, colW);
  col.addSpacer(10);
  const list = day.isToday ? withLastDone(day.events) : day.events;
  renderList(col, day, fitList(list, height - head - 21 - 2, s), s, !day.isToday);
  col.addSpacer();
}

// 今日：終わった予定のうち、いちばん最後に終わった 1 件だけ残す（灰色。2026-10-07 ユーザー依頼・V2 の PDF も同じ）
function withLastDone(events) {
  const done = events.filter(e => e.past);
  const last = done.reduce((a, e) => (!a || e.end > a.end || (+e.end === +a.end && e.start > a.start) ? e : a), null);
  return events.filter(e => !e.past || e === last);
}

// ---------- 大：日付の見出し → 今日 → 明日（PDF「01 — TODAY / TOMORROW · L」） ----------
function buildLarge(w, D) {
  const pad = [18, 18, 16, 18];
  w.setPadding(pad[0], pad[1], pad[2], pad[3]);
  const box = widgetBox("large"), cw = box.w - pad[1] - pad[3];
  let head = 0;
  if (!NO_DATE) {
    head = addDateHead(w, D.now, narrow() ? null : D.today.events.length, 30);   // 狭い列は件数を出さない（PDF の dashboard）
    w.addSpacer(11);
    addDashRule(w, cw);
    w.addSpacer(11);
    head += 23;
  }

  const s = ROWSTYLE.large;
  const budget = box.h - pad[0] - pad[2] - head - 2;   // 2pt は見積もりの余裕
  const tmr = D.tomorrow.events;
  // 明日の見出し＋1 件ぶんを残して、今日を先に詰める。終わった予定（灰色の 1 件）は、今日が全部入るときだけ
  const keep = SEC_GAP + TMR_H + (tmr.length ? lineH(s) : NOTE_H);
  const live = D.today.events.filter(e => !e.past);
  const one = narrow();   // DASHBOARD の狭い列（1/3）は PDF の dashboard のとおり 1 行の予定
  const fit = list => fitList(list, budget - keep, s, one) || fitList(list, budget, s, one);
  let t = fit(withLastDone(D.today.events));
  if (!t || t.more) t = fit(live);
  const today = vstack(w);
  today.url = calshow(D.now);
  renderList(today, D.today, t, s, false, narrow());
  const rest = budget - t.height - SEC_GAP;
  if (rest >= TMR_H + NOTE_H) {
    w.addSpacer(SEC_GAP);
    addTomorrow(w, D, rest, s);
  }
  w.addSpacer();
}

// DASHBOARD の狭い列（3 分割の 1/3・幅 237）
function narrow() {
  return typeof __DASH__ !== "undefined" && __DASH__.width && __DASH__.width < 300;
}

// 見出し：ドットの MM.DD ／ 右に曜日（太字）と予定の数。高さを返す
function addDateHead(parent, d, count, size) {
  const h = hstack(parent);
  h.topAlignContent();
  const img = addDots(h, md(d), size, P.ink);
  h.addSpacer();
  const r = vstack(h);
  r.size = new Size(0, size);           // 数字の高さに合わせて、曜日は上・件数は下
  rightLine(r, x => addText(x, WEEK[d.getDay()], mono(11.5, "semibold"), P.ink));
  r.addSpacer();
  if (count !== null) rightLine(r, x => addText(x, count ? count + (count === 1 ? " EVENT" : " EVENTS") : "NO EVENTS", mono(10.5), P.dim));
  return img.imageSize.height;
}

// 明日：「TOMORROW · FRI」と、1 行の予定（灰色）。予定が 1 件も入らないときは、見出しの右に件数だけ
function addTomorrow(parent, D, budget, s) {
  const tm = D.tomorrow;
  const f = tm.events.length ? fitList(tm.events, budget - TMR_H, s, true) : null;
  const rows = f && f.shown.length ? f : null;
  const sec = vstack(parent);
  sec.url = calshow(tm.start);
  const hd = hstack(sec);
  hd.centerAlignContent();
  addText(hd, "TOMORROW · " + WEEK[tm.start.getDay()], mono(10.5), P.dim);
  hd.addSpacer();
  if (!rows) addText(hd, tm.events.length ? tm.events.length + "件" : "予定なし", mono(10.5), P.faint);
  if (!rows) return;
  sec.addSpacer(7);
  renderList(sec, tm, rows, s, true, true);
}

// ---------- 小：次の予定を大きく ----------
function buildSmall(w, D) {
  const pad = [13, 14, 11, 14];
  w.setPadding(pad[0], pad[1], pad[2], pad[3]);
  const box = widgetBox("small");
  const hit = D.today.events.find(e => e.hl) || null;
  const target = hit || D.tomorrow.events.find(e => !e.allDay) || null;
  const onTomorrow = !hit && !!target;
  const ref = onTomorrow ? D.tomorrow.start : D.now;

  const top = hstack(w);
  top.centerAlignContent();
  const label = hit ? (hit.current ? "NOW" : "NEXT") : onTomorrow ? "TMRW" : "TODAY";
  addText(top, label, mono(10.5, "semibold"), P.dim);
  top.addSpacer();
  addText(top, WEEK[ref.getDay()] + " " + md(ref), mono(10.5), P.dim);

  w.addSpacer(5);
  const big = hstack(w);
  // 今・次の予定は時刻を赤（赤はここだけ）。明日の予定は文字色
  if (target) addDots(big, bigTime(target, onTomorrow ? D.tomorrow.start : D.today.start), 24, hit ? P.accent : P.ink);
  else addDots(big, "--:--", 24, P.faint);
  big.addSpacer();

  w.addSpacer(4);
  const tl = hstack(w);
  const title = addText(tl, target ? target.title : "予定なし", sys(14, "semibold"), target ? P.ink : P.dim);
  title.lineLimit = 2;
  title.minimumScaleFactor = 0.8;
  tl.addSpacer();

  if (target && subText(target)) {
    w.addSpacer(2);
    const rg = hstack(w);
    addText(rg, subText(target), sys(10.5), P.dim).minimumScaleFactor = 0.8;
    rg.addSpacer();
  }

  w.addSpacer();
  addDashRule(w, box.w - pad[1] - pad[3]);
  w.addSpacer(4);
  const bt = hstack(w);
  bt.centerAlignContent();
  addStat(bt, "TODAY", D.today.events.filter(e => !e.allDay && !e.past).length);  // 時刻のある予定の残り
  bt.addSpacer();
  addStat(bt, "TMRW", D.tomorrow.events.filter(e => !e.allDay).length);
}

function addStat(parent, label, n) {
  addText(parent, label, mono(9.5), P.dim);
  parent.addSpacer(5);
  addText(parent, pad2(n), mono(12.5, "semibold"), P.ink);
}

// ---------- ロック画面：長方形（PDF：NEXT 13:00 ／ 予定名 ／ 〜終了・場所） ----------
function buildRect(w, D) {
  w.addAccessoryWidgetBackground = false;
  const hit = D.today.events.find(e => e.hl) || null;
  const tm = hit ? null : D.tomorrow.events.find(e => !e.allDay) || D.tomorrow.events[0] || null;
  const e = hit || tm;
  const label = hit ? (hit.current ? "NOW" : "NEXT") : tm ? "TMRW" : "TODAY";
  const box = vstack(w);
  box.spacing = 1;
  const l1 = hstack(box);
  addText(l1, label + (e ? "  " + e.startLabel : ""), mono(12, "semibold")).textOpacity = 0.8;
  l1.addSpacer();
  const l2 = hstack(box);
  const t = addText(l2, e ? e.title : "予定なし", sys(15, "bold"));
  t.minimumScaleFactor = 0.75;
  if (!e) t.textOpacity = 0.6;
  l2.addSpacer();
  if (e && subText(e)) {
    const l3 = hstack(box);
    addText(l3, subText(e), sys(12)).textOpacity = 0.7;
    l3.addSpacer();
  }
}

// ---------- ロック画面：円形 ----------
function buildCircular(w, D) {
  w.addAccessoryWidgetBackground = true;
  const t = D.today.events.find(e => e.hl);
  const m = D.tomorrow.events.find(e => !e.allDay);
  const label = t ? (t.current ? "NOW" : "NEXT") : m ? "TMRW" : "TODAY";
  const time = t ? bigTime(t, D.today.start) : m ? bigTime(m, D.tomorrow.start) : "--:--";
  centerLine(w, label, mono(10, "semibold"));
  w.addSpacer(1);
  centerLine(w, time, mono(17, "semibold")).minimumScaleFactor = 0.6;
}

// ---------- ロック画面：インライン（時計の上の 1 行） ----------
function buildInline(w, D) {
  const t = D.today.events.find(e => e.hl);
  const m = D.tomorrow.events.find(e => !e.allDay) || D.tomorrow.events[0];
  let s = "今日・明日の予定なし";
  if (t) s = t.time + " " + t.title;
  else if (m) s = "明日 " + m.time + " " + m.title;
  addText(w, s, sys(12, "medium"));
}

// ---------- エラー ----------
function errorWidget(w, accessory) {
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  if (accessory) {
    addText(w, "カレンダー未許可", sys(12, "semibold"));
    return w;
  }
  w.setPadding(14, 14, 14, 14);
  addText(w, "カレンダーにアクセスできません", sys(14, "semibold"), P.ink).lineLimit = 2;
  w.addSpacer(5);
  addText(w, "Scriptable でこのスクリプトを一度実行し、アクセスを許可してください。", sys(12), P.dim).lineLimit = 3;
  return w;
}

// ============================================================
// 予定の一覧・行
// ============================================================
// 1 件 = 2 行：「開始  予定名」／「      〜終了・場所」。quiet＝明日（灰色）、one＝1 行だけ
// 時刻の色で状態を示す（PDF のとおり）：終わった＝灰色、今・次＝赤、これから＝文字色。予定名は明日だけ灰色
function addEventRow(parent, e, s, url, quiet, one) {
  const row = vstack(parent);
  row.spacing = s.lineGap;
  if (url) row.url = url;

  const l1 = hstack(row);
  l1.centerAlignContent();
  if (GLASS) {                          // クリア：今・次の予定に縦の棒（赤が出ないので形で示す）
    const mark = l1.addStack();
    mark.size = new Size(3, s.titleSize * 1.1);
    mark.cornerRadius = 1.5;
    mark.backgroundColor = e.hl ? P.accent : Color.clear();
    hgap(l1, MARK - 3);
  }
  fixedText(l1, e.startLabel, mono(s.startSize, "semibold"), e.hl ? P.accent : quiet || e.past ? P.dim : P.ink, s.timeW);
  hgap(l1, s.gap);
  addText(l1, e.title, sys(s.titleSize, "semibold"), quiet ? P.dim : P.ink);
  l1.addSpacer();

  if (one || !subText(e)) return;
  const l2 = hstack(row);
  hgap(l2, MARK + s.timeW + s.gap);
  addText(l2, subText(e), sys(s.subSize), P.dim);
  l2.addSpacer();
}

// 2 行目：「〜10:20・C201」（終了と場所。どちらかだけのこともある）
function subText(e) {
  return [e.endLabel ? "〜" + e.endLabel : "", e.loc].filter(Boolean).join("・");
}

// 行の高さの見積もり（小さい機種でもはみ出さないよう控えめに見積もる）
function lineH(s) { return Math.max(s.titleSize, s.startSize) * 1.32; }
function rowHeight(e, s, one) {
  if (one || !subText(e)) return lineH(s);
  return lineH(s) + s.lineGap + s.subSize * 1.32;
}

function rowsHeight(list, s, one) {
  return list.reduce((h, e, i) => h + (i ? s.rowGap : 0) + rowHeight(e, s, one), 0);
}

// 上から順に、高さの予算に収まる件数だけ取る。入りきらない分は「+N件」の行も見込む（1 件も入らなければ null）
function fitList(list, budget, s, one) {
  if (!list.length) return NOTE_H <= budget ? { shown: [], more: 0, height: NOTE_H } : null;
  for (let k = list.length; k >= 0; k--) {
    const shown = list.slice(0, k), more = list.length - k;
    let h = rowsHeight(shown, s, one);
    if (more) h += (k ? s.rowGap : 0) + NOTE_H;
    if (h <= budget) return { shown, more, height: h };
  }
  return null;
}

function renderList(parent, day, fit, s, quiet, one) {
  const box = vstack(parent);
  box.spacing = s.rowGap;
  const indent = MARK + s.timeW + s.gap;
  if (!fit.shown.length && !fit.more) {
    addNote(box, day.isToday ? todayEmptyText(day) : "予定なし", 0, sys(12), P.dim);
  }
  fit.shown.forEach(e => addEventRow(box, e, s, null, quiet, one));
  if (fit.more) addNote(box, "+" + fit.more + "件", fit.shown.length ? indent : 0, mono(10.5, "medium"), P.faint);
}

function todayEmptyText(day) {
  return day.events.length ? "今日の予定は終了しました" : "今日の予定はありません";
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

// 横の固定の間（固定スペーサーは高さの見積もりで高さとして数えられるので、幅だけの空スタックを使う）
function hgap(parent, w) {
  const g = parent.addStack();
  g.size = new Size(w, 0);
  return g;
}

function leftLine(parent, add) {
  const r = hstack(parent);
  const x = add(r);
  r.addSpacer();
  return x;
}

function rightLine(parent, add) {
  const r = hstack(parent);
  r.addSpacer();
  return add(r);
}

// ウィジェットの枠の大きさ（実寸は取れないので、画面の大きさから機種別の表で選ぶ。DASHBOARD の枠ではその幅）
function widgetBox(family) {
  if (typeof __DASH__ !== "undefined" && __DASH__.width) return { w: __DASH__.width, h: family === "medium" || family === "small" ? 170 : 342 };
  let z = { width: 393, height: 852 };
  try { z = Device.screenSize(); } catch (e) { /* 既定のまま */ }
  const short = Math.min(z.width, z.height), long = Math.max(z.width, z.height);
  const t = isPad() ? [155, 342, 342] : short >= 428 ? [170, 364, 382] : short >= 390 ? [158, 338, 354] : long >= 812 ? [155, 329, 345] : [148, 321, 324];
  return { w: family === "small" ? t[0] : family === "extraLarge" ? 715 : t[1], h: family === "large" || family === "extraLarge" ? t[2] : t[0] };
}

// ============================================================
// データ
// ============================================================
async function loadData() {
  const now = new Date();
  const cals = await resolveCalendars(PREVIEW_NAMES || CAL_NAMES);
  const [today, tomorrow] = await Promise.all([loadDay(now, 0, cals), loadDay(now, 1, cals)]);
  return { now, today, tomorrow };
}

async function loadDay(now, offset, cals) {
  const start = dayStart(now, offset);
  const end = dayStart(now, offset + 1);
  const isToday = offset === 0;

  let raw = await CalendarEvent.between(start, end);
  raw = raw.filter(e => e.endDate > start && e.startDate < end);
  if (cals.length) raw = raw.filter(e => e.calendar && cals.includes(e.calendar.title));

  let events = raw.map(e => {
    const allDay = e.isAllDay || (e.startDate <= start && e.endDate >= end);
    return {
      title: String(e.title || "").replace(/\s+/g, " ").trim() || "（無題）",
      start: e.startDate,
      end: e.endDate,
      allDay,
      past: isToday && !allDay && e.endDate <= now,
      current: isToday && !allDay && e.startDate <= now && now < e.endDate,
      hl: false,
      time: timeLabel(e, allDay, start, end, false),
      range: timeLabel(e, allDay, start, end, true),
      loc: String(e.location || "").split(/\r?\n/)[0].trim(),
      startLabel: allDay ? "終日" : e.startDate < start ? "前日" : hm(e.startDate),
      endLabel: endLabel(e, allDay, end),
    };
  });
  events.sort((a, b) => (b.allDay - a.allDay) || (a.start - b.start) || (a.end - b.end));

  // 進行中 → なければ次の予定を 1 件だけ強調
  if (isToday) {
    const hit = events.find(e => e.current) || events.find(e => !e.allDay && e.start > now);
    if (hit) hit.hl = true;
  }
  return { start, end, isToday, events };
}

function endLabel(e, allDay, end) {
  if (allDay || e.endDate <= e.startDate) return "";
  if (e.endDate > end) return "翌" + hm(e.endDate);
  if (e.endDate.getTime() === end.getTime()) return "24:00";
  return hm(e.endDate);
}

function timeLabel(e, allDay, start, end, range) {
  if (allDay) return "終日";
  if (e.startDate < start) return "〜" + hm(e.endDate);
  if (!range) return hm(e.startDate);
  return e.endDate > end ? hm(e.startDate) + "〜" : hm(e.startDate) + "–" + hm(e.endDate);
}

// 次の開始・終了時刻か日付の変わり目で更新（最短 1 分・最長 30 分）
function nextRefresh(D) {
  const now = D.now.getTime();
  const marks = [D.tomorrow.start.getTime() + 60 * 1000, now + 30 * 60 * 1000];
  [D.today, D.tomorrow].forEach(day => day.events.forEach(e => {
    if (e.allDay) return;
    [e.start, e.end].forEach(d => { if (d.getTime() > now) marks.push(d.getTime()); });
  }));
  return new Date(Math.max(now + 60 * 1000, Math.min(...marks)));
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

// ドット文字の画像。点は四角（間を 14% あける）で、画面の画素にそろえてにじませない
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

function addDots(parent, text, height, color) {
  const d = dotMatrix(text, height, color);
  const img = parent.addImage(d.image);
  img.imageSize = d.size;
  if (d.tone) img.tintColor = P.ink;
  return img;
}

// 点線（区切り。PDF のルール 05）。ウィジェットの実寸は取れないので、長さは枠の大きさから割り出して渡す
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

function addText(parent, str, font, color) {
  const t = parent.addText(String(str));
  t.font = font;
  if (color) t.textColor = color;
  t.lineLimit = 1;
  return t;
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

function dayStart(d, offset) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset); }
function pad2(n) { return String(n).padStart(2, "0"); }
function hm(d) { return pad2(d.getHours()) + ":" + pad2(d.getMinutes()); }
function md(d) { return pad2(d.getMonth() + 1) + "." + pad2(d.getDate()); }
function bigTime(e, start) { return hm(e.start < start ? e.end : e.start); }
function calshow(d) { return "calshow:" + Math.floor(d.getTime() / 1000 - 978307200); }

// ============================================================
// 透明背景（壁紙の該当部分を切り抜いて背景に敷く）
// ============================================================
function clearBgPath(family) {
  const fm = FileManager.local();
  return fm.joinPath(fm.joinPath(fm.documentsDirectory(), "today-tomorrow"), "clear-" + family + ".png");
}

function loadClearBg(family) {
  const fm = FileManager.local();
  const p = clearBgPath(family);
  return fm.fileExists(p) ? fm.readImage(p) : null;
}

function saveClearBg(family, img) {
  const fm = FileManager.local();
  const dir = fm.joinPath(fm.documentsDirectory(), "today-tomorrow");
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
  fm.writeImage(clearBgPath(family), img);
}

// 未設定時の表示。この色をスクショから探して位置を割り出す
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

// スクショを WebView のキャンバスに読み込み、ピンクの長方形を探す
async function findPink(img) {
  const wv = new WebView();
  await wv.loadHTML("<canvas id='c'></canvas>");
  const b64 = Data.fromPNG(img).toBase64String();
  const minRatio = Device.isPad() ? 0.15 : 0.25;   // アイコンより大きい領域だけ（画面短辺比）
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
    return r > 200 && b > 200 && g < 120 && Math.abs(r - b) < 50;   // 紫系アイコンは除外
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
    // 粗い枠を実寸で詰める（角丸を避け、高さ・幅の 30/50/70% の線で測る）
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

// 検出した長方形から、選んだサイズに合うものを選ぶ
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
    return null;              // 選択をキャンセルした
  }
}

// ============================================================
// カレンダーのグループ（iCloud の today-tomorrow/groups.json = [{ name, calendars: [カレンダー名] }]）
// ============================================================
function groupPath(fm) {
  return fm.joinPath(fm.joinPath(fm.documentsDirectory(), "today-tomorrow"), "groups.json");
}

function groupStore() {
  try {
    return FileManager.iCloud();
  } catch (e) {
    return FileManager.local();
  }
}

async function loadGroups() {
  const fm = groupStore();
  const p = groupPath(fm);
  if (!fm.fileExists(p)) return [];
  try {
    await fm.downloadFileFromiCloud(p);
    const list = JSON.parse(fm.readString(p));
    return Array.isArray(list) ? list.filter(g => g && g.name && Array.isArray(g.calendars)) : [];
  } catch (e) {
    return [];
  }
}

function saveGroups(list) {
  const fm = groupStore();
  const dir = fm.joinPath(fm.documentsDirectory(), "today-tomorrow");
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
  fm.writeString(groupPath(fm), JSON.stringify(list));
}

// グループ名はそのカレンダーに、それ以外はカレンダー名のまま
async function resolveCalendars(names) {
  if (!names.length) return [];
  const groups = await loadGroups();
  const out = [];
  names.forEach(n => {
    const g = groups.find(x => x.name === n);
    (g ? g.calendars : [n]).forEach(c => { if (!out.includes(c)) out.push(c); });
  });
  return out;
}

async function eventCalendars() {
  try {
    return Array.from(new Set((await Calendar.forEvents()).map(c => c.title))).sort();
  } catch (e) {
    return [];
  }
}

async function groupMenu() {
  for (;;) {
    const groups = await loadGroups();
    const i = await sheet("カレンダーのグループ（Parameter にグループ名を書いて使う）",
      groups.map(g => g.name + "（" + g.calendars.length + "）").concat(["＋ 新しいグループ"]));
    if (i < 0) return;
    if (i === groups.length) {
      const name = await askGroupName("新しいグループ", "", groups);
      if (!name) continue;
      const cals = await pickCalendars(name, []);
      if (!cals) continue;
      groups.push({ name, calendars: cals });
      saveGroups(groups);
      await notice("作りました", "ウィジェットの Parameter に「" + name + "」と書くと、" + (cals.join("・") || "（カレンダーなし）") + " だけ出ます。");
      continue;
    }
    const g = groups[i];
    const k = await sheet(g.name + "：" + (g.calendars.join("・") || "カレンダーなし"), ["カレンダーを選ぶ", "名前を変える", "削除する"]);
    if (k === 0) {
      const cals = await pickCalendars(g.name, g.calendars);
      if (cals) { g.calendars = cals; saveGroups(groups); }
    } else if (k === 1) {
      const name = await askGroupName("名前を変える", g.name, groups.filter(x => x !== g));
      if (name) {
        g.name = name;
        saveGroups(groups);
        await notice("名前を変えました", "このグループを使っているウィジェットは、Parameter も「" + name + "」に直してください。");
      }
    } else if (k === 2) {
      const a = new Alert();
      a.title = "「" + g.name + "」を削除しますか？";
      a.message = "カレンダー自体は消えません。";
      a.addDestructiveAction("削除する");
      a.addCancelAction("キャンセル");
      if ((await a.presentAlert()) === 0) saveGroups(groups.filter(x => x !== g));
    }
  }
}

async function askGroupName(title, text, others) {
  const a = new Alert();
  a.title = title;
  a.message = "例：学校、プライベート";
  a.addTextField("グループ名", text || "");
  a.addAction("決定");
  a.addCancelAction("キャンセル");
  if ((await a.presentAlert()) !== 0) return null;
  const name = String(a.textFieldValue(0) || "").replace(/[,、]/g, " ").replace(/\s+/g, " ").trim();
  if (!name || /^(dark|light|透明|clear|クリア|glass|日付なし|nodate)$/i.test(name)) {
    await notice("その名前は使えません", "空・dark・light・透明 以外の名前にしてください。");
    return null;
  }
  if (others.some(g => g.name === name)) {
    await notice("同じ名前があります", "「" + name + "」はもうあります。");
    return null;
  }
  return name;
}

// タップで ✓ を付け外し →「保存して閉じる」。キャンセルなら null
async function pickCalendars(name, current) {
  const all = await eventCalendars();
  let pick = current.slice();
  const shown = all.concat(pick.filter(c => !all.includes(c)));
  if (!shown.length) {
    await notice("カレンダーが見つかりません", "設定 → プライバシー → カレンダー で Scriptable を「フルアクセス」にしてください。");
    return null;
  }
  for (;;) {
    const k = await sheet(name + "：出すカレンダー", shown.map(c => (pick.includes(c) ? "✓ " : "○ ") + c).concat(["保存して閉じる"]));
    if (k < 0) return null;
    if (k === shown.length) return shown.filter(c => pick.includes(c));
    const c = shown[k];
    pick = pick.includes(c) ? pick.filter(x => x !== c) : pick.concat([c]);
  }
}

// ============================================================
// アプリ内プレビュー
// ============================================================
async function chooseAction() {
  const opts = [["小", "small"], ["中", "medium"], ["大", "large"]];
  if (Device.isPad()) opts.push(["特大", "extraLarge"]);
  opts.push(["ロック画面（長方形）", "accessoryRectangular"], ["透明背景を設定", "setup-clear"], ["カレンダーのグループを編集", "groups"]);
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
  } else if (family === "groups") {
    await groupMenu();
  } else if (family) {
    // ▶ のプレビュー：グループがあれば、どれで見るか選ぶ
    if (config.runsInApp) {
      const groups = await loadGroups();
      if (groups.length) {
        const g = await sheet("どのグループで見ますか", ["すべてのカレンダー"].concat(groups.map(x => x.name)));
        if (g > 0) PREVIEW_NAMES = [groups[g - 1].name];
      }
    }
    const widget = await makeWidget(family);
    if (config.runsInApp) await preview(widget, family);
    else Script.setWidget(widget);
  }
  Script.complete();
}
