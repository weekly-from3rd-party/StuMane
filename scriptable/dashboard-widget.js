// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: th-large;

/* ============================================================
   DASHBOARD ― 特大（iPad）のウィジェット 1 つに、ほかのウィジェットを並べる
   ------------------------------------------------------------
   calendar / countdown / habit / todo / clock / launcher / hourglass の
   中サイズ・大サイズを、そのままの見た目で 2〜4 個並べます（Scriptable 用）。

   準備
     この 7 本を、Scriptable に次の名前で保存しておいてください（名前が違うと読み込めません）
       calendar / countdown / habit / todo / clock / launcher / hourglass
     どれかを直したら、そのスクリプトを貼り替えるだけで DASHBOARD にも反映されます。

   並べ方（▶ →「並べ方を選ぶ」でいつでも切り替え）
     A：中 × 4（2×2）   B：大 1（左）＋ 中 2（右）
     C：大 2（左右）     D：中 2（左）＋ 大 1（右）
     E：3 列。列ごとに「縦長（大を細い列に）」か「小 × 2」（▶ →「枠の中身を選ぶ」のいちばん下で切り替え）

   枠の中身（▶ →「枠の中身を選ぶ」）
     枠ごとにスクリプトと、そのスクリプトに渡す Parameter（例：学校／iPad／クリア）を選べます。
     並べ方ごとに覚えているので、切り替えても元に戻せます。設定は iCloud（dashboard/layout.json）。

   中のウィジェットの編集（▶ →「中のウィジェットを編集」）
     並べているスクリプトのメニュー（それぞれの ▶ と同じ）を開きます。
     習慣・カウントダウン・アプリ・カレンダーのグループなどの編集は、そこから。

   ウィジェット設定の「Parameter」（任意・カンマ区切り）
     A〜E   … このウィジェットだけ並べ方を変える（複数の DASHBOARD を置くとき）
     dark   … 暗色（すべての枠に渡す）
     クリア … ホーム画面の「クリア」表示向け（すべての枠に渡す）
   ============================================================ */

const DIR = "dashboard";
const NAMES = ["calendar", "countdown", "habit", "todo", "clock", "launcher", "hourglass"];
const LABEL = { calendar: "カレンダー", countdown: "カウントダウン", habit: "習慣", todo: "TODO", clock: "時計", launcher: "ランチャー", hourglass: "砂時計" };

// 並べ方：列ごとに枠のサイズ（m＝中・L＝大）。枠の番号は左の列の上から
// E は 3 列。列ごとに「縦長（大を細い列に）」か「小 × 2」を選ぶ（▶ →「枠の中身を選ぶ」の下の行で切り替え）。
// E の枠は列ごとに 3 つ（縦長・小の上・小の下）を覚えておき、形を切り替えても中身が残るようにする
const LAYOUTS = {
  A: { title: "中 × 4（2×2）", cols: [["m", "m"], ["m", "m"]] },
  B: { title: "大 1（左）＋ 中 2（右）", cols: [["L"], ["m", "m"]] },
  C: { title: "大 2（左右）", cols: [["L"], ["L"]] },
  D: { title: "中 2（左）＋ 大 1（右）", cols: [["m", "m"], ["L"]] },
  E: { title: "3 列（列ごとに 縦長 か 小×2）", three: true },
};
const DEFAULT_SLOTS = {
  A: ["calendar", "countdown", "habit", "todo"],
  B: ["calendar", "countdown", "habit"],
  C: ["calendar", "launcher"],
  D: ["clock", "todo", "launcher"],
  E: ["calendar", "calendar", "todo", "habit", "habit", "clock", "countdown", "countdown", "hourglass"],
};
const DEFAULT_E = ["T", "S", "T"];

// 特大（iPad 11 インチ）715×342pt を、1pt の罫線で分ける。
// 枠に背景を塗らない（クリア表示では、ウィジェット本体の背景は消えるが枠の背景は白一色で残り、白い文字が見えなくなる）
const W = 715, H = 342, LINE = 1;
const COL_W = Math.floor((W - LINE) / 2), MED_H = Math.floor((H - LINE) / 2);
const COL3_W = Math.floor((W - 2 * LINE) / 3);

// ---------- パラメータ ----------
const PARAMS = String(args.widgetParameter || "")
  .split(/[,、]/).map(s => s.trim()).filter(Boolean);
const THEME = PARAMS.some(p => /^dark$/i.test(p)) ? "dark" : "light";
const GLASS = PARAMS.some(p => /^(クリア|glass)$/i.test(p));
const FORCE = (PARAMS.find(p => /^[A-E]$/i.test(p)) || "").toUpperCase();
const PASS = PARAMS.filter(p => /^(dark|クリア|glass)$/i.test(p));   // すべての枠に渡す

const P = THEME === "dark"
  ? { bg: new Color("#0f0f0f"), ink: new Color("#f2f2f2"), dim: new Color("#a8a8a5"), rule: new Color("#ffffff", GLASS ? 0.5 : 0.18) }
  : { bg: new Color("#ffffff"), ink: new Color("#0d0d0d"), dim: new Color("#5c5c59"), rule: new Color("#0d0d0d", GLASS ? 0.5 : 0.16) };

// ============================================================
// 設定（iCloud の dashboard/layout.json = { layout: "A", slots: { A: [{ w, p }], … } }）
// ============================================================
function store() {
  try {
    return FileManager.iCloud();
  } catch (e) {
    return FileManager.local();
  }
}

function layoutPath(fm) {
  return fm.joinPath(fm.joinPath(fm.documentsDirectory(), DIR), "layout.json");
}

async function loadSettings() {
  const fm = store();
  const p = layoutPath(fm);
  let s = {};
  if (fm.fileExists(p)) {
    try {
      await fm.downloadFileFromiCloud(p);
      s = JSON.parse(fm.readString(p)) || {};
    } catch (e) {
      s = {};
    }
  }
  const layout = LAYOUTS[s.layout] ? s.layout : "A";
  const slots = {};
  Object.keys(LAYOUTS).forEach(k => {
    const saved = (s.slots && Array.isArray(s.slots[k])) ? s.slots[k] : [];
    slots[k] = DEFAULT_SLOTS[k].map((w, i) => {
      const x = saved[i];
      return x && NAMES.includes(x.w) ? { w: x.w, p: String(x.p || "") } : { w, p: "" };
    });
  });
  const e = Array.isArray(s.e) && s.e.length === 3 ? s.e.map(x => (x === "S" ? "S" : "T")) : DEFAULT_E.slice();
  return { layout, slots, e };
}

// 並べ方の列：[{ width, items: [{ kind: L|m|T|s, idx }] }]（idx は slots の何番目か）
function columns(settings, layout) {
  if (!LAYOUTS[layout].three) {
    let k = 0;
    return LAYOUTS[layout].cols.map(col => ({ width: COL_W, items: col.map(kind => ({ kind, idx: k++ })) }));
  }
  return settings.e.map((t, c) => ({
    width: COL3_W,
    items: t === "T" ? [{ kind: "T", idx: c * 3 }] : [{ kind: "s", idx: c * 3 + 1 }, { kind: "s", idx: c * 3 + 2 }],
  }));
}

const KIND = {
  L: { family: "large", tall: true, name: "大" },
  m: { family: "medium", tall: false, name: "中" },
  T: { family: "large", tall: true, name: "縦長" },
  s: { family: "small", tall: false, name: "小" },
};

function saveSettings(s) {
  const fm = store();
  const dir = fm.joinPath(fm.documentsDirectory(), DIR);
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
  fm.writeString(layoutPath(fm), JSON.stringify(s));
}

// 枠の名前（例：左上（中）・中央下（小））
function slotNames(settings, layout) {
  const cols = columns(settings, layout);
  const sides = cols.length === 3 ? ["左", "中央", "右"] : ["左", "右"];
  const out = [];
  cols.forEach((col, c) => col.items.forEach((it, r) => {
    out.push({ idx: it.idx, label: sides[c] + (col.items.length > 1 ? (r ? "下" : "上") : "") + "（" + KIND[it.kind].name + "）" });
  }));
  return out;
}

// ============================================================
// ほかのスクリプトを読み込んで、枠の中に描いてもらう
// ============================================================
// スクリプトは Scriptable のフォルダ（iCloud を使っていればそちら）に「名前.js」で入っている。
// 中身を非同期関数として実行し、args・config・ListWidget・URLScheme をこの枠用のものに差し替える。
// 各スクリプトは __DASH__ があると自分では表示せず、makeWidget を貸す（ファイルの最後）
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

function scriptPath(name) {
  for (const fm of [store(), FileManager.local()]) {
    const p = fm.joinPath(fm.documentsDirectory(), name + ".js");
    if (fm.fileExists(p)) return { fm, p };
  }
  return null;
}

// 枠（スタック）を ListWidget の代わりに渡すための入れ物。ListWidget にしか無いものは受け取って捨てる
function slotWidget(stack) {
  const w = { refreshAfterDate: null, backgroundImage: null, addAccessoryWidgetBackground: false };
  ["addStack", "addText", "addImage", "addDate", "addSpacer", "setPadding", "layoutHorizontally", "layoutVertically",
    "topAlignContent", "centerAlignContent", "bottomAlignContent"].forEach(m => { w[m] = (...a) => stack[m](...a); });
  ["url", "spacing"].forEach(k => Object.defineProperty(w, k, {
    get: () => stack[k], set: v => { stack[k] = v; }, enumerable: true,
  }));
  w.backgroundColor = null;   // 各スクリプトの背景（白）は枠に塗らない。本体の背景を使う
  return w;
}

async function drawInto(stack, slot, family, width) {
  const found = scriptPath(slot.w);
  if (!found) throw new Error("「" + slot.w + "」というスクリプトが見つかりません");
  await found.fm.downloadFileFromiCloud(found.p);
  const src = found.fm.readString(found.p);
  if (src.indexOf("__DASH__") < 0) throw new Error("「" + slot.w + "」のコードが古いので、最新に貼り替えてください");
  const param = slot.p.split(/[,、]/).map(s => s.trim()).filter(Boolean).concat(PASS).join(",");
  const w = slotWidget(stack);
  const fakeArgs = { widgetParameter: param || null, queryParameters: {}, shortcutParameter: null, plainTexts: [], urls: [], fileURLs: [], images: [] };
  const fakeConfig = { runsInWidget: true, runsInApp: false, runsWithSiri: false, runsInActionExtension: false, runsInAccessoryWidget: false, widgetFamily: family };
  const fakeLW = function () { return w; };
  const fakeScheme = { forRunningScript: () => "scriptable:///run?scriptName=" + encodeURIComponent(slot.w) };
  const dash = { width };   // 枠の幅（狭い列ではランチャーがタイルを縮める）
  await new AsyncFunction("__DASH__", "args", "config", "ListWidget", "URLScheme", src)(dash, fakeArgs, fakeConfig, fakeLW, fakeScheme);
  if (typeof dash.makeWidget !== "function") throw new Error("「" + slot.w + "」を読み込めませんでした");
  await dash.makeWidget(family);
  return w.refreshAfterDate;
}

function rule(parent, size) {
  const r = parent.addStack();
  r.size = size;
  r.backgroundColor = P.rule;
}

function errorSlot(stack, slot, e) {
  stack.setPadding(12, 14, 12, 14);
  stack.layoutVertically();
  const t = stack.addText(slot.w.toUpperCase());
  t.font = Font.semiboldMonospacedSystemFont(11);
  t.textColor = P.dim;
  stack.addSpacer(6);
  const m = stack.addText(String(e && e.message || e));
  m.font = Font.systemFont(13);
  m.textColor = P.ink;
  m.lineLimit = 4;
  stack.addSpacer();
}

// ============================================================
// ウィジェット
// ============================================================
async function makeWidget(settings) {
  const layout = FORCE || settings.layout;
  const slots = settings.slots[layout];
  const w = new ListWidget();
  w.setPadding(0, 0, 0, 0);
  w.backgroundColor = P.bg;
  const row = w.addStack();
  row.layoutHorizontally();
  let refresh = null;
  for (const [ci, col] of columns(settings, layout).entries()) {
    if (ci) rule(row, new Size(LINE, H));
    const c = row.addStack();
    c.layoutVertically();
    for (const [ri, it] of col.items.entries()) {
      if (ri) rule(c, new Size(col.width, LINE));
      const slot = slots[it.idx];
      const kind = KIND[it.kind];
      const s = c.addStack();
      s.size = new Size(col.width, kind.tall ? H : MED_H);
      s.setPadding(16, 16, 16, 16);   // ListWidget と同じ初期値（各スクリプトが上書きする）
      s.layoutVertically();
      try {
        const r = await drawInto(s, slot, kind.family, col.width);
        if (r instanceof Date && (!refresh || r < refresh)) refresh = r;
      } catch (e) {
        errorSlot(s, slot, e);
      }
    }
  }
  w.refreshAfterDate = refresh || new Date(Date.now() + 15 * 60 * 1000);
  return w;
}

// ============================================================
// アプリ内メニュー
// ============================================================
async function sheet(title, labels) {
  const a = new Alert();
  a.title = title;
  labels.forEach(l => a.addAction(l));
  a.addCancelAction("キャンセル");
  return a.presentSheet();
}

async function pickLayout(settings) {
  const keys = Object.keys(LAYOUTS);
  const i = await sheet("並べ方を選ぶ（いま " + settings.layout + "）", keys.map(k => k + "：" + LAYOUTS[k].title));
  if (i < 0) return;
  settings.layout = keys[i];
  saveSettings(settings);
}

async function pickSlots(settings) {
  for (;;) {
    const layout = settings.layout;
    const names = slotNames(settings, layout);
    const sl = settings.slots[layout];
    const labels = names.map(n => n.label + "：" + LABEL[sl[n.idx].w] + (sl[n.idx].p ? "（" + sl[n.idx].p + "）" : ""));
    // 3 列のときは、下に列の形の切り替え（縦長 ⇄ 小×2）
    const toggles = LAYOUTS[layout].three ? ["左", "中央", "右"].map((x, c) => x + "の列の形：" + (settings.e[c] === "T" ? "縦長 → 小×2 にする" : "小×2 → 縦長 にする")) : [];
    const i = await sheet("枠の中身を選ぶ（並べ方 " + layout + "）", labels.concat(toggles));
    if (i < 0) return;
    if (i >= names.length) {
      const c = i - names.length;
      settings.e[c] = settings.e[c] === "T" ? "S" : "T";
      saveSettings(settings);
      continue;
    }
    const idx = names[i].idx;
    const slot = sl[idx];
    const k = await sheet(names[i].label + "に入れるもの", NAMES.map(n => (n === slot.w ? "✓ " : "　 ") + LABEL[n] + "（" + n + "）"));
    if (k < 0) continue;
    const a = new Alert();
    a.title = LABEL[NAMES[k]] + " に渡す Parameter";
    a.message = "空でもかまいません。例：カレンダーのグループ名・ランチャーのセット名・習慣名・都市名";
    a.addTextField("Parameter", NAMES[k] === slot.w ? slot.p : "");
    a.addAction("決定");
    a.addCancelAction("キャンセル");
    if ((await a.presentAlert()) !== 0) continue;
    sl[idx] = { w: NAMES[k], p: String(a.textFieldValue(0) || "").trim() };
    saveSettings(settings);
  }
}

// ▶ →「中のウィジェットを編集」：並べているスクリプトのメニュー（それぞれの ▶ と同じ。習慣・カウントダウン・
// アプリ・カレンダーのグループの編集など）を開く。そのスクリプトを Scriptable で実行し直す
async function editInner(settings) {
  const layout = settings.layout;
  const used = [];
  slotNames(settings, layout).forEach(n => { const w = settings.slots[layout][n.idx].w; if (!used.includes(w)) used.push(w); });
  const rest = NAMES.filter(n => !used.includes(n));
  const list = used.concat(rest);
  const i = await sheet("どのウィジェットを編集しますか（上が並べ方 " + layout + " に入っているもの）", list.map(n => LABEL[n] + "（" + n + "）"));
  if (i < 0) return;
  if (!scriptPath(list[i])) {
    const a = new Alert();
    a.title = "「" + list[i] + "」が見つかりません";
    a.message = "Scriptable にこの名前のスクリプトがあるか確かめてください。";
    a.addAction("OK");
    await a.presentAlert();
    return;
  }
  Safari.open("scriptable:///run?scriptName=" + encodeURIComponent(list[i]));
}

async function chooseAction() {
  const opts = [["プレビュー（特大）", "preview"], ["並べ方を選ぶ", "layout"], ["枠の中身を選ぶ", "slots"], ["中のウィジェットを編集", "edit"]];
  const i = await sheet("DASHBOARD", opts.map(o => o[0]));
  return i >= 0 ? opts[i][1] : null;
}

// ============================================================
// 実行（ファイルの最後に置くこと）
// ============================================================
const SETTINGS = await loadSettings();
const action = config.runsInWidget ? "widget" : config.runsInApp ? await chooseAction() : "widget";
if (action === "layout") {
  await pickLayout(SETTINGS);
} else if (action === "slots") {
  await pickSlots(SETTINGS);
} else if (action === "edit") {
  await editInner(SETTINGS);
} else if (action) {
  const widget = await makeWidget(SETTINGS);
  if (action === "preview") {
    if (typeof widget.presentExtraLarge === "function") await widget.presentExtraLarge();
    else await widget.presentLarge();
  } else {
    Script.setWidget(widget);
  }
}
Script.complete();
