// UPDATE（update.js）のテスト：GitHub から取ってきてまとめて置き換える
const fs = require('fs'), path = require('path');
const { run, FILES, reset, FDate } = require('./harness');
let fail = 0; const check = (n, ok, x = '') => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'NG  ') + n + (x ? '  ' + x : '')); };

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const MAN = JSON.parse(read('manifest.json')).scripts;
const HEADER = '// Variables used by Scriptable.';
const SHA = '0123456789abcdef0123456789abcdef01234567';
const NOW = new FDate(2026, 11, 17, 10);

// GitHub の模擬：raw はこのフォルダのファイル、API は SHA のコミット
function github(o = {}) {
  return url => {
    if (url.startsWith('https://api.github.com/')) {
      if (o.api === false) return { status: 403, body: '{"message":"API rate limit exceeded"}' };
      if (!/^https:\/\/api\.github\.com\/repos\/weekly-from3rd-party\/StuMane\/commits\/main\?t=\d+$/.test(url)) return { status: 404, body: '{"message":"Not Found"}' };   // 一時保存を避ける ?t= つき
      return { status: 200, body: JSON.stringify({ sha: SHA, commit: { message: 'V2（NOTHING.SYSTEM）を正式版に\n\n本文', committer: { date: '2026-12-17T03:04:13Z' } } }) };
    }
    const m = url.match(/^https:\/\/raw\.githubusercontent\.com\/weekly-from3rd-party\/StuMane\/([^/]+)\/scriptable\/(.+)$/);
    if (!m) return { status: 404, body: '404: Not Found' };
    const [, ref, file] = m;
    if (o.refs) o.refs.add(ref);
    if (o.offline === file) return null;
    if (o.missing === file) return { status: 404, body: '404: Not Found' };
    if (o.html === file) return { status: 200, body: '<!DOCTYPE html><html><body>error</body></html>' };
    if (o.override && o.override[file] !== undefined) return { status: 200, body: o.override[file] };
    if (!fs.existsSync(path.join(ROOT, file))) return { status: 404, body: '404: Not Found' };
    return { status: 200, body: read(file) };
  };
}
// 古い版を置いておく（names の分だけ）。update.js 自身は今の版
const seed = (root, names) => {
  reset();
  names.forEach(n => FILES.set(root + '/' + n + '.js', HEADER + '\n// 古い ' + n));
  FILES.set(root + '/update.js', read('update.js'));
};
const EIGHT = MAN.filter(s => s.name !== 'tilt-clock').map(s => s.name);
const up = o => run(Object.assign({ file: 'update.js', app: true, now: NOW, scriptName: 'update' }, o));
const alertsOf = r => r.log.filter(l => l.startsWith('alert「'));
const isNew = (root, s) => FILES.get(root + '/' + s.name + '.js') === read(s.file);
const isOld = (root, n) => FILES.get(root + '/' + n + '.js') === HEADER + '\n// 古い ' + n;

(async () => {
  // ---- 一覧（manifest.json）とファイルの整合 ----
  {
    const names = MAN.map(s => s.name), files = MAN.map(s => s.file);
    check('UPDATE 一覧：ファイルがある・1 行目が Scriptable の見出し', MAN.every(s => fs.existsSync(path.join(ROOT, s.file)) && read(s.file).startsWith(HEADER)));
    const widgets = fs.readdirSync(ROOT).filter(f => /-widget\.js$/.test(f));
    check('UPDATE 一覧：*-widget.js を全部入れている', widgets.every(f => files.includes(f)), widgets.filter(f => !files.includes(f)).join(','));
    check('UPDATE 一覧：名前が重ならない・update ではない', new Set(names).size === names.length && !names.includes('update'));
    check('UPDATE 一覧：dashboard が読む 7 本の名前がそろっている',
      ['calendar', 'countdown', 'habit', 'todo', 'clock', 'launcher', 'hourglass'].every(n => names.includes(n) && read('dashboard-widget.js').includes(n)));
    check('UPDATE 自身の 1 行目も見出し', read('update.js').startsWith(HEADER));
  }

  // ---- いつもの更新（iCloud・tilt-clock はまだ無い → 足す） ----
  {
    seed('/icloud', EIGHT);
    const refs = new Set();
    const r = await up({ net: github({ refs }), alerts: [0, 0] });
    const [ask, done] = alertsOf(r);
    check('UPDATE 確認に日付・コミットの題・置き換え・まだ無いもの',
      /^alert「ウィジェットを最新にする」GitHub の最新版（12\/17 \d\d:\d\d）\n「V2（NOTHING.SYSTEM）を正式版に」/.test(ask)
      && ask.includes('置き換え：calendar・countdown・todo・habit・clock・launcher・hourglass・dashboard') && ask.includes('まだ無い：tilt-clock'), ask);
    check('UPDATE 9 本とも GitHub の中身に', MAN.every(s => isNew('/icloud', s)));
    check('UPDATE コミットの SHA で取る（main の一時保存を避ける）', refs.size === 1 && refs.has(SHA), [...refs].join(','));
    check('UPDATE 結果：置き換え 8・足した tilt-clock・自分は変わらず',
      done.startsWith('alert「最新にしました」置き換え：calendar・countdown・todo・habit・clock・launcher・hourglass・dashboard\n足した：tilt-clock')
      && !done.includes('update）も新しく') && done.includes('iOS が描き直したとき'), done);
    check('UPDATE 端末の中には書かない', ![...FILES.keys()].some(k => k.startsWith('/docs/')));
    check('UPDATE 最後に complete', r.log[r.log.length - 1] === 'complete');
  }

  // ---- 置き換えだけ（無いものは足さない） ----
  {
    seed('/icloud', EIGHT);
    const r = await up({ net: github(), alerts: [1, 0] });
    check('UPDATE 置き換えだけ：tilt-clock は足さない', !FILES.has('/icloud/tilt-clock.js') && MAN.filter(s => s.name !== 'tilt-clock').every(s => isNew('/icloud', s)), alertsOf(r)[1]);
  }

  // ---- やめる ----
  {
    seed('/icloud', EIGHT);
    const r = await up({ net: github(), alerts: [-1] });
    check('UPDATE やめる：何も変えない', EIGHT.every(n => isOld('/icloud', n)) && !FILES.has('/icloud/tilt-clock.js') && alertsOf(r).length === 1);
  }

  // ---- 1 本でも取れなければ何も変えない ----
  for (const [label, o, word] of [['404', { missing: 'habit-widget.js' }, 'habit（HTTP 404）'], ['HTML が返る', { html: 'clock-widget.js' }, 'clock（中身がスクリプトではありません）'],
    ['つながらない', { offline: 'todo-widget.js' }, 'todo（']]) {
    seed('/icloud', EIGHT);
    const r = await up({ net: github(o), alerts: [0, 0] });
    const msg = alertsOf(r)[0] || '';
    check('UPDATE ' + label + '：確認の前に止めて、何も変えない', EIGHT.every(n => isOld('/icloud', n)) && !FILES.has('/icloud/tilt-clock.js') && alertsOf(r).length === 1
      && msg.startsWith('alert「取れませんでした」') && msg.includes('何も変えていません') && msg.includes(word), msg);
  }

  // ---- 一覧が取れない ----
  {
    seed('/icloud', EIGHT);
    const r = await up({ net: github({ missing: 'manifest.json' }), alerts: [0] });
    check('UPDATE 一覧が取れない：何も変えない・確認も出さない', EIGHT.every(n => isOld('/icloud', n)) && alertsOf(r).length === 1 && alertsOf(r)[0].includes('manifest.json'), alertsOf(r)[0]);
  }

  // ---- おかしな名前は使わない（フォルダの外に書かない） ----
  {
    seed('/icloud', EIGHT);
    const man = JSON.stringify({ scripts: [{ file: 'today-tomorrow-widget.js', name: '../calendar' }, { file: 'todo-widget.js', name: 'todo' }, { file: '../x.js', name: 'x' }, { file: 'habit-widget.js', name: '.hidden' }] });
    const r = await up({ net: github({ override: { 'manifest.json': man } }), alerts: [0, 0] });
    check('UPDATE おかしな名前・ファイル名は飛ばす', FILES.get('/icloud/todo.js') === read('todo-widget.js') && isOld('/icloud', 'calendar')
      && ![...FILES.keys()].some(k => /\.\.|\/x\.js$|\.hidden/.test(k)), alertsOf(r)[0]);
  }

  // ---- API が使えない（回数制限）→ main をそのまま ----
  {
    seed('/icloud', EIGHT);
    const refs = new Set();
    const r = await up({ net: github({ api: false, refs }), alerts: [0, 0] });
    const ask = alertsOf(r)[0];
    check('UPDATE API が使えない：main から取る・日付なし', refs.size === 1 && refs.has('main') && MAN.every(s => isNew('/icloud', s))
      && ask.startsWith('alert「ウィジェットを最新にする」GitHub の最新版\n\n置き換え：'), ask);
  }

  // ---- 端末の中に保存している（iCloud を使っていない） ----
  {
    seed('/docs', EIGHT);
    const r = await up({ net: github(), alerts: [0, 0], module: '/docs/update.js' });
    check('UPDATE 端末の中：同じフォルダ（/docs）に書く', MAN.every(s => isNew('/docs', s)) && ![...FILES.keys()].some(k => k.startsWith('/icloud/')), alertsOf(r)[1]);
  }

  // ---- module が無い → iCloud の書類フォルダ ----
  {
    seed('/icloud', EIGHT);
    FILES.delete('/icloud/update.js');
    const r = await up({ net: github(), alerts: [0, 0], module: null });
    check('UPDATE module が無い：iCloud に書く・自分は触らない', MAN.every(s => isNew('/icloud', s)) && !FILES.has('/icloud/update.js'), alertsOf(r)[1]);
  }

  // ---- 自分も新しくなる・別の名前で保存していても ----
  {
    seed('/icloud', EIGHT);
    FILES.delete('/icloud/update.js');
    FILES.set('/icloud/update 2.js', read('update.js'));
    const next = read('update.js') + '\n// 次の版\n';
    const r = await up({ net: github({ override: { 'update.js': next } }), alerts: [0, 0], module: '/icloud/update 2.js' });
    const [ask, done] = alertsOf(r);
    check('UPDATE 自分も一緒に置き換える（いまの名前のまま・最後に）', FILES.get('/icloud/update 2.js') === next && !FILES.has('/icloud/update.js')
      && ask.includes('置き換え：calendar・countdown・todo・habit・clock・launcher・hourglass・dashboard・update 2')
      && done.startsWith('alert「最新にしました」置き換え：calendar・countdown・todo・habit・clock・launcher・hourglass・dashboard・update 2\n足した：tilt-clock'), done);
  }
  // 自分だけ新しい → 「置き換える」1 つ
  for (const pick of [0, 1]) {
    reset();
    MAN.forEach(s => FILES.set('/icloud/' + s.name + '.js', read(s.file)));
    FILES.set('/icloud/update.js', read('update.js'));
    const next = read('update.js') + '\n// 次の版\n';
    const r = await up({ net: github({ override: { 'update.js': next } }), alerts: [pick, 0] });
    const [ask, done] = alertsOf(r);
    check('UPDATE 自分だけ新しい：' + (pick ? 'ボタンは 1 つ（2 番目は無い）' : '置き換える'),
      pick ? FILES.get('/icloud/update.js') === read('update.js') && alertsOf(r).length === 1
        : FILES.get('/icloud/update.js') === next && ask.includes('置き換え：update\n変わりなし：calendar') && done.startsWith('alert「最新にしました」置き換え：update'), done || ask);
  }

  // ---- すでに最新 ----
  {
    reset();
    MAN.forEach(s => FILES.set('/icloud/' + s.name + '.js', read(s.file)));
    FILES.set('/icloud/update.js', read('update.js'));
    const r = await up({ net: github(), alerts: [0, 0] });
    const msgs = alertsOf(r);
    check('UPDATE すでに最新：確認を出さず「すでに最新です」だけ・何も書かない', msgs.length === 1
      && /^alert「すでに最新です」GitHub の最新版（12\/17 \d\d:\d\d）\n「V2（NOTHING.SYSTEM）を正式版に」\n\n変わりなし：calendar・countdown・todo・habit・clock・launcher・hourglass・dashboard・tilt-clock\n\nホーム画面のウィジェットは.*「ウィジェットを編集」で開いて閉じてください。$/.test(msgs[0])
      && MAN.every(s => isNew('/icloud', s)), msgs[0]);
  }

  // ---- 何も入っていない（初めて）→ 足す ----
  {
    reset();
    FILES.set('/icloud/update.js', read('update.js'));
    const r = await up({ net: github(), alerts: [0, 0] });
    const [ask, done] = alertsOf(r);
    check('UPDATE 初めて：全部足す', MAN.every(s => isNew('/icloud', s)) && !ask.includes('置き換え：') && done.includes('足した：calendar'), done);
  }

  // ---- ウィジェットとして置いた ----
  {
    reset();
    const r = await run({ file: 'update.js', family: 'small', now: NOW });
    check('UPDATE ウィジェットに置いた：案内だけ・取りに行かない', r.w && r.errs.length === 0 && !r.log.some(l => l.startsWith('fetch')), r.errs.join(','));
  }

  console.log(fail ? `\n${fail} 件失敗` : '\n全ケース OK');
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.log('THROW', e.stack); process.exitCode = 1; });
