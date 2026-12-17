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
        列の幅は 1/3・1/3・1/3 のほか、2 列をつなげた 2/3・1/3、1/3・2/3 も選べる
        （2/3 の列は「大」か「中 × 2」。例：2/3 にランチャー、1/3 に習慣）

   セット（LAUNCHER と同じ。▶ のいちばん上「セット：○○」で切り替え・作成・名前変更・削除）
     並べ方と枠の中身の組み合わせを、名前を付けて複数持てます。
     ウィジェットの Parameter にセット名を書くと、そのセットを表示します（無ければ最初のセット）。

   枠の中身（▶ →「枠の中身を選ぶ」）
     枠ごとにスクリプトと、そのスクリプトに渡す Parameter（例：学校／iPad／クリア）を選べます。
     枠ごとに「日付：出す ⇄ 出さない」も切り替えられます（大サイズの上の日付など）。
     並べ方ごとに覚えているので、切り替えても元に戻せます。設定は iCloud（dashboard/layout.json）。

   中のウィジェットの編集（▶ →「中のウィジェットを編集」）
     並べているスクリプトのメニュー（それぞれの ▶ と同じ）を開きます。
     習慣・カウントダウン・アプリ・カレンダーのグループなどの編集は、そこから。

   ウィジェット設定の「Parameter」（任意・カンマ区切り）
     セット名 … そのセットを表示（例：勉強）
     A〜E   … このウィジェットだけ並べ方を変える
     dark   … いつも暗色（すべての枠に渡す）。何も書かなければ iOS のライト・ダークに合わせる
     light  … いつも白（すべての枠に渡す）
     クリア … ホーム画面の「クリア」表示向け（すべての枠に渡す）
     日付なし … 大サイズの上の日付を出さない（すべての枠に渡す）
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
// E の列の幅：111＝1/3 ずつ、21＝左 2/3＋右 1/3、12＝左 1/3＋右 2/3（2/3 の列は c＝0 か 1 の枠を使う）
const SPLITS = { "111": "1/3・1/3・1/3", "21": "2/3・1/3", "12": "1/3・2/3" };

// 特大（iPad 11 インチ）715×342pt を、1pt の罫線で分ける。
// 枠に背景を塗らない（クリア表示では、ウィジェット本体の背景は消えるが枠の背景は白一色で残り、白い文字が見えなくなる）
const W = 715, H = 342, LINE = 1;
const COL_W = Math.floor((W - LINE) / 2), MED_H = Math.floor((H - LINE) / 2);
const COL3_W = Math.floor((W - 2 * LINE) / 3), WIDE_W = COL3_W * 2 + LINE;

// ---------- パラメータ ----------
const PARAMS = String(args.widgetParameter || "")
  .split(/[,、]/).map(s => s.trim()).filter(Boolean);
// dark・light が無ければ iOS のライト・ダークに合わせる（2026-12-17 ユーザー依頼「ダークモードにしたら黒基調に」）
const THEME = PARAMS.some(p => /^dark$/i.test(p)) ? "dark" : PARAMS.some(p => /^light$/i.test(p)) ? "light" : "auto";
const GLASS = PARAMS.some(p => /^(クリア|glass)$/i.test(p));
const FORCE = (PARAMS.find(p => /^[A-E]$/i.test(p)) || "").toUpperCase();
const PASS = PARAMS.filter(p => /^(dark|light|クリア|glass|日付なし|nodate)$/i.test(p));   // すべての枠に渡す
const SET_NAME = PARAMS.find(p => !/^([A-E]|dark|light|クリア|glass|日付なし|nodate)$/i.test(p)) || "";

// 色（NOTHING.SYSTEM V2）。枠の区切りは点線（PDF「09 — DASHBOARD」）。クリアでは画像は明るさで描かれるので白の半透明
// 明暗の自動（AUTO）では背景・文字を明暗で変わる色に。区切りの画像は白の濃淡で描いて tintColor（インク）で塗る
const AUTO = THEME === "auto" && !GLASS;
const P = AUTO
  ? { bg: Color.dynamic(new Color("#ffffff"), new Color("#0f0f0f")), ink: Color.dynamic(new Color("#111111"), new Color("#f2f2f2")),
    dim: Color.dynamic(new Color("#666666"), new Color("#9a9a9a")), rule: new Color("#ffffff", 0.16) }
  : THEME === "dark"
    ? { bg: new Color("#0f0f0f"), ink: new Color("#f2f2f2"), dim: new Color("#9a9a9a"), rule: GLASS ? new Color("#ffffff", 0.5) : new Color("#3a3a3a") }
    : { bg: new Color("#ffffff"), ink: new Color("#111111"), dim: new Color("#666666"), rule: GLASS ? new Color("#ffffff", 0.5) : new Color("#dddddd") };

// ============================================================
// 設定（iCloud の dashboard/layout.json = { current, sets: [{ name, layout, slots: { A: [{ w, p }], … }, e, split }] }）
// 前の形（セットが 1 つだけの { layout, slots, e }）は「メイン」1 つに読み替える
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

function normalizeSet(s, name) {
  s = s || {};
  const layout = LAYOUTS[s.layout] ? s.layout : "A";
  const slots = {};
  Object.keys(LAYOUTS).forEach(k => {
    const saved = (s.slots && Array.isArray(s.slots[k])) ? s.slots[k] : [];
    slots[k] = DEFAULT_SLOTS[k].map((w, i) => {
      const x = saved[i];
      return x && NAMES.includes(x.w) ? { w: x.w, p: String(x.p || ""), nd: !!x.nd } : { w, p: "", nd: false };
    });
  });
  const e = Array.isArray(s.e) && s.e.length === 3 ? s.e.map(x => (x === "S" ? "S" : "T")) : DEFAULT_E.slice();
  const split = SPLITS[s.split] ? s.split : "111";
  return { name: String(s.name || name || "メイン"), layout, slots, e, split };
}

let DATA = { current: 0, sets: [normalizeSet(null)] };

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
  const sets = Array.isArray(s.sets) && s.sets.length ? s.sets.map((x, i) => normalizeSet(x, "セット" + (i + 1))) : [normalizeSet(s, "メイン")];
  DATA = { current: Math.min(Math.max(0, s.current | 0), sets.length - 1), sets };
  return DATA;
}

// 表示するセット：ウィジェットは Parameter のセット名（無ければ最初）、アプリでは編集中のセット
function activeSet(forWidget) {
  if (forWidget) return DATA.sets.find(x => x.name === SET_NAME) || DATA.sets[0];
  return DATA.sets[DATA.current];
}

// 並べ方の列：[{ width, items: [{ kind: L|m|T|s, idx }] }]（idx は slots の何番目か）
function columns(settings, layout) {
  if (!LAYOUTS[layout].three) {
    let k = 0;
    return LAYOUTS[layout].cols.map((col, c) => ({ width: COL_W, side: c ? "右" : "左", items: col.map(kind => ({ kind, idx: k++ })) }));
  }
  // 列の場所 c（0〜2）と幅。2/3 の列は「大」か「中 × 2」、1/3 の列は「縦長」か「小 × 2」
  const plan = { "111": [[0, 1], [1, 1], [2, 1]], "21": [[0, 2], [2, 1]], "12": [[0, 1], [1, 2]] }[settings.split || "111"];
  const sides = plan.length === 3 ? ["左", "中央", "右"] : ["左", "右"];
  return plan.map(([c, span], j) => {
    const wide = span === 2, t = settings.e[c];
    return {
      c, wide, width: wide ? WIDE_W : COL3_W, side: sides[j] + (wide ? "（2/3）" : plan.length === 2 ? "（1/3）" : ""),
      items: t === "T" ? [{ kind: wide ? "L" : "T", idx: c * 3 }] : [{ kind: wide ? "m" : "s", idx: c * 3 + 1 }, { kind: wide ? "m" : "s", idx: c * 3 + 2 }],
    };
  });
}

const KIND = {
  L: { family: "large", tall: true, name: "大" },
  m: { family: "medium", tall: false, name: "中" },
  T: { family: "large", tall: true, name: "縦長" },
  s: { family: "small", tall: false, name: "小" },
};

// 全部のセットを保存する（引数は互換のため。編集中のセットは DATA の中のもの）
function saveSettings() {
  const fm = store();
  const dir = fm.joinPath(fm.documentsDirectory(), DIR);
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
  fm.writeString(layoutPath(fm), JSON.stringify(DATA));
}

// 枠の名前（例：左上（中）・中央下（小））
function slotNames(settings, layout) {
  const out = [];
  columns(settings, layout).forEach(col => col.items.forEach((it, r) => {
    out.push({ idx: it.idx, label: col.side + (col.items.length > 1 ? (r ? "下" : "上") : "") + "（" + KIND[it.kind].name + "）" });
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
  const param = slot.p.split(/[,、]/).map(s => s.trim()).filter(Boolean).concat(PASS, slot.nd ? ["日付なし"] : []).join(",");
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

// 枠の区切り：点線（長さ 2pt・間 2pt。PDF のルール 05）。大きさは決まっているので、その大きさの画像にする
function rule(parent, size) {
  const vertical = size.width <= size.height;
  const len = vertical ? size.height : size.width, t = vertical ? size.width : size.height;
  const dc = new DrawContext();
  dc.size = size;
  dc.opaque = false;
  dc.respectScreenScale = true;
  dc.setFillColor(P.rule);
  for (let a = 6; a < len - 6; a += 4) dc.fillRect(vertical ? new Rect(0, a, t, Math.min(2, len - 6 - a)) : new Rect(a, 0, Math.min(2, len - 6 - a), t));
  const img = parent.addImage(dc.getImage());
  img.imageSize = size;
  if (AUTO) img.tintColor = P.ink;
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
  const i = await sheet("並べ方を選ぶ（" + settings.name + "・いま " + settings.layout + "）", keys.map(k => k + "：" + LAYOUTS[k].title));
  if (i < 0) return;
  settings.layout = keys[i];
  saveSettings(settings);
}

async function pickSlots(settings) {
  for (;;) {
    const layout = settings.layout;
    const names = slotNames(settings, layout);
    const sl = settings.slots[layout];
    const labels = names.map(n => n.label + "：" + LABEL[sl[n.idx].w] + (sl[n.idx].p ? "（" + sl[n.idx].p + "）" : "") + (sl[n.idx].nd ? "・日付なし" : ""));
    // 3 列のときは、下に列の形の切り替え（縦長 ⇄ 小×2）
    // 3 列のときは、下に列の形の切り替えと列の幅の切り替え
    const cols = LAYOUTS[layout].three ? columns(settings, layout) : [];
    const toggles = cols.map(col => {
      const [a, b] = col.wide ? ["大", "中×2"] : ["縦長", "小×2"];
      return col.side + "の列の形：" + (settings.e[col.c] === "T" ? a + " → " + b + " にする" : b + " → " + a + " にする");
    });
    const order = ["111", "21", "12"];   // Object.keys は数字のキーを数の順に並べるので、順番は手で書く
    const next = order[(order.indexOf(settings.split) + 1) % order.length];
    if (cols.length) toggles.push("列の幅：" + SPLITS[settings.split] + " → " + SPLITS[next] + " にする");
    const i = await sheet("枠の中身を選ぶ（" + settings.name + "・並べ方 " + layout + "）", labels.concat(toggles));
    if (i < 0) return;
    if (i >= names.length) {
      const j = i - names.length;
      if (j < cols.length) {
        // 形を変えたら、今入れているものを新しい形の（上の）枠に引き継ぐ（縦長 ⇄ 小の上）
        const c = cols[j].c, toS = settings.e[c] === "T";
        settings.slots.E[toS ? c * 3 + 1 : c * 3] = Object.assign({}, settings.slots.E[toS ? c * 3 : c * 3 + 1]);
        settings.e[c] = toS ? "S" : "T";
      }
      else settings.split = next;
      saveSettings(settings);
      continue;
    }
    const idx = names[i].idx;
    const slot = sl[idx];
    // 枠ごとに：入れるものを変える／日付を出す・出さない（2026-12-02 ユーザー依頼）
    const what = await sheet(names[i].label + "：" + LABEL[slot.w], ["入れるもの・Parameter を変える", slot.nd ? "日付：出さない → 出す にする" : "日付：出す → 出さない にする"]);
    if (what < 0) continue;
    if (what === 1) {
      slot.nd = !slot.nd;
      saveSettings(settings);
      continue;
    }
    const k = await sheet(names[i].label + "に入れるもの", NAMES.map(n => (n === slot.w ? "✓ " : "　 ") + LABEL[n] + "（" + n + "）"));
    if (k < 0) continue;
    const a = new Alert();
    a.title = LABEL[NAMES[k]] + " に渡す Parameter";
    a.message = "空でもかまいません。例：カレンダーのグループ名・ランチャーのセット名・習慣名・都市名";
    a.addTextField("Parameter", NAMES[k] === slot.w ? slot.p : "");
    a.addAction("決定");
    a.addCancelAction("キャンセル");
    if ((await a.presentAlert()) !== 0) continue;
    sl[idx] = { w: NAMES[k], p: String(a.textFieldValue(0) || "").trim(), nd: slot.nd };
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

// ▶ のいちばん上「セット：○○」：切り替え・作成（今のセットを複製）・名前変更・削除（LAUNCHER と同じ）
async function setMenu() {
  const cur = DATA.sets[DATA.current];
  const others = DATA.sets.map((x, i) => i).filter(i => i !== DATA.current);
  const opts = others.map(i => "切り替え：" + DATA.sets[i].name).concat(["＋ 新しいセット（今のセットを複製）", "名前を変える", "削除する"]);
  const k = await sheet("セット：" + cur.name + "（ウィジェットの Parameter にセット名を書くと、そのセットを表示）", opts);
  if (k < 0) return;
  if (k < others.length) {
    DATA.current = others[k];
  } else if (k === others.length) {
    const name = await askSetName("新しいセットの名前", "");
    if (!name) return;
    DATA.sets.push(Object.assign(JSON.parse(JSON.stringify(cur)), { name }));
    DATA.current = DATA.sets.length - 1;
  } else if (k === others.length + 1) {
    const name = await askSetName("名前を変える", cur.name, cur);
    if (!name) return;
    cur.name = name;
  } else {
    if (DATA.sets.length === 1) return notice("削除できません", "セットは最低 1 つ必要です。");
    const a = new Alert();
    a.title = "「" + cur.name + "」を削除しますか？";
    a.addDestructiveAction("削除する");
    a.addCancelAction("キャンセル");
    if ((await a.presentAlert()) !== 0) return;
    DATA.sets.splice(DATA.current, 1);
    DATA.current = 0;
  }
  saveSettings();
}

async function askSetName(title, text, self) {
  const a = new Alert();
  a.title = title;
  a.message = "例：勉強、休日";
  a.addTextField("セット名", text || "");
  a.addAction("決定");
  a.addCancelAction("キャンセル");
  if ((await a.presentAlert()) !== 0) return null;
  const name = String(a.textFieldValue(0) || "").replace(/[,、]/g, " ").replace(/\s+/g, " ").trim();
  if (!name || /^([A-E]|dark|light|クリア|glass)$/i.test(name)) {
    await notice("その名前は使えません", "空・A〜E・dark・light・クリア 以外の名前にしてください。");
    return null;
  }
  if (DATA.sets.some(x => x !== self && x.name === name)) {
    await notice("同じ名前があります", "「" + name + "」はもうあります。");
    return null;
  }
  return name;
}

async function notice(title, message) {
  const a = new Alert();
  a.title = title;
  a.message = message;
  a.addAction("OK");
  await a.presentAlert();
}

async function chooseAction() {
  const opts = [["セット：" + DATA.sets[DATA.current].name + " ▾", "sets"], ["プレビュー（特大）", "preview"], ["並べ方を選ぶ", "layout"], ["枠の中身を選ぶ", "slots"], ["中のウィジェットを編集", "edit"]];
  const i = await sheet("DASHBOARD", opts.map(o => o[0]));
  return i >= 0 ? opts[i][1] : null;
}

// ============================================================
// 実行（ファイルの最後に置くこと）
// ============================================================
await loadSettings();
const action = config.runsInWidget ? "widget" : config.runsInApp ? await chooseAction() : "widget";
const SETTINGS = activeSet(action === "widget");
if (action === "sets") {
  await setMenu();
} else if (action === "layout") {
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
