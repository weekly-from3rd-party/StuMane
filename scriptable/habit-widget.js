// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: calendar-check;

/* ============================================================
   HABIT ― Nothing 白基調 習慣トラッカーウィジェット
   ------------------------------------------------------------
   筋トレ・読書・勉強などの「今日やったか」と連続日数を表示します
   （Scriptable 用）。記録は iCloud Drive の Scriptable フォルダ
   （habit/records.json）に保存し、iPhone と iPad で共有します。

   記録のつけ方
     ・ウィジェットの習慣をタップ → Scriptable が開いて今日の記録がつく
       （もう一度タップすると取り消すか聞かれます）
     ・Scriptable で ▶ →「今日の記録をつける」／「過去 7 日の記録を直す」
     ※ 記録してからウィジェットに反映されるまで、少しかかることがあります

   習慣の追加・名前の変更・並べ替え・削除
     Scriptable で ▶ →「習慣を編集」。一覧は iCloud（habit/habits.json）に
     保存され、iPhone と iPad で共有されます。名前を変えても記録は引き継ぎます。

   中・大・特大に出す習慣（中 4 個・大 6 個・特大 12 個まで）
     Scriptable で ▶ →「表示する習慣を選ぶ」→ サイズ → タップで ✓（選んだ順に上から）
     → 「保存して閉じる」。選んだ数で縦に等分し、帯のどこをタップしても記録できます。
     選んでいなければ一覧の上から。Parameter に習慣名を書くとそちらが優先です。

   通知（習慣ごとに時刻を決めて鳴らす）
     Scriptable で ▶ →「習慣を編集」→「通知を設定する」→ 習慣 → 時刻 → 方式
       ・Scriptable の予約：設定はここだけ。記録済みの日でも、しばらく
         ウィジェットや Scriptable が動いていないと鳴ることがある
       ・ショートカットのオートメーション：記録済みの日は鳴らない。
         時刻ごとにオートメーションを作る（手順は HABIT-NOTIFY.md）
     通知をタップすると、その習慣の今日の記録がつきます。

   対応サイズ
     ホーム画面：小 / 中 / 大 / 特大（iPad）
     ロック画面：長方形 / 円形 / インライン

   ウィジェット設定の「Parameter」（任意・カンマ区切り）
     読書        … その習慣だけ表示（小サイズは 1 つ目を大きく表示）
     dark        … 暗色テーマ（文字が白。暗い壁紙向け）
     クリア      … ホーム画面の表示を「クリア」にしたとき用（薄い部分を濃く・文字を太く・画像を白に）
     日付なし     … 大・特大の上の日付（12.02 WED など）を出さない
     透明        … 背景を透明に（設定方法は TODAY / TOMORROW と同じ）
     例）透明,読書

   重要：このスクリプトの名前を変えたら、ウィジェットを置き直してください
   （タップで開く先にスクリプト名が入るため）。
   ============================================================ */

// ---------- 設定 ----------
const CONFIG = {
  theme: "auto",                      // "auto"（iOS のライト・ダークに合わせる・既定）/ "light"（いつも白）/ "dark"（いつも黒）
  habits: ["筋トレ", "読書", "勉強"],   // 最初の習慣（▶ →「習慣を編集」で変えたあとは、そちらの一覧を使う）
};
const DIR = "habit";   // 透明背景・記録の保存先フォルダ

// ---------- パラメータ ----------
const PARAMS = String(args.widgetParameter || "")
  .split(/[,、]/).map(s => s.trim()).filter(Boolean);
const THEME = PARAMS.map(p => p.toLowerCase()).find(p => p === "dark" || p === "light") || CONFIG.theme;
const CLEAR = PARAMS.some(p => /^(透明|clear)$/i.test(p));
const NO_DATE = PARAMS.some(p => /^(日付なし|nodate)$/i.test(p));   // 大・特大の日付の見出しを出さない（2026-12-02 ユーザー依頼）
const PICK = PARAMS.filter(p => !/^(dark|light|透明|clear|クリア|glass|日付なし|nodate)$/i.test(p));   // 表示する習慣（Parameter）

// 一覧のうち Parameter で選んだものだけ（選んだものが一覧に無ければ全部）
function shown(list) {
  const pick = list.filter(h => PICK.includes(h));
  return pick.length ? pick : list;
}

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
const WEEK1 = ["S", "M", "T", "W", "T", "F", "S"];

const GAP = 5;        // 中サイズの行の間
const NOTE_H = 16;    // 「+N件」などの 1 行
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
  w.refreshAfterDate = nextRefresh(D);
  if (!D.habits.length) return emptyWidget(w, accessory);
  w.url = recordUrl(D.habits[0].name);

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

// ---------- 小：1 つの習慣を大きく（連続日数と直近 7 日） ----------
function buildSmall(w, D) {
  const pad = [14, 14, 12, 14];
  w.setPadding(pad[0], pad[1], pad[2], pad[3]);
  const h = withHighlight(D.habits)[0];
  const cw = widgetBox("small").w - pad[1] - pad[3];
  const top = hstack(w);
  top.centerAlignContent();
  addText(top, h.name, sys(13.5, "semibold"), P.ink).minimumScaleFactor = 0.8;
  top.addSpacer();
  addText(top, md(D.now), mono(10.5), P.dim);

  w.addSpacer(6);
  const big = hstack(w);
  big.bottomAlignContent();
  addDots(big, String(h.streak), 28, h.streak ? P.ink : P.faint);
  hgap(big, 7);
  const u = vstack(big);
  addText(u, h.streak === 1 ? "DAY" : "DAYS", mono(10.5, "semibold"), P.dim);
  addText(u, "STREAK", mono(10.5), P.dim);
  big.addSpacer();

  w.addSpacer();
  const pitch = Math.min(18, cw / 7);
  leftLine(w, r => addDotRow(r, dayStates(h, D.now, 7), pitch));
  w.addSpacer(3);
  leftLine(w, r => addWeekLetters(r, D.now, 7, pitch, 9.5));
  w.addSpacer(7);
  addDashRule(w, cw);
  w.addSpacer(5);
  const bt = hstack(w);
  bt.centerAlignContent();
  addText(bt, "TODAY", mono(9.5), P.dim);
  bt.addSpacer();
  addText(bt, h.done ? "記録済み" : "タップで記録", sys(11, "medium"), h.done ? P.ink : P.dim);
}

// ---------- 中（PDF「04 — HABIT · M」）：ドットの「今日済み/全部」と曜日の頭文字、習慣ごとの行（印・名前・直近 7 日） ----------
// 選んだ習慣（最大 4 個）を縦に等分。行全体がタップで記録（2026-10-25 ユーザー依頼）。赤はこの中で今日まだの上の 1 つ（印と今日の輪）
function buildMedium(w, D) {
  const pad = [14, 16, 12, 16];
  w.setPadding(pad[0], pad[1], pad[2], pad[3]);
  const list = withHighlight(pickedHabits(D, "medium"));
  if (!list.length) return noHabits(w);
  const cw = widgetBox("medium").w - pad[1] - pad[3];
  const pitch = Math.min(18, (cw - 110) / 7);
  const head = hstack(w);
  head.bottomAlignContent();
  addDots(head, ratio(D, list), 26, P.ink);
  head.addSpacer();
  addWeekLetters(head, D.now, 7, pitch, 10.5);
  w.addSpacer(4);
  habitRows(w, D, list, pitch, 0);
}

// 行（等分の帯）：「● 名前 …… 直近 7 日の点」。gap があれば等分にせず、その間隔で上から並べる
function habitRows(parent, D, list, pitch, slots, noMark, gap) {
  const n = Math.max(list.length, slots || 0);
  for (let i = 0; i < n; i++) {
    if (gap && i) parent.addSpacer(gap);
    const band = vstack(parent);
    if (!gap) band.addSpacer();
    const h = list[i];
    if (h) {
      band.url = recordUrl(h.name);
      const row = hstack(band);
      row.centerAlignContent();
      if (!noMark) {
        addMark(row, h.hl);
        hgap(row, 10);
      }
      const name = addText(row, h.name, sys(14, "semibold"), P.ink);
      name.minimumScaleFactor = 0.75;
      row.addSpacer();
      addDotRow(row, dayStates(h, D.now, 7), pitch);
    }
    if (!gap) band.addSpacer();
  }
}

// 行の頭の印（赤＝今日まだの上の 1 つ、ほかは薄いグレー）
function addMark(parent, red) {
  const cv = canvas(new Size(8, 8));
  cv.fill(red ? P.accent : P.ghost).fillEllipse(new Rect(0, 0, 8, 8));
  return cv.add(parent);
}

function noHabits(w) {
  w.addSpacer();
  addNote(w, "習慣がありません（▶ →「習慣を編集」で追加）", 0, sys(12), P.dim);
  w.addSpacer();
}

// 「今日済み/全部」（出ている習慣のうち）
function ratio(D, list) { return list.filter(h => h.done).length + "/" + list.length; }

// 中・大・特大に出す習慣：Parameter で名前を指定していればそれ、なければ ▶ で選んだもの（habit/<サイズ>.json）、
// どちらも無ければ上から。最大は中 4／大 6／特大 12 個
const PICK_MAX = { medium: 4, large: 6, extraLarge: 12 };
const PICK_LABEL = { medium: "中", large: "大", extraLarge: "特大" };
function pickedHabits(D, family) {
  let list = D.habits;
  const names = D.picks[family] || [];
  if (!PICK.length && names.length) {
    const picked = names.map(n => D.habits.find(h => h.name === n)).filter(Boolean);
    if (picked.length) list = picked;
  }
  return list.slice(0, PICK_MAX[family]);
}
// 赤い印・輪は、出ている中で今日まだの上の 1 つ
function withHighlight(list) {
  const next = list.find(h => !h.done);
  return list.map(h => Object.assign({}, h, { hl: h === next }));
}

// ---------- 大：見出し（ドットの「今日済み/全部」・HABIT と日付）→ 選んだ習慣（最大 6 個）を等分した帯 ----------
// 帯 1 本＝2 行（印・名前・連続日数／直近 28 日の点）。DASHBOARD の狭い列（1/3）は PDF の dashboard のとおり 7 日の行と STREAK
function buildLarge(w, D) {
  const pad = [16, 18, 12, 18];
  w.setPadding(pad[0], pad[1], pad[2], pad[3]);
  const list = withHighlight(pickedHabits(D, "large"));
  if (!list.length) return noHabits(w);
  const cw = widgetBox("large").w - pad[1] - pad[3];
  if (narrow()) {
    addCountHead(w, ratio(D, list), D.now, "HABIT", 28);
    w.addSpacer(10);
    habitRows(w, D, list, Math.min(16, (cw - 90) / 7), 0, true, 14);
    w.addSpacer();
    const best = list.slice().sort((a, b) => b.streak - a.streak)[0];
    leftLine(w, r => addText(r, "STREAK " + best.name + " " + best.streak + "D", mono(10.5), P.dim).minimumScaleFactor = 0.7);
    return;
  }
  addCountHead(w, ratio(D, list), D.now, "HABIT", 28);
  w.addSpacer(10);
  addDashRule(w, cw);
  habitBands(w, D, list, cw, 0);
}

// ---------- 特大（iPad）：見出し → 選んだ習慣（最大 12 個）を 2 列に（間は縦の点線）。列の中は等分 ----------
function buildExtraLarge(w, D) {
  const pad = [18, 18, 14, 18];
  w.setPadding(pad[0], pad[1], pad[2], pad[3]);
  const list = withHighlight(pickedHabits(D, "extraLarge"));
  if (!list.length) return noHabits(w);
  const box = widgetBox("extraLarge"), cw = box.w - pad[1] - pad[3];
  const head = addCountHead(w, ratio(D, list), D.now, "HABIT", 26);
  w.addSpacer(10);
  addDashRule(w, cw);
  const half = Math.ceil(list.length / 2), colW = Math.floor((cw - 14 * 2 - 2) / 2);
  const main = hstack(w);
  main.spacing = 14;
  [list.slice(0, half), list.slice(half)].forEach((part, i) => {
    if (i) addDashRuleV(main, box.h - pad[0] - pad[2] - head - 11 - 8);
    const col = vstack(main);
    col.size = new Size(colW, 0);
    habitBands(col, D, part, colW, half);
  });
}

// 見出し：ドットの数字（今日済み/全部）／右に言葉（太字）と曜日・日付（日付なしでは出さない）。高さを返す
function addCountHead(parent, text, day, word, size) {
  const h = hstack(parent);
  h.topAlignContent();
  const img = addDots(h, text, size, P.ink);
  h.addSpacer();
  const r = vstack(h);
  r.size = new Size(0, size);
  rightLine(r, x => addText(x, word, mono(11.5, "semibold"), P.ink));
  r.addSpacer();
  if (!NO_DATE) rightLine(r, x => addText(x, WEEK[day.getDay()] + " " + md(day), mono(10.5), P.dim));
  return img.imageSize.height;
}

// 習慣ごとの帯（上下に伸びるスペーサーで等分・帯全体のタップで記録・帯の間に点線）。2 行：「● 名前 …… 12D」／直近 28 日の点。
// slots があれば足りない分を空の帯で埋める（特大の 2 列の高さを揃える）
function habitBands(parent, D, list, cw, slots) {
  const n = Math.max(list.length, slots || 0);
  const pitch = Math.min(11, Math.floor((cw - 18) / 28 * 10) / 10);
  for (let i = 0; i < n; i++) {
    if (i) addDashRule(parent, cw);
    const band = vstack(parent);
    band.addSpacer();
    const h = list[i];
    if (h) {
      band.url = recordUrl(h.name);
      const l1 = hstack(band);
      l1.centerAlignContent();
      addMark(l1, h.hl);
      hgap(l1, 10);
      const name = addText(l1, h.name, sys(14.5, "semibold"), P.ink);
      name.minimumScaleFactor = 0.8;
      l1.addSpacer();
      addText(l1, h.month + "/28", mono(11.5), P.faint);
      hgap(l1, 10);
      addStreak(l1, h, mono(12, "semibold"), 44);
      band.addSpacer(4);
      const l2 = hstack(band);
      hgap(l2, 18);
      addDotRow(l2, dayStates(h, D.now, 28), pitch);
      l2.addSpacer();
    }
    band.addSpacer();
  }
}

// DASHBOARD の狭い列（3 分割の 1/3・幅 237）
function narrow() {
  return typeof __DASH__ !== "undefined" && __DASH__.width && __DASH__.width < 300;
}

// ---------- ロック画面：長方形（3 行） ----------
function buildRect(w, D) {
  w.addAccessoryWidgetBackground = false;
  const box = vstack(w);
  box.spacing = 1;
  D.habits.slice(0, 3).forEach(h => {
    const s = hstack(box);
    s.centerAlignContent();
    s.spacing = 4;
    const m = hstack(s);
    m.size = new Size(16, 0);
    addText(m, h.done ? "✓" : "○", sys(12, "bold"));
    m.addSpacer();
    const t = addText(s, h.name, sys(13, "medium"));
    if (h.done) t.textOpacity = 0.6;
    s.addSpacer();
    addText(s, h.streak + "日", mono(12, "medium"));
  });
}

// ---------- ロック画面：円形（PDF：ドットの「今日済み/全部」） ----------
function buildCircular(w, D) {
  w.addAccessoryWidgetBackground = true;
  centerLine(w, "HABIT", sys(10, "semibold"));
  w.addSpacer(3);
  const t = D.doneCount + "/" + D.habits.length;
  const r = hstack(w);
  r.addSpacer();
  addDots(r, t, Math.min(18, 48 / dotsWidth(t, 7) * 7), Color.white());
  r.addSpacer();
}

// ---------- ロック画面：インライン ----------
function buildInline(w, D) {
  const next = D.habits.find(h => !h.done);
  const s = "HABIT " + D.doneCount + "/" + D.habits.length + " ・ " + (next ? "次: " + next.name : "すべて完了");
  addText(w, s, sys(12, "medium"));
}

function emptyWidget(w, accessory) {
  if (accessory) {
    addText(w, "習慣が未設定", sys(12, "semibold"));
    return w;
  }
  w.setPadding(14, 14, 14, 14);
  addText(w, "習慣が設定されていません", sys(14, "semibold"), P.ink).lineLimit = 2;
  w.addSpacer(5);
  addText(w, "Scriptable で ▶ →「習慣を編集」から追加してください。", sys(12), P.dim).lineLimit = 3;
  return w;
}

// ============================================================
// 行の部品
// ============================================================
// 点の状態：記録あり=1（黒）／なし=0（薄いグレー）／今日まだ=灰色の輪（記録を促す 1 件だけ赤い輪 "O"）
function dayStates(h, now, n) {
  const out = [];
  for (let k = n - 1; k >= 0; k--) {
    const on = h.days.has(ymd(dayStart(now, -k)));
    out.push(on ? 1 : k ? 0 : h.hl ? "O" : "r");
  }
  return out;
}

// 点の下の曜日の頭文字
function addWeekLetters(parent, now, n, pitch, size) {
  const row = hstack(parent);
  for (let k = n - 1; k >= 0; k--) {
    const c = hstack(row);
    c.size = new Size(pitch, 0);
    c.addSpacer();
    addText(c, WEEK1[dayStart(now, -k).getDay()], mono(size, k ? "" : "semibold"), k ? P.dim : P.ink);
    c.addSpacer();
  }
  return row;
}

// 連続日数（右寄せ）
function addStreak(parent, h, font, width) {
  const box = hstack(parent);
  box.size = new Size(width, 0);
  box.addSpacer();
  addText(box, h.streak + "D", font, h.streak ? P.ink : P.faint).minimumScaleFactor = 0.7;
  return box;
}

// 高さの予算に入る件数。入りきらなければ「+N件」の行も確保する
// タップで開く URL（Scriptable でこのスクリプトを開き、その習慣の今日を記録）
function recordUrl(name) {
  const base = URLScheme.forRunningScript();
  return base + (base.indexOf("?") >= 0 ? "&" : "?") + "habit=" + encodeURIComponent(name);
}

// ============================================================
// データ（記録 = { 習慣名: ["YYYY-MM-DD", ...] }）
// ============================================================
async function loadData() {
  const now = new Date();
  const rec = await loadRecords();
  const today = ymd(now);
  const habits = shown(await loadHabitList()).map(name => {
    const days = new Set(rec[name] || []);
    let month = 0;
    for (let k = 0; k < 28; k++) if (days.has(ymd(dayStart(now, -k)))) month++;
    return { name, days, done: days.has(today), streak: streak(days, now), month, hl: false };
  });
  const next = habits.find(h => !h.done);
  if (next) next.hl = true;   // まだの習慣のうち、上の 1 つだけ赤
  return { now, habits, doneCount: habits.filter(h => h.done).length, picks: await loadPicks() };
}

// 連続日数：今日が済んでいれば今日から、まだなら昨日から数える
function streak(days, now) {
  let k = days.has(ymd(now)) ? 0 : 1, n = 0;
  while (days.has(ymd(dayStart(now, -k)))) {
    n++;
    k++;
  }
  return n;
}

function store() {
  try {
    return FileManager.iCloud();
  } catch (e) {
    return FileManager.local();   // iCloud が使えない端末
  }
}

function recordPath(fm) {
  return fm.joinPath(fm.joinPath(fm.documentsDirectory(), DIR), "records.json");
}

// 記録の同期（2026-11-30 ユーザー指摘「iPhone と iPad で共有されない」）
// 1 つのファイル（records.json）を両方の端末が丸ごと書き換えると、iCloud の同期が遅れたとき
// 後から書いた端末の古い中身で、もう一方の記録が消える。そこで各端末は自分の変更（つけた・外した）だけを
// habit/log-<端末ID>.json に足していき、読むときに records.json（前の形）＋全端末の分を時刻順に重ねる
async function readJsonFile(fm, p, fallback) {
  if (!fm.fileExists(p)) return fallback;
  try {
    await fm.downloadFileFromiCloud(p);
    return JSON.parse(fm.readString(p));
  } catch (e) {
    return fallback;
  }
}

function logFiles(fm) {
  const dir = fm.joinPath(fm.documentsDirectory(), DIR);
  if (!fm.fileExists(dir)) return [];
  try {
    return fm.listContents(dir).filter(f => /^log-.+\.json$/.test(f)).map(f => fm.joinPath(dir, f));
  } catch (e) {
    return [];
  }
}

async function loadRecords() {
  const fm = store();
  const sets = {};
  const base = await readJsonFile(fm, recordPath(fm), {});
  if (base && typeof base === "object") Object.keys(base).forEach(k => { if (Array.isArray(base[k])) sets[k] = new Set(base[k]); });
  let logs = [];
  for (const p of logFiles(fm)) {
    const l = await readJsonFile(fm, p, []);
    if (Array.isArray(l)) logs = logs.concat(l);
  }
  logs.sort((a, b) => (a.t || 0) - (b.t || 0)).forEach(e => {
    if (!e || !e.h || !e.d) return;
    const set = sets[e.h] || (sets[e.h] = new Set());
    if (e.on) set.add(e.d);
    else set.delete(e.d);
  });
  const rec = {};
  Object.keys(sets).forEach(k => { if (sets[k].size) rec[k] = Array.from(sets[k]).sort().slice(-400); });
  return rec;
}

// この端末の ID（端末ごとの保存先に 1 回だけ作る）
function deviceId() {
  const fm = FileManager.local();
  const dir = fm.joinPath(fm.documentsDirectory(), DIR);
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
  const p = fm.joinPath(dir, "device-id.txt");
  if (fm.fileExists(p)) {
    const v = fm.readString(p).trim();
    if (v) return v;
  }
  const id = (Device.isPad() ? "ipad-" : "iphone-") + Math.random().toString(36).slice(2, 8);
  fm.writeString(p, id);
  return id;
}

function myLogPath(fm) {
  return fm.joinPath(fm.joinPath(fm.documentsDirectory(), DIR), "log-" + deviceId() + ".json");
}

// 習慣の一覧（▶ →「習慣を編集」で保存したもの。無ければ CONFIG.habits）
function habitPath(fm) {
  return fm.joinPath(fm.joinPath(fm.documentsDirectory(), DIR), "habits.json");
}

async function loadHabitList() {
  const fm = store();
  const p = habitPath(fm);
  if (!fm.fileExists(p)) return CONFIG.habits.slice();
  try {
    await fm.downloadFileFromiCloud(p);
    const list = JSON.parse(fm.readString(p));
    return Array.isArray(list) ? list.map(String) : CONFIG.habits.slice();
  } catch (e) {
    return CONFIG.habits.slice();
  }
}

// 中・大・特大に出す習慣（▶ →「表示する習慣を選ぶ」）。habit/medium.json・large.json・extraLarge.json
function pickPath(fm, family) {
  return fm.joinPath(fm.joinPath(fm.documentsDirectory(), DIR), family + ".json");
}

async function loadPick(family) {
  const fm = store();
  const p = pickPath(fm, family);
  if (!fm.fileExists(p)) return [];
  try {
    await fm.downloadFileFromiCloud(p);
    const list = JSON.parse(fm.readString(p));
    return Array.isArray(list) ? list.map(String) : [];
  } catch (e) {
    return [];
  }
}

async function loadPicks() {
  const out = {};
  for (const f of Object.keys(PICK_MAX)) out[f] = await loadPick(f);
  return out;
}

function savePick(family, list) {
  const fm = store();
  const dir = fm.joinPath(fm.documentsDirectory(), DIR);
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
  fm.writeString(pickPath(fm, family), JSON.stringify(list));
}

// サイズを選ぶ → タップで ✓ を付け外し（選んだ順に上から並ぶ）→「保存して閉じる」
async function pickMenu() {
  const fams = ["medium", "large"].concat(Device.isPad() ? ["extraLarge"] : []);
  const f = await sheet("どのサイズに出す習慣を選びますか", fams.map(x => PICK_LABEL[x] + "（最大 " + PICK_MAX[x] + " 個）"));
  if (f < 0) return;
  await pickFor(fams[f]);
}

async function pickFor(family) {
  const max = PICK_MAX[family], label = PICK_LABEL[family];
  const all = await loadHabitList();
  let pick = (await loadPick(family)).filter(n => all.includes(n));
  for (;;) {
    const labels = all.map(n => (pick.includes(n) ? "✓ " + (pick.indexOf(n) + 1) + "  " : "　 ") + n);
    const k = await sheet(label + "サイズに出す習慣（最大 " + max + " 個・選んだ順に上から）", labels.concat(["保存して閉じる", "選択を外す（上から " + max + " 個）"]));
    if (k < 0) return;
    if (k === all.length) break;
    if (k === all.length + 1) { pick = []; break; }
    const n = all[k];
    if (pick.includes(n)) pick = pick.filter(x => x !== n);
    else if (pick.length >= max) await notice("最大 " + max + " 個です", "ほかの習慣の ✓ を外してから選んでください。");
    else pick.push(n);
  }
  savePick(family, pick);
}

function saveHabitList(list) {
  const fm = store();
  const dir = fm.joinPath(fm.documentsDirectory(), DIR);
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
  fm.writeString(habitPath(fm), JSON.stringify(list));
}

// 今の記録との差（つけた・外した）だけを、この端末のログに足す。ログは 400 日より古い日付を捨てる
async function saveRecords(rec) {
  const fm = store();
  const dir = fm.joinPath(fm.documentsDirectory(), DIR);
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
  const cur = await loadRecords();
  const t = Date.now();
  const add = [];
  new Set(Object.keys(cur).concat(Object.keys(rec))).forEach(h => {
    const a = new Set(cur[h] || []), b = new Set(rec[h] || []);
    b.forEach(d => { if (!a.has(d)) add.push({ h, d, on: true, t }); });
    a.forEach(d => { if (!b.has(d)) add.push({ h, d, on: false, t }); });
  });
  if (!add.length) return;
  const p = myLogPath(fm);
  const old = await readJsonFile(fm, p, []);
  const oldest = ymd(dayStart(new Date(), -400));
  fm.writeString(p, JSON.stringify((Array.isArray(old) ? old : []).concat(add).filter(e => e.d >= oldest)));
}

// その日の記録をつける / 外す
async function setRecord(name, date, on) {
  const rec = await loadRecords();
  const key = ymd(date);
  const list = (rec[name] || []).filter(d => d !== key);
  if (on) list.push(key);
  rec[name] = list.sort();
  await saveRecords(rec);
}

// ▶ →「同期の状態を確認」：iCloud を使っているか・端末ごとの記録の数と最後に書いた時刻
async function syncInfo() {
  let cloud = true;
  try {
    FileManager.iCloud();
  } catch (e) {
    cloud = false;
  }
  const fm = store();
  const lines = ["保存先：" + (cloud ? "iCloud（iPhone と iPad で共有）" : "この端末だけ（iCloud が使えません）"), "この端末：" + deviceId()];
  for (const p of logFiles(fm)) {
    const l = await readJsonFile(fm, p, []);
    const last = Array.isArray(l) && l.length ? new Date(Math.max(...l.map(e => e.t || 0))) : null;
    lines.push(p.split("/").pop().replace(/^log-|\.json$/g, "") + "：" + (Array.isArray(l) ? l.length : 0) + " 件" + (last ? "（最後 " + md(last) + " " + hm(last) + "）" : ""));
  }
  if (!cloud) lines.push("", "Scriptable の設定 →「iCloud Drive」をオンにしてください。iPhone の 設定 → Apple アカウント → iCloud → iCloud Drive で Scriptable もオンに。");
  await notice("同期の状態", lines.join("\n"));
}

function ymd(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }

// 日付の変わり目で更新（記録を反映するため最長 30 分）
function nextRefresh(D) {
  const now = D.now.getTime();
  return new Date(Math.max(now + 60 * 1000, Math.min(dayStart(D.now, 1).getTime() + 60 * 1000, now + 30 * 60 * 1000)));
}

// ============================================================
// 記録の操作（アプリ内）
// ============================================================
// ウィジェットのタップから：今日の記録をつける（済みなら取り消すか聞く）
async function recordToday(name) {
  if (!(await loadHabitList()).includes(name)) {
    await notice("習慣が見つかりません", "「" + name + "」は習慣の一覧にありません。▶ →「習慣を編集」で確かめてください。");
    return;
  }
  const D = await loadData();
  const h = D.habits.find(x => x.name === name) || { done: false };
  if (h.done) {
    const a = new Alert();
    a.title = name;
    a.message = "今日はもう記録済みです。取り消しますか？";
    a.addDestructiveAction("取り消す");
    a.addCancelAction("そのまま");
    if ((await a.presentAlert()) !== 0) return;
    await setRecord(name, D.now, false);
    await notice(name, "今日の記録を取り消しました。");
    return;
  }
  await setRecord(name, D.now, true);
  const after = await loadData();
  const x = after.habits.find(v => v.name === name);
  await notice("✓ " + name, "今日の記録をつけました。連続 " + (x ? x.streak : 1) + " 日");
}

// ▶ メニューから：習慣を選んで今日を記録
async function recordMenu() {
  const D = await loadData();
  const today = ymd(D.now), rec = await loadRecords();
  const all = (await loadHabitList()).map(name => ({ name, done: (rec[name] || []).includes(today) }));
  if (!all.length) return notice("習慣がありません", "▶ →「習慣を編集」から追加してください。");
  const i = await sheet("今日の記録", all.map(h => (h.done ? "✓ " : "○ ") + h.name));
  if (i >= 0) await recordToday(all[i].name);
}

// ▶ メニューから：過去 7 日のどこかを付け外し
async function fixMenu() {
  const list = await loadHabitList();
  if (!list.length) return notice("習慣がありません", "▶ →「習慣を編集」から追加してください。");
  const i = await sheet("記録を直す習慣", list);
  if (i < 0) return;
  const name = list[i];
  const D = await loadData();
  const days = new Set((await loadRecords())[name] || []);
  const opts = [];
  for (let k = 0; k < 7; k++) {
    const d = dayStart(D.now, -k);
    opts.push({ d, on: days.has(ymd(d)) });
  }
  const j = await sheet(name + "：付け外しする日", opts.map(o => (o.on ? "✓ " : "○ ") + md(o.d) + " " + WEEK[o.d.getDay()]));
  if (j < 0) return;
  await setRecord(name, opts[j].d, !opts[j].on);
  await notice(name, md(opts[j].d) + " の記録を" + (opts[j].on ? "外しました。" : "つけました。"));
}

// ▶ メニューから：習慣の追加・名前の変更・並べ替え・削除
async function editMenu() {
  const list = await loadHabitList();
  const i = await sheet("習慣を編集（いま " + list.length + " 個）", ["追加する", "名前を変える", "並べ替える", "削除する", "通知を設定する"]);
  if (i === 0) return addHabit(list);
  if (i < 0 || !list.length) return;
  if (i === 4) return notifyMenu(list);
  const j = await sheet(["", "名前を変える習慣", "動かす習慣", "削除する習慣"][i], list);
  if (j < 0) return;
  if (i === 1) return renameHabit(list, j);
  if (i === 2) return moveHabit(list, j);
  return deleteHabit(list, j);
}

// 名前の入力（カンマは Parameter の区切りなので使えない）
async function askName(title, text) {
  const a = new Alert();
  a.title = title;
  a.message = "例：ストレッチ、英単語、早寝";
  a.addTextField("習慣の名前", text || "");
  a.addAction("決定");
  a.addCancelAction("キャンセル");
  if ((await a.presentAlert()) !== 0) return null;
  const name = String(a.textFieldValue(0) || "").replace(/[,、]/g, " ").replace(/\s+/g, " ").trim();
  if (!name) {
    await notice("名前が空です", "習慣の名前を入れてください。");
    return null;
  }
  return name;
}

async function addHabit(list) {
  const name = await askName("習慣を追加");
  if (!name) return;
  if (list.includes(name)) return notice("同じ名前があります", "「" + name + "」はもう一覧にあります。");
  list.push(name);
  saveHabitList(list);
  await notice("追加しました", "「" + name + "」を一覧のいちばん下に追加しました。");
}

// 名前を変えたら記録も新しい名前へ移す
async function renameHabit(list, j) {
  const old = list[j];
  const name = await askName("名前を変える", old);
  if (!name || name === old) return;
  if (list.includes(name)) return notice("同じ名前があります", "「" + name + "」はもう一覧にあります。");
  const rec = await loadRecords();
  if (rec[old]) {
    rec[name] = Array.from(new Set((rec[name] || []).concat(rec[old]))).sort();
    delete rec[old];
    await saveRecords(rec);
  }
  const ns = await loadNotify();
  if (ns[old]) {
    ns[name] = ns[old];
    delete ns[old];
    saveNotify(ns);
  }
  list[j] = name;
  saveHabitList(list);
  await notice("名前を変えました", "「" + old + "」→「" + name + "」。記録は引き継いでいます。");
}

async function moveHabit(list, j) {
  const k = await sheet("「" + list[j] + "」を動かす", ["いちばん上へ", "1 つ上へ", "1 つ下へ", "いちばん下へ"]);
  if (k < 0) return;
  const [name] = list.splice(j, 1);
  const to = [0, Math.max(0, j - 1), Math.min(list.length, j + 1), list.length][k];
  list.splice(to, 0, name);
  saveHabitList(list);
  await notice("並べ替えました", list.map((h, n) => (n + 1) + ". " + h).join("\n"));
}

// 一覧から外すだけ。記録は残すので、同じ名前で追加すると戻る
async function deleteHabit(list, j) {
  const name = list[j];
  const a = new Alert();
  a.title = "「" + name + "」を削除しますか？";
  a.message = "一覧から外します。記録は残るので、同じ名前で追加し直すと元に戻ります。";
  a.addDestructiveAction("削除する");
  a.addCancelAction("キャンセル");
  if ((await a.presentAlert()) !== 0) return;
  list.splice(j, 1);
  saveHabitList(list);
  const ns = await loadNotify();
  if (ns[name]) {
    delete ns[name];
    saveNotify(ns);
  }
  await notice("削除しました", "「" + name + "」を一覧から外しました。");
}

// ============================================================
// 通知（habit/notify.json = { 習慣名: { time: "22:00", mode: "app" | "auto" } }）
//   app ：Scriptable が 7 日先まで予約する。動くたびに組み直し、今日済みなら今日の分を外す
//   auto：ショートカットのオートメーションがその時刻に Run Script（Parameter に習慣名）→ まだなら今すぐ通知
// ============================================================
const NOTIFY_ID = "habit-notify:";
const NOTIFY_DAYS = 7;

function notifyPath(fm) {
  return fm.joinPath(fm.joinPath(fm.documentsDirectory(), DIR), "notify.json");
}

async function loadNotify() {
  const fm = store();
  const p = notifyPath(fm);
  if (!fm.fileExists(p)) return {};
  try {
    await fm.downloadFileFromiCloud(p);
    const ns = JSON.parse(fm.readString(p));
    return ns && typeof ns === "object" && !Array.isArray(ns) ? ns : {};
  } catch (e) {
    return {};
  }
}

function saveNotify(ns) {
  const fm = store();
  const dir = fm.joinPath(fm.documentsDirectory(), DIR);
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
  fm.writeString(notifyPath(fm), JSON.stringify(ns));
}

// 「22:00」「22時」「7:5」「２２：３０」→ "22:00" など。読めなければ null
function parseTime(text) {
  const t = String(text || "").replace(/[０-９：]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).trim();
  const m = t.match(/^(\d{1,2})\s*(?:[:時]\s*(\d{1,2})?\s*分?)?$/);
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2] || 0);
  return h < 24 && mi < 60 ? pad2(h) + ":" + pad2(mi) : null;
}

function notifyLabel(n) {
  return n ? n.time + (n.mode === "auto" ? "（オートメーション）" : "（予約）") : "なし";
}

async function notifyMenu(list) {
  const ns = await loadNotify();
  const j = await sheet("通知を設定する習慣", list.map(n => n + "　" + notifyLabel(ns[n])));
  if (j < 0) return;
  const name = list[j];
  const a = new Alert();
  a.title = name + "：通知の時刻";
  a.message = "例：22:00（空にすると通知を外します）";
  a.addTextField("22:00", ns[name] ? ns[name].time : "");
  a.addAction("決定");
  a.addCancelAction("キャンセル");
  if ((await a.presentAlert()) !== 0) return;
  const raw = String(a.textFieldValue(0) || "").trim();
  if (!raw) {
    delete ns[name];
    saveNotify(ns);
    return notice("通知を外しました", "「" + name + "」の通知はもう鳴りません。オートメーションを作っていたら、ショートカットアプリで消してください。");
  }
  const time = parseTime(raw);
  if (!time) return notice("時刻を読めません", "「" + raw + "」→ 22:00 のように入れてください。");
  const k = await sheet(name + " " + time + "：通知の方式", ["Scriptable の予約（設定はここだけ・記録済みでも鳴ることがある）", "ショートカットのオートメーション（記録済みなら鳴らない）"]);
  if (k < 0) return;
  ns[name] = { time, mode: k === 1 ? "auto" : "app" };
  saveNotify(ns);
  if (k === 1) {
    await notice("オートメーションを作ってください", "ショートカット → オートメーション → ＋ →「時刻」" + time + "・毎日・すぐに実行 →「Run Script」でこのスクリプトを選び、Parameter に「" + name + "」と入れる。\n詳しくは HABIT-NOTIFY.md。");
  } else {
    await notice("通知を設定しました", "毎日 " + time + " に「" + name + "」の通知が鳴ります（今日済みなら今日は鳴りません）。");
  }
}

// 予約の組み直し（app の習慣だけ）。このスクリプトが動くたびに呼ぶ
async function syncNotifications() {
  try {
    const ns = await loadNotify();
    const names = await loadHabitList();
    const rec = await loadRecords();
    const old = (await Notification.allPending()).map(n => n.identifier).filter(id => id.indexOf(NOTIFY_ID) === 0);
    if (old.length) await Notification.removePending(old);
    const now = new Date();
    for (const name of names) {
      const n = ns[name];
      if (!n || n.mode !== "app" || !parseTime(n.time)) continue;
      const [h, m] = n.time.split(":").map(Number);
      const done = new Set(rec[name] || []);
      for (let k = 0; k < NOTIFY_DAYS; k++) {
        const d = dayStart(now, k);
        d.setHours(h, m, 0, 0);
        if (d <= now || done.has(ymd(d))) continue;
        const note = habitNote(name);
        note.identifier = NOTIFY_ID + name + ":" + ymd(d);
        note.setTriggerDate(d);
        await note.schedule();
      }
    }
  } catch (e) {
    // 通知が使えなくてもウィジェットは描く
  }
}

function habitNote(name) {
  const note = new Notification();
  note.title = name;
  note.body = "今日はまだ記録がありません（タップで記録）";
  note.threadIdentifier = "habit";
  note.openURL = recordUrl(name);
  return note;
}

// オートメーションから：Parameter の習慣（カンマ区切りで複数可）のうち、今日まだのものを今すぐ通知
async function notifyNow(param) {
  const names = await loadHabitList();
  const rec = await loadRecords();
  const today = ymd(new Date());
  const out = [];
  for (const name of String(param).split(/[,、\n]/).map(x => x.trim()).filter(Boolean)) {
    if (!names.includes(name) || (rec[name] || []).includes(today)) continue;
    await habitNote(name).schedule();
    out.push(name);
  }
  return out;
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
// 点の列。1＝記録した日（黒）／0＝まだの日（薄いグレー）／"r"＝今日まだ（灰色の輪）／"O"＝今日まだ・赤い輪（1 件だけ）。
// クリア表示（色が消える）では、記録した日を大きく・まだの日を小さく（2026-12-02 ユーザー指摘「印が見えにくい」）
function addDotRow(parent, states, pitch) {
  const size = new Size(states.length * pitch, pitch);
  const cv = canvas(size);
  const d = pitch * 0.68, lw = Math.max(1, pitch * 0.1), ring = pitch * 0.68 - lw;
  states.forEach((st, i) => {
    const cx = (i + 0.5) * pitch, cy = pitch / 2;
    if (st === "r" || st === "O") {
      cv.stroke(st === "O" ? P.accent : P.faint, lw).strokeEllipse(new Rect(cx - ring / 2, cy - ring / 2, ring, ring));
    } else {
      const dd = GLASS ? pitch * (st === 1 ? 0.9 : 0.4) : d;
      cv.fill(st === 1 ? P.ink : P.ghost).fillEllipse(new Rect(cx - dd / 2, cy - dd / 2, dd, dd));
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
  const opts = [["今日の記録をつける", "record"], ["過去 7 日の記録を直す", "fix"], ["習慣を編集", "edit"], ["表示する習慣を選ぶ", "pick"], ["小", "small"], ["中", "medium"], ["大", "large"]];
  if (Device.isPad()) opts.push(["特大", "extraLarge"]);
  opts.push(["ロック画面（長方形）", "accessoryRectangular"], ["透明背景を設定", "setup-clear"], ["同期の状態を確認", "sync"]);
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
  // ウィジェットのタップ（URL に habit=名前）なら、その習慣の今日を記録する
  const LINK = (args.queryParameters || {}).habit;
  const FROM_SHORTCUT = args.shortcutParameter != null && String(args.shortcutParameter).trim() !== "";
  const family = LINK || FROM_SHORTCUT ? null : config.widgetFamily || (config.runsInApp ? await chooseAction() : "medium");
  if (FROM_SHORTCUT) {
    await notifyNow(args.shortcutParameter);
  } else if (LINK) {
    await recordToday(LINK);
  } else if (family === "record") {
    await recordMenu();
  } else if (family === "fix") {
    await fixMenu();
  } else if (family === "edit") {
    await editMenu();
  } else if (family === "pick") {
    await pickMenu();
  } else if (family === "sync") {
    await syncInfo();
  } else if (family === "setup-clear") {
    await setupClear();
  } else if (family) {
    const widget = await makeWidget(family);
    if (config.runsInApp) await preview(widget, family);
    else Script.setWidget(widget);
  }
  await syncNotifications();
  Script.complete();
}
