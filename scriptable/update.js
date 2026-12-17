// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: download;

/* ============================================================
   UPDATE ― ウィジェットをまとめて最新にする
   ------------------------------------------------------------
   GitHub（weekly-from3rd-party/StuMane の main）から最新版を取ってきて、
   Scriptable のスクリプトをまとめて置き換えます。

   使い方
     Scriptable の一覧でこのスクリプトをタップ → 確認で「置き換える」。
     入れるもの：calendar / countdown / todo / habit / clock / launcher /
                 hourglass / dashboard / tilt-clock
     （GitHub のどのファイルをどの名前で入れるかは scriptable/manifest.json）

   ・置き換える前に、どれが変わるかを見せて聞きます（すでに最新なら何もしません）
   ・1 本でも取れなかったときは、何も変えません
   ・まだ無いスクリプトは、足すかどうかを聞きます
   ・このスクリプト自身も、新しい版があれば一緒に置き換えます
   ・ホーム画面のウィジェットは、iOS が描き直したときに新しくなります
     （すぐ見たいときは、ウィジェットを長押し →「ウィジェットを編集」で開いて閉じる）
   ・登録した予定・習慣・セットなど（iCloud の設定ファイル）はそのまま
   ============================================================ */

const REPO = "weekly-from3rd-party/StuMane";
const BRANCH = "main";
const FOLDER = "scriptable";
const SELF = "update.js";                         // GitHub での、このスクリプトのファイル名
const HEADER = "// Variables used by Scriptable.";  // Scriptable のスクリプトの 1 行目

// ---------- GitHub から取る ----------
async function fetchText(url) {
  const req = new Request(url);
  req.timeoutInterval = 30;
  const body = await req.loadString();
  const code = req.response ? req.response.statusCode : 0;
  if (code !== 200) throw new Error("HTTP " + code);
  return body;
}

// main のいちばん新しいコミット。そのコミットの中身を取るので、GitHub の一時保存で古い版をつかまない。
// API の回数制限などで取れなければ main をそのまま使う
async function latestCommit() {
  try {
    // ?t= は端末の一時保存で古い答えをつかまないため（2026-12-17：「すでに最新です」なのに反映されないことがあった）
    const req = new Request("https://api.github.com/repos/" + REPO + "/commits/" + BRANCH + "?t=" + Date.now());
    req.headers = { Accept: "application/vnd.github+json" };
    req.timeoutInterval = 20;
    const j = await req.loadJSON();
    if (req.response && req.response.statusCode === 200 && j && /^[0-9a-f]{40}$/.test(String(j.sha))) {
      const c = j.commit || {};
      const date = c.committer && c.committer.date ? new Date(c.committer.date) : null;
      return { ref: j.sha, title: String(c.message || "").split("\n")[0], date: date && !isNaN(date.getTime()) ? date : null };
    }
  } catch (e) {}
  return { ref: BRANCH, title: "", date: null };
}

function rawUrl(ref, file) {
  return "https://raw.githubusercontent.com/" + REPO + "/" + ref + "/" + FOLDER + "/" + file;
}

// 一覧：[{ file: GitHub のファイル名, name: Scriptable での名前 }]。おかしな名前は使わない
async function loadManifest(ref) {
  const m = JSON.parse(await fetchText(rawUrl(ref, "manifest.json")));
  const list = (m && Array.isArray(m.scripts) ? m.scripts : []).filter(s => s
    && typeof s.file === "string" && /^[\w.-]+\.js$/.test(s.file)
    && typeof s.name === "string" && /^[^/\\:.][^/\\:]*$/.test(s.name));
  if (!list.length) throw new Error("一覧が空です");
  return list;
}

function looksLikeScript(text) {
  return typeof text === "string" && text.startsWith(HEADER) && text.length > 300;
}

// ---------- 置き場所 ----------
// このスクリプトと同じフォルダ（iCloud を使っていれば iCloud Drive の Scriptable、使っていなければ端末の中）
const norm = p => String(p).replace(/^\/private\//, "/").replace(/\/+$/, "");

function place() {
  let cloud = null, cloudDir = "";
  try {
    cloud = FileManager.iCloud();
    cloudDir = cloud.documentsDirectory();
  } catch (e) {
    cloud = null;
  }
  const own = typeof module !== "undefined" && module && typeof module.filename === "string" ? module.filename : null;
  if (own) {
    const dir = own.slice(0, own.lastIndexOf("/"));
    const inCloud = !!cloud && norm(cloudDir) === norm(dir);
    return { fm: inCloud ? cloud : FileManager.local(), dir, own, inCloud };
  }
  const fm = cloud || FileManager.local();
  return { fm, dir: fm.documentsDirectory(), own: null, inCloud: !!cloud };
}

async function readOld(where, p) {
  try {
    if (!where.fm.fileExists(p)) return null;
    if (where.inCloud) await where.fm.downloadFileFromiCloud(p);
    return where.fm.readString(p);
  } catch (e) {
    return null;   // 読めなければ置き換える
  }
}

// ---------- 画面 ----------
const pad2 = n => String(n).padStart(2, "0");
const stamp = d => (d.getMonth() + 1) + "/" + d.getDate() + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());

async function say(title, message) {
  const a = new Alert();
  a.title = title;
  a.message = message;
  a.addAction("OK");
  await a.presentAlert();
}

async function main() {
  const where = place();
  const head = await latestCommit();
  const headLine = "GitHub の最新版" + (head.date ? "（" + stamp(head.date) + "）" : "") + (head.title ? "\n「" + head.title + "」" : "");

  let list;
  try {
    list = await loadManifest(head.ref);
  } catch (e) {
    await say("取れませんでした", "GitHub につながらないか、一覧（manifest.json）が読めませんでした。何も変えていません。\n\n" + e.message);
    return;
  }

  const items = list
    .map(s => ({ file: s.file, name: s.name, path: where.fm.joinPath(where.dir, s.name + ".js") }))
    .filter(it => !where.own || norm(it.path) !== norm(where.own));
  // このスクリプト自身も同じように比べて置き換える（GitHub に無ければ飛ばす）
  if (where.own) items.push({ file: SELF, name: where.own.slice(where.own.lastIndexOf("/") + 1).replace(/\.js$/, ""), path: where.own, self: true });

  // 先に全部取る（1 本でも取れなければ何も変えない）
  const got = await Promise.all(items.map(async it => {
    try {
      const text = await fetchText(rawUrl(head.ref, it.file));
      if (!looksLikeScript(text)) throw new Error("中身がスクリプトではありません");
      return { it, text };
    } catch (e) {
      return { it, err: e.message };
    }
  }));
  const bad = got.filter(g => g.err && !g.it.self);
  if (bad.length) {
    await say("取れませんでした", "次のスクリプトが取れなかったので、何も変えていません。\n\n" + bad.map(g => g.it.name + "（" + g.err + "）").join("\n"));
    return;
  }

  // 今の中身と比べる
  const ok = got.filter(g => !g.err);
  for (const g of ok) {
    g.exists = where.fm.fileExists(g.it.path);
    g.old = g.exists ? await readOld(where, g.it.path) : null;
  }
  const changed = ok.filter(g => g.exists && g.old !== g.text);
  const missing = ok.filter(g => !g.exists);
  const same = ok.filter(g => g.exists && g.old === g.text && !g.it.self);
  const names = gs => gs.map(g => g.it.name).join("・");
  const after = "\n\nホーム画面のウィジェットは、iOS が描き直したときに新しくなります。すぐ見たいときは、ウィジェットを長押し →「ウィジェットを編集」で開いて閉じてください。";

  if (!changed.length && !missing.length) {
    await say("すでに最新です", headLine + (same.length ? "\n\n変わりなし：" + names(same) : "") + after);
    return;
  }

  // 確認
  const lines = [headLine, ""];
  if (changed.length) lines.push("置き換え：" + names(changed));
  if (missing.length) lines.push("まだ無い：" + names(missing));
  if (same.length) lines.push("変わりなし：" + names(same));
  const opts = [];
  if (missing.length) opts.push({ label: changed.length ? "置き換えて、無いものも足す" : "足す", take: changed.concat(missing) });
  if (changed.length) opts.push({ label: missing.length ? "置き換えだけ（無いものは足さない）" : "置き換える", take: changed });
  const a = new Alert();
  a.title = "ウィジェットを最新にする";
  a.message = lines.join("\n");
  opts.forEach(o => a.addAction(o.label));
  a.addCancelAction("やめる");
  const i = await a.presentAlert();
  if (i < 0 || i >= opts.length) return;

  // 書き込む（このスクリプト自身は最後）
  const take = opts[i].take.slice().sort((x, y) => (x.it.self ? 1 : 0) - (y.it.self ? 1 : 0));
  const done = [], put = [], failed = [];
  for (const g of take) {
    try {
      where.fm.writeString(g.it.path, g.text);
      (g.exists ? done : put).push(g);
    } catch (e) {
      failed.push(g.it.name + "（" + e.message + "）");
    }
  }
  const out = [];
  if (done.length) out.push("置き換え：" + names(done));
  if (put.length) out.push("足した：" + names(put));
  if (failed.length) out.push("書き込めなかった：" + failed.join("・"));
  await say(failed.length ? "一部だけ最新にしました" : "最新にしました", out.join("\n") + after);
}

// ---------- 実行（ファイルの最後） ----------
if (config.runsInWidget) {
  const w = new ListWidget();
  w.backgroundColor = new Color("#ffffff");
  const t = w.addText("UPDATE は Scriptable の一覧からタップして実行してください");
  t.font = Font.mediumSystemFont(13);
  t.lineLimit = 4;
  t.textColor = new Color("#111111");
  Script.setWidget(w);
  Script.complete();
} else {
  await main();
  Script.complete();
}
