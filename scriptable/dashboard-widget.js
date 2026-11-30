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

   枠の中身（▶ →「枠の中身を選ぶ」）
     枠ごとにスクリプトと、そのスクリプトに渡す Parameter（例：学校／iPad／クリア）を選べます。
     並べ方ごとに覚えているので、切り替えても元に戻せます。設定は iCloud（dashboard/layout.json）。

   ウィジェット設定の「Parameter」（任意・カンマ区切り）
     A〜D   … このウィジェットだけ並べ方を変える（複数の DASHBOARD を置くとき）
     dark   … 暗色（すべての枠に渡す）
     クリア … ホーム画面の「クリア」表示向け（すべての枠に渡す）
   ============================================================ */

const DIR = "dashboard";
const NAMES = ["calendar", "countdown", "habit", "todo", "clock", "launcher", "hourglass"];
const LABEL = { calendar: "カレンダー", countdown: "カウントダウン", habit: "習慣", todo: "TODO", clock: "時計", launcher: "ランチャー", hourglass: "砂時計" };

// 並べ方：列ごとに枠のサイズ（m＝中・L＝大）。枠の番号は左の列の上から
const LAYOUTS = {
  A: { title: "中 × 4（2×2）", cols: [["m", "m"], ["m", "m"]] },
  B: { title: "大 1（左）＋ 中 2（右）", cols: [["L"], ["m", "m"]] },
  C: { title: "大 2（左右）", cols: [["L"], ["L"]] },
  D: { title: "中 2（左）＋ 大 1（右）", cols: [["m", "m"], ["L"]] },
};
const DEFAULT_SLOTS = {
  A: ["calendar", "countdown", "habit", "todo"],
  B: ["calendar", "countdown", "habit"],
  C: ["calendar", "launcher"],
  D: ["clock", "todo", "launcher"],
};

// 特大（iPad 11 インチ）715×342pt を、1pt の罫線で分ける。
// 枠に背景を塗らない（クリア表示では、ウィジェット本体の背景は消えるが枠の背景は白一色で残り、白い文字が見えなくなる）
const W = 715, H = 342, LINE = 1;
const COL_W = Math.floor((W - LINE) / 2), MED_H = Math.floor((H - LINE) / 2);

// ---------- パラメータ ----------
const PARAMS = String(args.widgetParameter || "")
  .split(/[,、]/).map(s => s.trim()).filter(Boolean);
const THEME = PARAMS.some(p => /^dark$/i.test(p)) ? "dark" : "light";
const GLASS = PARAMS.some(p => /^(クリア|glass)$/i.test(p));
const FORCE = (PARAMS.find(p => /^[A-D]$/i.test(p)) || "").toUpperCase();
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
  return { layout, slots };
}

function saveSettings(s) {
  const fm = store();
  const dir = fm.joinPath(fm.documentsDirectory(), DIR);
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
  fm.writeString(layoutPath(fm), JSON.stringify(s));
}

// 枠の名前（例：左上（中））
function slotNames(layout) {
  const out = [];
  LAYOUTS[layout].cols.forEach((col, c) => col.forEach((size, r) => {
    const side = c ? "右" : "左";
    out.push({ size, label: (col.length > 1 ? side + (r ? "下" : "上") : side) + "（" + (size === "L" ? "大" : "中") + "）" });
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

async function drawInto(stack, slot, family) {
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
  const dash = {};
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
  let k = 0, refresh = null;
  for (const [ci, col] of LAYOUTS[layout].cols.entries()) {
    if (ci) rule(row, new Size(LINE, H));
    const c = row.addStack();
    c.layoutVertically();
    for (const [ri, size] of col.entries()) {
      if (ri) rule(c, new Size(COL_W, LINE));
      const slot = slots[k++];
      const s = c.addStack();
      s.size = new Size(COL_W, size === "L" ? H : MED_H);
      s.setPadding(16, 16, 16, 16);   // ListWidget と同じ初期値（各スクリプトが上書きする）
      s.layoutVertically();
      try {
        const r = await drawInto(s, slot, size === "L" ? "large" : "medium");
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
    const names = slotNames(layout);
    const i = await sheet("枠の中身を選ぶ（並べ方 " + layout + "）",
      names.map((n, j) => n.label + "：" + LABEL[settings.slots[layout][j].w] + (settings.slots[layout][j].p ? "（" + settings.slots[layout][j].p + "）" : "")));
    if (i < 0) return;
    const slot = settings.slots[layout][i];
    const k = await sheet(names[i].label + "に入れるもの", NAMES.map(n => (n === slot.w ? "✓ " : "　 ") + LABEL[n] + "（" + n + "）"));
    if (k < 0) continue;
    const a = new Alert();
    a.title = LABEL[NAMES[k]] + " に渡す Parameter";
    a.message = "空でもかまいません。例：カレンダーのグループ名・ランチャーのセット名・習慣名・都市名";
    a.addTextField("Parameter", NAMES[k] === slot.w ? slot.p : "");
    a.addAction("決定");
    a.addCancelAction("キャンセル");
    if ((await a.presentAlert()) !== 0) continue;
    settings.slots[layout][i] = { w: NAMES[k], p: String(a.textFieldValue(0) || "").trim() };
    saveSettings(settings);
  }
}

async function chooseAction() {
  const opts = [["プレビュー（特大）", "preview"], ["並べ方を選ぶ", "layout"], ["枠の中身を選ぶ", "slots"]];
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
