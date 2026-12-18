// COUNTDOWN / TODO / HABIT の検査：機種別の収まり（5 機種 × 全サイズ × ケース）と、計算・記録の回帰テスト
const { run, dump, FDate, FILES, PENDING, reset, H, W, DEV, ascii, shot } = require('./harness');
let fail = 0; const check = (n, ok, x = '') => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'NG  ') + n + (x ? '  ' + x : '')); };
const T = (d, h, m = 0) => new FDate(2026, 9, 5 + d, h, m);   // 基準日 2026-10-05（月）

// ---------- TODO 用のリマインダー ----------
const rem = (title, due, timed = true, o = {}) => ({ title, dueDate: due, dueDateIncludesTime: timed, isCompleted: false, completionDate: null, priority: 0, calendar: { title: '仕事' }, ...o });
const REM = {
  A: [rem('レポート提出', T(-1, 0), false), rem('洗濯', T(0, 9)), rem('牛乳を買う', T(0, 0), false, { calendar: { title: '買い物' } }), rem('ゼミ資料を印刷', T(0, 15)),
      rem('メール返信', T(0, 18)), rem('ジム', T(1, 19)), rem('家賃', T(1, 0), false), rem('済み', T(0, 8), true, { isCompleted: true, completionDate: T(0, 8, 30) })],
  MANY: Array.from({ length: 12 }, (_, i) => rem('やること' + i, T(0, 9 + i))).concat([rem('明日の用事', T(1, 9))]),
  LONG: [rem('環境共生学演習のフィールド調査レポートを提出して先生にメールで連絡する', T(0, 13))],
  DONE: [rem('済み', T(0, 8), true, { isCompleted: true, completionDate: T(0, 8, 30) })],
};

// ---------- HABIT 用の記録 ----------
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const days = list => list.map(k => ymd(T(-k, 0)));
// 砂時計の記録（開始・終了・見出し）を置く
const seedHourglass = (start, end, label = '6:00 まで') => { reset(); if (start) { FILES.set('/icloud/hourglass/state.json', JSON.stringify({ start: start.getTime(), end: end.getTime(), label })); } };
const seedHabit = (rec) => { reset(); if (rec) { FILES.set('/icloud/habit/records.json', JSON.stringify(rec)); } };
const HAB = {
  A: { '筋トレ': days([0, 1, 2, 3, 4, 6]), '読書': days([1, 2, 3]), '勉強': days([2, 5, 9]) },
  NONE: {},
};

const CASES = {
  'countdown-widget.js': [['通常', {}], ['クリア', { param: 'クリア' }], ['日付なし', { param: '日付なし' }], ['年', { param: '年' }], ['絞り込み・該当なし', { param: 'ないもの' }], ['大晦日', { now: new FDate(2026, 11, 31, 23, 50) }],
                          ['透明未設定', { param: '透明' }]],
  'todo-widget.js': [['通常', { reminders: REM.A }], ['過多', { reminders: REM.MANY }], ['長文', { reminders: REM.LONG }], ['完了', { reminders: REM.DONE }], ['クリア', { reminders: REM.MANY, param: 'クリア' }], ['日付なし', { reminders: REM.MANY, param: '日付なし' }],
                     ['空', { reminders: [] }], ['権限なし', { remFail: true }], ['透明未設定', { reminders: REM.A, param: '透明' }]],
  'clock-widget.js': [['通常', {}], ['0時台', { now: T(0, 0, 30) }], ['都市指定', { param: 'シドニー,オークランド,デリー' }], ['クリア', { param: 'デリー,東京,クリア' }], ['透明未設定', { param: '透明' }]],
  'launcher-widget.js': [['1 ページ目', {}], ['2 ページ目', { param: '2' }], ['空ページ', { param: '9' }], ['クリア', { param: 'クリア' }], ['キー', { param: 'キー' }], ['キー・クリア', { param: 'iPhone,キー,クリア' }], ['透明未設定', { param: '透明' }]],
  'tilt-clock-widget.js': [['ちょうど', { now: T(0, 23, 0) }], ['半', { now: T(0, 23, 40) }], ['1 桁', { now: T(0, 7, 40) }], ['右', { now: T(0, 23, 40), param: '右' }],
                           ['時刻', { now: T(0, 23, 40), param: '時刻' }], ['半の印', { now: T(0, 7, 40), param: '半' }]],
  'hourglass-widget.js': [['動いている', { now: T(1, 2, 0), hg: [T(1, 0), T(1, 6)] }], ['終わった', { now: T(1, 7, 0), hg: [T(1, 0), T(1, 6)] }],
                          ['待機', { now: T(1, 2, 0), hg: null }], ['クリア', { now: T(1, 2, 0), hg: [T(1, 0), T(1, 6)], param: 'クリア' }], ['日付なし', { now: T(1, 2, 0), hg: [T(1, 0), T(1, 6)], param: '日付なし' }], ['左', { now: T(1, 2, 0), hg: [T(1, 0), T(1, 6)], param: '左' }],
                          ['だけ', { now: T(1, 2, 0), hg: [T(1, 0), T(1, 6)], param: 'だけ,右' }]],
  'habit-widget.js': [['通常', { hab: HAB.A }], ['記録なし', { hab: HAB.NONE }], ['1 つだけ', { hab: HAB.A, param: '読書' }], ['クリア', { hab: HAB.A, param: 'クリア' }], ['日付なし', { hab: HAB.A, param: '日付なし,クリア' }], ['透明未設定', { hab: HAB.A, param: '透明' }]],
};

(async () => {
  // ---------- 収まり ----------
  for (const [file, cases] of Object.entries(CASES)) {
    let bad = 0; const worst = {};
    for (const [dev, cfg] of Object.entries(DEV)) {
      const fams = Object.keys(cfg).filter(k => k !== 'screen' && k !== 'pad').concat(['accessoryCircular', 'accessoryInline']);
      for (const fam of fams) for (const [name, c] of cases) {
        if (file === 'habit-widget.js') seedHabit(c.hab); else if (file === 'hourglass-widget.js') seedHourglass(...(c.hg || [])); else reset();
        const r = await run({ file, family: fam, now: c.now || T(0, 10, 30), screen: cfg.screen, pad: cfg.pad, ...c });
        if (!cfg[fam]) { if (r.errs.length) { bad++; console.log(`NG ${file} ${dev} ${fam} ${name} ${r.errs[0]}`); } continue; }
        const h = H(r.w), w = W(r.w), [lw, lh] = cfg[fam], ok = h <= lh && w <= lw && !r.errs.length;
        const key = dev + ' ' + fam; if (!worst[key] || lh - h < worst[key].m) worst[key] = { m: lh - h, h, lh, name };
        if (!ok) { bad++; console.log(`NG ${file} ${key} ${name} 高さ ${h.toFixed(0)}/${lh} 幅 ${w.toFixed(0)}/${lw} ${r.errs[0] || ''}`); }
      }
    }
    const tight = Object.entries(worst).sort((a, b) => a[1].m - b[1].m).slice(0, 3).map(([k, v]) => `${k}「${v.name}」余裕 ${v.m.toFixed(0)}pt`).join(' / ');
    check(`${file} 収まり（最も余裕が少ない: ${tight}）`, !bad);
  }

  // ---------- COUNTDOWN（V2：いちばん上の項目を大きく＋週の点。ドット数字は dump で "80" のように読める）----------
  let r = await run({ file: 'countdown-widget.js', family: 'medium', now: T(0, 10, 30) });
  let t = dump(r.w);
  const C0 = 'countdown-widget.js';
  const bandsOf = w => w.children.filter(c => c.url);
  const imgsOf = n => n.kind === 'image' ? [n] : (n.children || []).flatMap(imgsOf);
  const inl = async o => (await run(Object.assign({ file: C0, family: 'accessoryInline', now: T(0, 10, 30) }, o))).w.children[0].text;
  check('COUNTDOWN 今年の残り（10/05 → あと 87 日。インラインは「MON 10.05 · 今年 87D」）', (await inl({ param: 'ないもの' })) === 'MON 10.05 · 今年 87D', await inl({ param: 'ないもの' }));
  check('COUNTDOWN 中：おまかせは近い 1 件を大きく（名前まで・赤いドット数字・週の点・DAYS · 日付・WK）＋下に今年', t.includes('"冬休みまで"') && t.includes('"80"]') && t.includes('"DAYS · 12/24"') && t.includes('"WK 1 / 12"') && t.includes('"今年 87d"'), t.slice(0, 400));
  {
    const im = imgsOf(r.w), num = im.find(i => (dump(i).match(/"80"/))), grid = im.find(i => i.imageSize.width > 100 && i.imageSize.height < 20);
    const cols = i => [...new Set((i.src.ops || []).map(o => o.c.hex))];
    // 明暗の自動切り替え（既定）：点はインクで塗る画像（白の濃淡）、赤は同じ大きさのスタックの背景画像に分ける
    const hostOf = (n, img) => (n.children || []).includes(img) ? n : (n.children || []).map(c => hostOf(c, img)).find(Boolean);
    const under = i => { const h = hostOf(r.w, i); return h && h.backgroundImage ? [...new Set(h.backgroundImage.ops.map(o => o.c.hex))] : []; };
    check('COUNTDOWN 赤はいちばん上の数字と、今週の輪・目標の点だけ', !!num && cols(num).join() === '#d71921' && !num.tintColor && !!grid && under(grid).join() === '#d71921' && !t.includes('#d71921'), (num ? cols(num) : []).join() + ' / ' + (grid ? under(grid) : []).join());
    check('COUNTDOWN 明暗の自動：週の点は白の濃淡＋明暗で変わるインクで塗る・赤は混ぜない', !!grid && cols(grid).join() === '#ffffff' && !!grid.tintColor && !!grid.tintColor.dyn && grid.tintColor.dyn.dark.hex === '#f2f2f2'
      && hostOf(r.w, grid).size.width === grid.imageSize.width && hostOf(r.w, grid).size.height === grid.imageSize.height, grid ? cols(grid).join() + ' tint ' + grid.tintColor : '');
    {
      const rl = await run({ file: C0, family: 'medium', now: T(0, 10, 30), param: 'light' });
      const g2 = imgsOf(rl.w).find(i => i.imageSize.width > 100 && i.imageSize.height < 20);
      const anyDyn = n => [n.textColor, n.backgroundColor, n.tintColor].some(c => c && c.dyn) || (n.children || []).some(anyDyn);
      check('COUNTDOWN light：今まで通り 1 枚の画像（灰・赤）で塗らない・明暗で変わる色を使わない', !!g2 && !g2.tintColor && cols(g2).includes('#e4e4e4') && cols(g2).includes('#d71921') && !anyDyn(rl.w), g2 ? cols(g2).join() : '');
    }
    check('COUNTDOWN 数え始め：初めて表示した日（今日）を countdown/start.json に残す', JSON.parse(FILES.get('/icloud/countdown/start.json'))['cd:冬休み'] === '2026-10-05', FILES.get('/icloud/countdown/start.json'));
  }
  check('COUNTDOWN 毎年の日付（03-14 → 来年 3/14 で 160 日）', (await inl({ param: '誕生日' })) === 'MON 10.05 · 誕生日 160D' && dump((await run({ file: C0, family: 'large', now: T(0, 10, 30) })).w).includes('"3/14"'));
  r = await run({ file: C0, family: 'small', now: new FDate(2026, 11, 24, 9) });
  t = dump(r.w);
  check('COUNTDOWN 当日は名前だけ・0・TODAY', t.includes('"冬休み"') && t.includes('"0"]') && t.includes('"TODAY · 12/24"'), t.slice(0, 300));
  check('COUNTDOWN 過ぎた日付は出さない', (await inl({ now: new FDate(2026, 11, 25, 9) })) === 'FRI 12.25 · 期末試験 31D', await inl({ now: new FDate(2026, 11, 25, 9) }));
  check('COUNTDOWN Parameter で名前を絞り込み', (await inl({ now: T(0, 10), param: '期末' })) === 'MON 10.05 · 期末試験 112D', await inl({ now: T(0, 10), param: '期末' }));
  r = await run({ file: C0, family: 'large', now: T(0, 10, 30) });
  t = dump(r.w);
  check('COUNTDOWN 大：おまかせは近い 1 件を大きく＋残りと今年を等分の行（間は点線）', t.includes('"冬休みまで"') && bandsOf(r.w).length === 3 && t.indexOf('"期末試験"') < t.indexOf('"誕生日"') && t.indexOf('"誕生日"') < t.indexOf('"YEAR"') && t.includes('"COUNTDOWN"'), String(bandsOf(r.w).length));
  t = dump((await run({ file: C0, family: 'medium', now: T(0, 10, 30), param: 'クリア' })).w);
  check('COUNTDOWN クリア：赤は使わない・文字は 1 段太く', !t.includes('#d71921') && !t.includes('regularMono'), t.slice(0, 400));
  {
    const w = (await run({ file: C0, family: 'large', now: T(0, 10, 30), param: 'クリア' })).w;
    const cols = new Set(imgsOf(w).flatMap(i => i.src.ops || []).map(o => o.c.hex));
    check('COUNTDOWN クリア：ドット数字・点・点線は白で描く（点線は 1.5pt）', cols.size && [...cols].every(h => h === '#ffffff') && /x1\.5\]/.test(dump(w)), [...cols].join(','));
  }
  {
    reset();
    FILES.set('/icloud/launcher/sets.json', JSON.stringify([{ name: 'iPad', apps: [{ label: 'AAA', icon: 'x', url: 'notion://' }] }, { name: 'iPhone', apps: [{ label: 'BBB', icon: 'x', url: 'notion://', style: 'invert' }] }]));
    const ok = [];
    for (const p of ['iPhone,クリア', 'iPhone、クリア', 'クリア,iPhone', 'iPhone クリア', 'iPhone，クリア']) {
      const rr = await run({ file: 'launcher-widget.js', family: 'medium', now: T(0, 10), param: p });
      const tt = dump(rr.w);
      if (tt.includes('BBB') && !tt.includes('regularMono') && !/bg#0d0d0d(?!@)/.test(tt)) ok.push(p);
    }
    {
      const lg = async param => dump((await run({ file: 'launcher-widget.js', family: 'large', now: T(0, 10), param })).w);
      const a = await lg('iPhone,クリア'), b = await lg('iPhone,クリア,日付なし'), c = await lg('iPhone 日付なし');
      check('LAUNCHER Parameter「日付なし」で大の日付の見出しを出さない（セット名・クリアと組み合わせ可）', a.includes('"APPS 1"') && !b.includes('"APPS') && !b.includes('[DOT') && b.includes('BBB') && c.includes('BBB') && !c.includes('"APPS'));
    }
    {
      const saved = FILES.get('/icloud/launcher/sets.json');
      FILES.delete('/icloud/launcher/sets.json');
      const kr = await run({ file: 'launcher-widget.js', family: 'large', pad: true, now: T(0, 10), param: 'キー' });
      const kt = dump(kr.w);
      const keys = kt.match(/H 74x74 bg#(efefef|d71921) → /g) || [];
      check('LAUNCHER キー：大は 4×4 のキー（名前なし・赤いアプリだけ赤）・キーごとにタップ', !kr.errs.length && keys.length === 16 && keys.filter(k => k.includes('d71921')).length === 1 && !kt.includes('"CAL"') && !kt.includes('"APPS') && (kt.match(/\[DOT 30\.0x30\]/g) || []).length === 10, keys.length + ' ' + (kr.errs[0] || ''));
      const kc = dump((await run({ file: 'launcher-widget.js', family: 'medium', pad: true, now: T(0, 10), param: 'キー,クリア' })).w);
      check('LAUNCHER キー・クリア：キーは半透明・線画は白', !kc.includes('#efefef') && !kc.includes('#d71921') && kc.includes('#ffffff') && (kc.match(/→ /g) || []).length === 8);
      const pv = await run({ file: 'launcher-widget.js', app: true, pad: true, now: T(0, 10), sheets: [4, 1] });
      check('LAUNCHER ▶ のプレビューで見た目（いつもの／キー）を選べる', pv.log.some(l => l.startsWith('sheet「見た目」')) && pv.log.includes('presentLarge'), pv.log.join(' | '));
      FILES.set('/icloud/launcher/sets.json', saved);
    }
    check('LAUNCHER セット名とクリアを組み合わせる（カンマ・読点・全角カンマ・空白）', ok.length === 5, ok.join(' / '));
    reset();
  }
  // 日付なし：大の上の日付の見出しを出さない（ほかの語と組み合わせても名前・絞り込みに使わない）
  {
    seedHabit(HAB.A);
    for (const fam of ['medium', 'large']) {
      const h = async param => dump((await run({ file: 'hourglass-widget.js', family: fam, now: T(0, 10, 30), param })).w);
      const a = await h(''), b = await h('日付なし');
      check('日付なし hourglass ' + fam + '：日付は出す／日付なしで消す', a.includes('10.05') && a.includes('MON') && !b.includes('10.05') && !b.includes('"MON"'));
    }
    for (const [f, o, word] of [['countdown-widget.js', {}, '冬休み'], ['habit-widget.js', {}, '筋トレ'], ['todo-widget.js', { reminders: REM.A }, 'レポート提出'], ['clock-widget.js', {}, 'LONDON']]) {
      const big = async param => dump((await run(Object.assign({ file: f, family: 'large', now: T(0, 10, 30), param }, o))).w);
      const a = await big(''), b = await big('日付なし,クリア');
      const dots = x => (x.match(/\[DOT/g) || []).length;
      // TODO（V2）は見出しが「済み/全部」のドットなので、消えるのは日付（MON 10.05）だけ
      const ok = ['todo-widget.js', 'habit-widget.js'].includes(f) ? a.includes('"MON 10.05"') && !b.includes('10.05') && b.includes(word) && dots(b) === dots(a)
        : !b.includes('"UPD') && !b.includes('"MON"') && a.includes('"MON"') && b.includes(word) && dots(b) < dots(a);
      check('日付なし ' + f + '：大の日付の見出しが消え、中身はそのまま', ok, dots(a) + '→' + dots(b));
    }
    reset();
  }
  // クリア：5 本も、画像（ドット・線画）は白・文字はグループ名やセット名として扱わない
  for (const [f, o] of [['habit-widget.js', {}], ['todo-widget.js', { reminders: REM.A }], ['clock-widget.js', {}], ['launcher-widget.js', {}], ['hourglass-widget.js', {}]]) {
    if (f === 'habit-widget.js') seedHabit(HAB.A);
    const rr = await run(Object.assign({ file: f, family: 'large', now: T(0, 10, 30), param: 'クリア' }, o));
    const imgs = n => n.kind === 'image' ? [n] : (n.children || []).flatMap(imgs);
    const cols = new Set(imgs(rr.w).flatMap(i => (i.src.ops || []).map(x => x.c.hex)).concat(imgs(rr.w).filter(i => i.tintColor).map(i => i.tintColor.hex)));
    const tt = dump(rr.w);
    check('クリア ' + f + '：画像は白・赤は使わない・罫線 1.5pt・文字は太く', !rr.errs.length && [...cols].every(h => h === '#ffffff') && !tt.includes('#ff3b30') && !tt.includes('regularMono'), [...cols].join(',') + ' ' + (rr.errs[0] || ''));
  }
  reset();
  // ▶ →「表示する内容を選ぶ」（メニュー 1 番目）→ サイズ → タップで ✓
  {
    const C = 'countdown-widget.js';
    reset();
    // 大（サイズ 2）：残り時間の 今月(1)・今週(2)・今日(3)、カウントダウンの 期末試験(5) → 保存(7)
    r = await run({ file: C, app: true, now: T(0, 10, 30), sheets: [1, 2, 1, 2, 3, 5, 7] });
    r = await run({ file: C, family: 'large', now: T(0, 10, 30) });
    t = dump(r.w);
    const lb = bandsOf(r.w);
    check('COUNTDOWN 選ぶ：大は選んだ順（1 つ目＝今月を大きく、残りは行）', t.includes('"今月の残り"') && lb.length === 3 && t.indexOf('"WEEK"') < t.indexOf('"TODAY"') && t.indexOf('"TODAY"') < t.indexOf('"期末試験"') && !t.includes('冬休み') && !t.includes('"YEAR"'), t.slice(0, 300));
    check('COUNTDOWN 選ぶ：今日は時間で（13 h）・今月は日の点（DAY 5 / 31）', t.includes('"h"') && t.includes('"13"]') && t.includes('"DAY 5 / 31"'));
    check('COUNTDOWN 選ぶ：行のタップ先（残り時間→今日・カウントダウン→その日）', lb[0].url === 'calshow:' + Math.floor(T(0, 10, 30).getTime() / 1000 - 978307200) && lb[2].url === 'calshow:' + Math.floor(new FDate(2027, 0, 25).getTime() / 1000 - 978307200));
    check('COUNTDOWN 選ぶ：ほかのサイズはおまかせのまま', dump((await run({ file: C, family: 'medium', now: T(0, 10, 30) })).w).includes('"冬休みまで"'));
    // 中（サイズ 1）：3 件目は断る（中は V2 でメイン＋2 件目の 2 件まで）
    r = await run({ file: C, app: true, now: T(0, 10, 30), sheets: [1, 1, 0, 1, 2, 7], alerts: [0] });
    check('COUNTDOWN 選ぶ：中は最大 2 件', r.log.some(l => l.includes('最大 2 件')) && JSON.parse(FILES.get('/icloud/countdown/show-medium.json')).length === 2);
    // 小：1 件だけ大きく
    await run({ file: C, app: true, now: T(0, 10, 30), sheets: [1, 0, 5, 7] });
    t = dump((await run({ file: C, family: 'small', now: T(0, 10, 30) })).w);
    check('COUNTDOWN 選ぶ：小は選んだ 1 件を大きく', t.includes('"期末試験まで"') && !t.includes('冬休み'));
    await run({ file: C, app: true, now: T(0, 10, 30), sheets: [1, 2, 8] });
    check('COUNTDOWN 選ぶ：選択を外すとおまかせに戻る', dump((await run({ file: C, family: 'large', now: T(0, 10, 30) })).w).includes('冬休み'));
    reset();
  }
  // ▶ →「カウントダウンを編集」：カレンダー・リマインダーを一覧からタップで選ぶ／自分で入れる（コードを触らない）
  {
    const C = 'countdown-widget.js';
    const ev = (title, s, cal, id) => ({ title, startDate: s, endDate: new FDate(s.getTime() + 3600000), isAllDay: false, location: '', calendar: { title: cal }, identifier: id });
    const EVS = [ev('ゼミ発表', T(5, 13), '大学', 'e1'), ev('旅行', T(40, 9), 'プライベート', 'e2')];
    const RS = [{ title: '書類提出', dueDate: T(9, 9), dueDateIncludesTime: false, isCompleted: false, priority: 0, calendar: { title: 'リマインダー' }, identifier: 'r1' }];
    const tap = (tb, text) => { const r = tb.find(text); return r.onSelect(tb.rows.indexOf(r)); };
    const btn = (tb, text, b) => tb.find(text).cells.find(c => c.type === 'button' && c.title === b).onTap();
    const ed = (ui, o = {}) => run({ file: C, app: true, now: T(0, 10, 30), events: o.events || EVS, reminders: o.rems || RS, sheets: [0].concat(o.sheets || []), texts: o.texts, ui });
    const large = async (o = {}) => dump((await run({ file: C, family: 'large', now: T(0, 10, 30), events: o.events || EVS, reminders: o.rems || RS })).w) + dump((await run({ file: C, family: 'accessoryRectangular', now: T(0, 10, 30), events: o.events || EVS, reminders: o.rems || RS })).w);
    reset();
    let seen = [];
    await ed([async tb => { seen = tb.lines(); }]);
    check('COUNTDOWN 編集：初めて開くと CONFIG の例が一覧に入る', seen.some(l => l.startsWith('冬休み')) && seen.some(l => l.startsWith('誕生日')) && seen.includes('＋ カレンダーの予定から選ぶ'), seen.join(' / '));
    await ed([async tb => { btn(tb, '冬休み', '✕'); btn(tb, '期末試験', '✕'); btn(tb, '誕生日', '✕'); await tap(tb, '＋ カレンダーの予定から選ぶ'); await tap(tb, '＋ リマインダーから選ぶ'); },
      async tb => { seen = tb.lines(); await tap(tb, 'ゼミ発表'); }, async tb => { await tap(tb, '書類提出'); }]);
    let lt = await large();
    check('COUNTDOWN 編集：カレンダー（月の見出しつき）とリマインダーをタップで選ぶ', seen.includes('2026年10月') && lt.includes('"ゼミ発表まで"') && lt.includes('"5"]') && lt.includes('"書類提出"') && !lt.includes('旅行') && !lt.includes('冬休み'), seen.slice(0, 4).join(' / '));
    lt = await large({ events: [ev('ゼミ発表', T(7, 13), '大学', 'e1')] });
    check('COUNTDOWN 編集：元の予定の日付を変えると合わせて変わる', lt.includes('"7"]') && lt.includes('"DAYS · 10/12"') && !lt.includes('"DAYS · 10/10"'));
    lt = await large({ rems: [] });
    check('COUNTDOWN 編集：リマインダーを完了にすると出ない', !lt.includes('書類提出') && lt.includes('ゼミ発表'));
    await ed([async tb => { await tap(tb, '＋ 自分で入れる'); }], { sheets: [1], texts: ['記念日', '１２月１日'] });
    await ed([async tb => { await tap(tb, '＋ 自分で入れる'); }], { sheets: [0], texts: ['文化祭', '10/20'] });
    await ed([async tb => { await tap(tb, 'ゼミ発表'); }], { sheets: [0], texts: ['ゼミ発表（本番）'] });
    lt = await large();
    check('COUNTDOWN 編集：自分で入れる（毎年・年なしの日付）と名前の変更', lt.includes('"記念日"') && lt.includes('"12/1"') && lt.includes('"文化祭"') && lt.includes('"10/20"') && lt.includes('ゼミ発表（本番）'), JSON.stringify(FILES.get('/icloud/countdown/items.json')));
    // 行のタップ →「数え始めを変える」：週の点をその日から数える（名前を変えても数え始めは引き継ぐ）
    await ed([async tb => { await tap(tb, 'ゼミ発表（本番）'); }], { sheets: [1], texts: ['2026/9/1'] });
    lt = dump((await run({ file: C, family: 'medium', now: T(0, 10, 30), events: EVS, reminders: RS })).w);
    check('COUNTDOWN 編集：数え始めを変える（WK は 9/1 から数える）', JSON.parse(FILES.get('/icloud/countdown/start.json'))['cd:ゼミ発表（本番）'] === '2026-09-01' && lt.includes('"WK 5 / 6"'), FILES.get('/icloud/countdown/start.json') + ' ' + lt.slice(0, 300));
    await ed([async tb => { await tap(tb, '＋ カレンダーの予定から選ぶ'); }, async tb => { await tap(tb, 'ゼミ発表'); }]);
    check('COUNTDOWN 編集：もう一度タップで外す', !(await large()).includes('ゼミ発表'));
    reset();
  }
  // リマインダーから読む：優先度「高」・リスト・フラグ（ショートカットが名前を渡す）を自分で選ぶ
  const C = 'countdown-widget.js';
  const rem = (title, d, extra = {}) => Object.assign({ title, dueDate: T(d, 9), dueDateIncludesTime: false, isCompleted: false, priority: 0, calendar: { title: 'リマインダー' } }, extra);
  const REMS = [rem('レポート提出', 3, { priority: 1 }), rem('英検', 20, { calendar: { title: 'カウントダウン' } }), rem('ライブ', 40), rem('期限なし', 0, { dueDate: null }), rem('ふつうの用事', 5)];
  const cdTexts = async () => dump((await run({ file: C, family: 'large', now: T(0, 10, 30), reminders: REMS })).w) + dump((await run({ file: C, family: 'accessoryRectangular', now: T(0, 10, 30), reminders: REMS })).w);
  reset();
  check('COUNTDOWN リマインダー：初期はどれも読まない', !(await cdTexts()).includes('レポート提出'));
  await run({ file: C, app: true, now: T(0, 10, 30), reminders: REMS, sheets: [6, 0, 1, 3], texts: ['カウントダウン'] });
  let ct = await cdTexts();
  check('COUNTDOWN リマインダー：優先度「高」とリストを選ぶと出る（期限の日まで）', ct.includes('"レポート提出まで"') && ct.includes('"英検"') && ct.includes('"3"]') && !ct.includes('ライブ') && !ct.includes('ふつうの用事'), JSON.stringify(FILES.get('/icloud/countdown/settings.json')));
  r = await run({ file: C, now: T(0, 10, 30), shortcut: ['ライブ', '期限なし'] });
  check('COUNTDOWN フラグ：ショートカットから名前を受け取って保存', r.log.includes('output ' + JSON.stringify('フラグ付き 2 件を保存しました')), r.log.join(' | '));
  ct = await cdTexts();
  check('COUNTDOWN フラグ：オフのうちは出さない', !ct.includes('"ライブ"'));
  await run({ file: C, app: true, now: T(0, 10, 30), reminders: REMS, sheets: [6, 0, 2, 3] });
  ct = await cdTexts();
  check('COUNTDOWN フラグ：オンにすると出る（優先度はオフに戻した）', ct.includes('"ライブ"') && ct.includes('英検') && !ct.includes('レポート提出') && !ct.includes('期限なし'));
  reset();

  // ---------- TODO ----------
  r = await run({ file: 'todo-widget.js', family: 'medium', now: T(0, 10, 30), reminders: REM.A });
  t = dump(r.w);
  const order = ['レポート提出', '洗濯', 'ゼミ資料を印刷', 'メール返信', '牛乳を買う'].map(s => t.indexOf(s));
  check('TODO 並び順：期限切れ → 時刻あり → 日付だけ', order.every((v, i) => v > 0 && (!i || v > order[i - 1])), order.join(','));
  check('TODO 期限切れは LATE・最も急ぐ 1 件だけ赤（時刻の文字と輪）', (t.match(/#d71921/g) || []).length === 1 && /"LATE"  <mediumMono 11.5 #d71921>/.test(t));
  check('TODO 残り件数と完了（1/6）', t.includes('"1/6"'));
  r = await run({ file: 'todo-widget.js', family: 'medium', now: T(0, 10, 30), reminders: REM.A, param: '買い物' });
  t = dump(r.w);
  check('TODO Parameter でリストを絞り込み', t.includes('牛乳を買う') && !t.includes('洗濯'));
  {
    const lw = (await run({ file: 'todo-widget.js', family: 'large', now: T(0, 10, 30), reminders: REM.A })).w, lt = dump(lw);
    const struck = []; const walk = n => (n.children || []).forEach(c => { if (c.backgroundImage) struck.push(c); walk(c); }); walk(lw);
    check('TODO 済んだもの（今日完了）は未完の下に、灰色＋取り消し線（文字の背景に横線の画像）', struck.length === 1 && struck[0].children[0].text === '済み' && struck[0].children[0].textColor.hex === '#666666'
      && lt.indexOf('"済み"') > lt.indexOf('"牛乳を買う"') && lt.indexOf('"済み"') < lt.indexOf('TOMORROW'), struck.length + ' ' + lt.slice(0, 200));
  }
  r = await run({ file: 'todo-widget.js', family: 'large', now: T(0, 10, 30), reminders: REM.MANY });
  t = dump(r.w);
  check('TODO 大：入りきらない分は +N件、明日の欄も残る', /"\+\d+件"/.test(t) && t.includes('明日の用事'));
  r = await run({ file: 'todo-widget.js', family: 'small', now: T(0, 10, 30), reminders: REM.DONE });
  check('TODO 全部済んだら「完了」', dump(r.w).includes('今日のやることは完了'));
  check('TODO タップでリマインダーを開く', r.w.url === 'x-apple-reminderkit://');

  // ---------- HABIT ----------
  seedHabit(HAB.A);
  r = await run({ file: 'habit-widget.js', family: 'medium', now: T(0, 10, 30), scriptName: '習慣' });
  t = dump(r.w);
  {
    const lt = dump((await run({ file: 'habit-widget.js', family: 'large', now: T(0, 10, 30) })).w);
    check('HABIT 連続日数（今日済み 5 日 / 今日まだでも昨日まで 3 日 / 途切れ 0 日。大の帯）', /筋トレ[\s\S]*?"5D"[\s\S]*?読書[\s\S]*?"3D"[\s\S]*?勉強[\s\S]*?"0D"/.test(lt));
    check('HABIT 今日済み/全部 1/3（ドットの数字。大の見出し・中も）', lt.includes('"1/3"]') && t.includes('"1/3"]'));
  }
  const bands = r.w.children.filter(c => c.url);
  check('HABIT 中：習慣ごとの帯が縦に等分（帯全体がタップで記録。PDF のとおり印・名前・7 日の点）', bands.length === 3 && bands[1].url === 'scriptable:///run?scriptName=%E7%BF%92%E6%85%A3&habit=%E8%AA%AD%E6%9B%B8'
    && !t.includes('DONE') && t.includes('"W"'), bands.map(b => b.url).join(' '));
  // タップ → 記録 → 反映
  r = await run({ file: 'habit-widget.js', app: true, now: T(0, 21), query: { habit: '読書' } });
  check('HABIT タップで今日を記録（連続 4 日）', r.log.some(l => l.includes('✓ 読書') && l.includes('連続 4 日')), r.log.join(' | '));
  r = await run({ file: 'habit-widget.js', family: 'accessoryInline', now: T(0, 21, 30) });
  check('HABIT 記録が反映される', r.w.children[0].text === 'HABIT 2/3 ・ 次: 勉強', r.w.children[0].text);
  r = await run({ file: 'habit-widget.js', app: true, now: T(0, 22), query: { habit: '読書' }, alerts: [0, 0] });
  r = await run({ file: 'habit-widget.js', family: 'accessoryInline', now: T(0, 22, 30) });
  check('HABIT 済みをもう一度タップ → 取り消し', r.w.children[0].text === 'HABIT 1/3 ・ 次: 読書', r.w.children[0].text);
  r = await run({ file: 'habit-widget.js', app: true, now: T(0, 22), sheets: [1, 2, 3] });
  r = await run({ file: 'habit-widget.js', family: 'large', now: T(0, 22, 30) });
  check('HABIT 過去 7 日の記録を直す（勉強の 10/02 を付ける → 連続 0 のまま・28 日中 4）', dump(r.w).includes('"4/28"'));
  // 習慣の編集（▶ メニューの位置：記録 0 / 修正 1 / 編集 2）
  seedHabit(HAB.A);
  const names = async () => { const x = await run({ file: 'habit-widget.js', family: 'large', now: T(0, 12) }); return [...dump(x.w).matchAll(/"([^"]+)"  <(?:medium|semibold) 14.5/g)].map(m => m[1]); };
  r = await run({ file: 'habit-widget.js', app: true, now: T(0, 12), sheets: [2, 0], texts: ['ストレッチ, 朝'] });
  check('HABIT 編集：追加（カンマは空白に）', (await names()).join('/') === '筋トレ/読書/勉強/ストレッチ 朝', (await names()).join('/'));
  r = await run({ file: 'habit-widget.js', app: true, now: T(0, 12), sheets: [2, 1, 1], texts: ['読書30分'] });
  t = dump((await run({ file: 'habit-widget.js', family: 'large', now: T(0, 12) })).w);
  check('HABIT 編集：名前を変えても記録を引き継ぐ（読書30分 3日）', /読書30分[\s\S]*?"3D"/.test(t) && !t.includes('"読書"'));
  r = await run({ file: 'habit-widget.js', app: true, now: T(0, 12), sheets: [2, 2, 3, 0] });
  check('HABIT 編集：並べ替え（いちばん上へ）', (await names())[0] === 'ストレッチ 朝', (await names()).join('/'));
  r = await run({ file: 'habit-widget.js', app: true, now: T(0, 12), sheets: [2, 3, 1], alerts: [0, 0] });
  check('HABIT 編集：削除', (await names()).join('/') === 'ストレッチ 朝/読書30分/勉強', (await names()).join('/'));
  r = await run({ file: 'habit-widget.js', app: true, now: T(0, 12), sheets: [2, 0], texts: ['筋トレ'] });
  t = dump((await run({ file: 'habit-widget.js', family: 'large', now: T(0, 12) })).w);
  check('HABIT 編集：削除した名前で追加し直すと記録が戻る（筋トレ 5日）', /筋トレ[\s\S]*?"5D"/.test(t));
  r = await run({ file: 'habit-widget.js', app: true, now: T(0, 12), sheets: [2, 0], texts: ['勉強'] });
  check('HABIT 編集：同じ名前は追加しない', r.log.some(l => l.includes('同じ名前があります')) && (await names()).length === 4);
  r = await run({ file: 'habit-widget.js', app: true, now: T(0, 12), query: { habit: '筋トレ' }, alerts: [1] });
  check('HABIT 編集後の習慣もタップで記録できる', !r.log.some(l => l.includes('見つかりません')), r.log.join(' | '));
  r = await run({ file: 'habit-widget.js', app: true, now: T(0, 12), query: { habit: '読書' } });
  check('HABIT 一覧に無い名前のタップは案内を出す', r.log.some(l => l.includes('習慣が見つかりません')));

  // 中サイズに出す習慣を選ぶ（最大 4 個・選んだ順）
  {
    const H = 'habit-widget.js';
    FILES.set('/icloud/habit/habits.json', JSON.stringify(['A', 'B', 'C', 'D', 'E', 'F']));
    const medNames = async (param) => (await run({ file: H, family: 'medium', now: T(0, 12), param })).w.children.filter(c => c.url).map(c => decodeURIComponent(c.url.split('habit=')[1]));
    check('HABIT 中：選んでいなければ上から 4 個', (await medNames()).join('') === 'ABCD', (await medNames()).join(''));
    r = await run({ file: H, app: true, now: T(0, 12), sheets: [3, 0, 4, 1, 5, 0, 2, 6], alerts: [0] });
    check('HABIT 中：▶ で選んだ順に出す（5 個目は断る）', (await medNames()).join('') === 'EBFA' && r.log.some(l => l.includes('最大 4 個')), (await medNames()).join(''));
    check('HABIT 中：Parameter の指定が優先', (await medNames('C,D')).join('') === 'CD');
    await run({ file: H, app: true, now: T(0, 12), sheets: [3, 0, 7] });
    check('HABIT 中：選択を外すと上から 4 個に戻る', (await medNames()).join('') === 'ABCD');
    // 大（最大 6 個）・特大（最大 12 個・2 列）も同じく選んだ習慣を等分の帯に
    const bandNames = n => (n.children || []).flatMap(c => c.url && c.url.includes('habit=') ? [decodeURIComponent(c.url.split('habit=')[1])] : bandNames(c));
    const lgNames = async (family) => bandNames((await run({ file: H, family, now: T(0, 12) })).w);
    check('HABIT 大：選んでいなければ上から 6 個（帯ごとにタップで記録）', (await lgNames('large')).join('') === 'ABCDEF', (await lgNames('large')).join(''));
    await run({ file: H, app: true, now: T(0, 12), sheets: [3, 1, 2, 0, 6] });
    check('HABIT 大：▶ で選んだ習慣だけ選んだ順に', (await lgNames('large')).join('') === 'CA', (await lgNames('large')).join(''));
    check('HABIT 大の選択は中に影響しない', (await medNames()).join('') === 'ABCD', (await medNames()).join(''));
    FILES.set('/icloud/habit/extraLarge.json', JSON.stringify(['F', 'E', 'D']));
    r = await run({ file: H, family: 'extraLarge', now: T(0, 12) });
    check('HABIT 特大：選んだ習慣を 2 列に（左 2・右 1＋空の帯で高さを揃える）', bandNames(r.w).join('') === 'FED', bandNames(r.w).join(''));
    FILES.delete('/icloud/habit/large.json');
    FILES.delete('/icloud/habit/extraLarge.json');
    FILES.delete('/icloud/habit/habits.json');
    FILES.delete('/icloud/habit/medium.json');
  }

  // 通知（▶ 編集の 4 番目「通知を設定する」→ 習慣 → 時刻 → 方式）
  {
    const H = 'habit-widget.js';
    seedHabit(HAB.NONE);
    FILES.set('/icloud/habit/habits.json', JSON.stringify(['A', 'B']));
    const pend = name => [...PENDING.values()].filter(n => n.title === name).map(n => ymd(n.trigger) + ' ' + String(n.trigger.getHours()).padStart(2, '0') + ':' + String(n.trigger.getMinutes()).padStart(2, '0'));
    r = await run({ file: H, app: true, now: T(0, 12), sheets: [2, 4, 0, 0], texts: ['２２時'] });
    check('HABIT 通知：予約方式は今日から 7 日分を 22:00 に（全角・「時」も読む）', JSON.parse(FILES.get('/icloud/habit/notify.json')).A.mode === 'app' && pend('A').length === 7 && pend('A')[0] === '2026-10-05 22:00', pend('A').join(','));
    check('HABIT 通知：タップ先はその習慣の記録', [...PENDING.values()][0].openURL.endsWith('&habit=A'));
    await run({ file: H, app: true, now: T(0, 13), query: { habit: 'A' } });
    check('HABIT 通知：今日記録したら今日の分は外す', pend('A').length === 6 && pend('A')[0] === '2026-10-06 22:00', pend('A').join(','));
    await run({ file: H, family: 'medium', now: T(0, 23) });
    check('HABIT 通知：ウィジェットが動くたびに 7 日先まで組み直す', pend('A').length === 6 && pend('A')[5] === '2026-10-11 22:00', pend('A').join(','));
    r = await run({ file: H, app: true, now: T(0, 12), sheets: [2, 4, 1, 1], texts: ['7:30'] });
    check('HABIT 通知：オートメーション方式は予約しない（作り方を案内）', JSON.parse(FILES.get('/icloud/habit/notify.json')).B.time === '07:30' && !pend('B').length && r.log.some(l => l.includes('オートメーションを作って')));
    r = await run({ file: H, shortcut: 'B', now: T(1, 7, 30) });
    check('HABIT 通知：オートメーションから実行 → まだならすぐ通知', r.log.some(l => l.startsWith('notify B｜')), r.log.join(' | '));
    await run({ file: H, app: true, now: T(1, 7, 31), query: { habit: 'B' } });
    r = await run({ file: H, shortcut: 'A,B', now: T(1, 7, 40) });
    check('HABIT 通知：記録済みなら鳴らさない（A はまだなので鳴る）', !r.log.some(l => l.startsWith('notify B')) && r.log.some(l => l.startsWith('notify A｜')), r.log.join(' | '));
    r = await run({ file: H, app: true, now: T(1, 8), sheets: [2, 4, 0], texts: ['あとで'] });
    check('HABIT 通知：読めない時刻は断る', r.log.some(l => l.includes('時刻を読めません')));
    await run({ file: H, app: true, now: T(1, 8), sheets: [2, 1, 0], texts: ['A2'] });
    check('HABIT 通知：名前を変えると通知も引き継ぐ', JSON.parse(FILES.get('/icloud/habit/notify.json')).A2.time === '22:00' && pend('A2').length === 7, pend('A2').join(','));
    await run({ file: H, app: true, now: T(1, 8), sheets: [2, 4, 0], texts: [''] });
    check('HABIT 通知：時刻を空にすると外す', !JSON.parse(FILES.get('/icloud/habit/notify.json')).A2 && !PENDING.size);
  }

  // 同期：端末ごとのログに変更だけを足し、読むときに全端末分を重ねる（1 つのファイルを上書きし合って記録が消えないように）
  {
    const H = 'habit-widget.js';
    seedHabit(HAB.A);
    const asDevice = id => FILES.set('/docs/habit/device-id.txt', id);
    const inline = async now => (await run({ file: H, family: 'accessoryInline', now })).w.children[0].text;
    asDevice('iphone-aaa');
    await run({ file: H, app: true, now: T(0, 21), query: { habit: '読書' } });
    asDevice('ipad-bbb');
    await run({ file: H, app: true, now: T(0, 21, 5), query: { habit: '勉強' } });
    check('HABIT 同期：iPhone と iPad の記録がどちらも残る（3/3）', (await inline(T(0, 21, 10))) === 'HABIT 3/3 ・ すべて完了', await inline(T(0, 21, 10)));
    check('HABIT 同期：端末ごとのファイルに変更だけを書く', JSON.parse(FILES.get('/icloud/habit/log-iphone-aaa.json')).length === 1 && JSON.parse(FILES.get('/icloud/habit/log-ipad-bbb.json'))[0].h === '勉強'
      && FILES.get('/icloud/habit/records.json') === JSON.stringify(HAB.A));
    asDevice('iphone-aaa');
    await run({ file: H, app: true, now: T(0, 22), query: { habit: '勉強' }, alerts: [0, 0] });
    check('HABIT 同期：もう一方の端末でつけた記録も取り消せる（新しい方が勝つ）', (await inline(T(0, 22, 10))) === 'HABIT 2/3 ・ 次: 勉強', await inline(T(0, 22, 10)));
    r = await run({ file: H, app: true, now: T(0, 22), sheets: [9] });
    check('HABIT 同期：▶ →「同期の状態を確認」で端末ごとの件数', r.log.some(l => l.includes('iCloud（iPhone と iPad で共有）') && l.includes('ipad-bbb：1 件') && l.includes('iphone-aaa：2 件')), r.log.join(' | '));
  }

  seedHabit(null);
  r = await run({ file: 'habit-widget.js', family: 'small', now: T(0, 10) });
  t = dump(r.w);
  check('HABIT 記録ファイルなしでも表示', !r.errs.length && t.includes('タップで記録'));

  // ---------- CLOCK ----------（テスト環境の端末時刻は UTC）
  const dates = n => n.kind === 'date' ? [n] : (n.children || []).flatMap(dates);
  r = await run({ file: 'clock-widget.js', family: 'large', now: new FDate(2026, 9, 5, 10, 30, 15) });
  t = dump(r.w);
  check('CLOCK 時刻はタイマー表示で進む（10:30:15）', dates(r.w).every(d => d.style === 'timer') && t.includes('{10:30:15 semiboldMono 40'));
  check('CLOCK 世界時計と時差（初期値 LONDON 11:30:15 +1H / TOKYO 19:30:15 +9H）', t.includes('{11:30:15') && t.includes('"+1H"') && t.includes('"TOKYO"  <semiboldMono 11.5') && t.includes('{19:30:15') && t.includes('"+9H"'));
  check('CLOCK 次の正時に更新', r.w.refreshAfterDate.getTime() === new FDate(2026, 9, 5, 11, 0, 2).getTime());
  r = await run({ file: 'clock-widget.js', family: 'large', now: new FDate(2026, 9, 5, 0, 30, 15) });
  check('CLOCK 0 時台は 24:30:15', dump(r.w).includes('{24:30:15'));
  r = await run({ file: 'clock-widget.js', family: 'accessoryInline', now: new FDate(2026, 9, 5, 10), param: 'デリー,東京' });
  check('CLOCK 30 分単位の時差（+5.5H）と Parameter の都市', r.w.children[0].text === 'DELHI +5.5H ・ TOKYO +9H', r.w.children[0].text);
  r = await run({ file: 'clock-widget.js', family: 'small', now: new FDate(2026, 9, 5, 10), param: 'デリー' });
  check('CLOCK 時差が 30 分単位なら 30 分ごとに更新', r.w.refreshAfterDate.getTime() === new FDate(2026, 9, 5, 10, 30, 2).getTime());
  r = await run({ file: 'clock-widget.js', family: 'accessoryRectangular', now: new FDate(2026, 9, 5, 10), param: 'ロサンゼルス' });
  check('CLOCK ロック画面は略称（LA）', dump(r.w).includes('"LA"'));
  check('CLOCK タップで時計アプリ', (await run({ file: 'clock-widget.js', family: 'medium', now: new FDate(2026, 9, 5, 10) })).w.url === 'clock-alarm://');

  // ---------- LAUNCHER ----------
  const urls = n => (n.url && n.kind !== 'widget' ? [n.url] : []).concat((n.children || []).flatMap(urls));
  r = await run({ file: 'launcher-widget.js', family: 'medium', now: T(1, 10) });
  let u = urls(r.w);
  check('LAUNCHER 中：8 個それぞれ別のアプリを開く', u.length === 8 && new Set(u).size === 8 && u[2] === 'notion://' && u[3] === 'claude://', u.join(' '));
  t = dump(r.w);
  {
    const im = n => n.kind === 'image' ? [n] : (n.children || []).flatMap(im);
    const claude = r.w.children[0].children[0].children.find(c => c.url === 'claude://');   // 1 段目の CLAUDE
    // 赤いアプリ（Claude）は灰色の地に赤い点（2026-12-17 ユーザー選択・見本「RED」）。明暗の自動では赤い点を下に敷いた別の画像に
    const under = n => n.backgroundImage ? n.backgroundImage : (n.children || []).map(under).find(Boolean);
    const cu = under(claude), ci = im(claude)[0];
    check('LAUNCHER V2：タイルは全部灰色（黒地・赤い地なし）、Claude は灰色の地に赤い点・ラベルは灰色', (t.match(/bg#efefef/g) || []).length === 8 && !t.includes('bg#d71921') && !t.includes('bg#111111')
      && !!cu && cu.ops.length > 10 && cu.ops.every(o => o.c.hex === '#d71921') && !!ci.tintColor && ci.src.ops.every(o => o.c.hex === '#ffffff' && o.c.alpha < 0.1)
      && /"CLAUDE"  <mediumMono [\d.]+ #444444>/.test(t), t.slice(0, 300));
    const rl = await run({ file: 'launcher-widget.js', family: 'medium', now: T(1, 10), param: 'light' });
    const cl = rl.w.children[0].children[0].children.find(c => c.url === 'claude://'), cli = im(cl)[0], hx = [...new Set(cli.src.ops.map(o => o.c.hex))].sort().join();
    check('LAUNCHER light：Claude は 1 枚の画像（赤い点・灰色の消灯ドット）で塗らない', !cli.tintColor && !under(cl) && hx === '#d71921,#e2e2e2' && !dump(rl.w).includes('bg#d71921'), hx);
    const dots = im(r.w).filter(i => !i.symbol);
    check('LAUNCHER ドットアイコン：表示名が DOT ICONS にあるアプリ（CAL・TODO・NOTION…）はドット、無いもの（CLOCK）は線画のまま', dots.length === 7 && im(r.w).filter(i => i.symbol).map(i => i.symbol).join() === 'clock' && dots.every(i => i.imageSize.width === 38 && i.src.ops.length > 40), im(r.w).map(i => i.symbol || 'DOT').join());
  }
  check('LAUNCHER カレンダーは今日を開く', /^calshow:\d+$/.test(u[0]));
  check('LAUNCHER 1 時間ごとに描き直す（日付が変わる前ならその時刻）', r.w.refreshAfterDate.getTime() === T(1, 11).getTime()
    && (await run({ file: 'launcher-widget.js', family: 'medium', now: T(1, 23, 30) })).w.refreshAfterDate.getTime() === T(2, 0, 1).getTime(), String(r.w.refreshAfterDate));
  r = await run({ file: 'launcher-widget.js', family: 'large', now: T(1, 10) });
  check('LAUNCHER 大：16 個', urls(r.w).length === 16 && dump(r.w).includes('"APPS 16 · 1/2"'));
  r = await run({ file: 'launcher-widget.js', family: 'large', now: T(1, 10), param: '2' });
  check('LAUNCHER Parameter 2 で 2 ページ目（残り 2 個）', urls(r.w).join(' ') === 'shareddocuments:// translate://');
  r = await run({ file: 'launcher-widget.js', family: 'extraLarge', pad: true, now: T(1, 10) });
  check('LAUNCHER 特大：18 個すべて', urls(r.w).length === 18);
  r = await run({ file: 'launcher-widget.js', family: 'small', now: T(1, 10), scriptName: 'ランチャー' });
  check('LAUNCHER 小：1 個目を大きく出し、タップでそのまま開く（メニューを挟まない）', urls(r.w).length === 0 && /^calshow:\d+$/.test(r.w.url) && dump(r.w).includes('"CAL"'), r.w.url);
  r = await run({ file: 'launcher-widget.js', family: 'small', now: T(1, 10), param: '4' });
  check('LAUNCHER 小：Parameter の数字でセットの何個目か', r.w.url === 'claude://' && dump(r.w).includes('"CLAUDE"'), r.w.url);
  r = await run({ file: 'launcher-widget.js', family: 'small', now: T(1, 10), param: '99' });
  check('LAUNCHER 小：数字が多すぎれば最後の 1 個', r.w.url === 'translate://', r.w.url);
  r = await run({ file: 'launcher-widget.js', app: true, now: T(1, 10), query: { launch: 'menu' }, sheets: [3] });
  check('LAUNCHER 一覧で選ぶとそのアプリを開く', r.log.includes('open claude://'), r.log.join(' | '));

  // ---------- TILT（90 度回した時計） ----------
  // 画像（明暗の自動では、赤だけの画像を敷いたスタックの中にある）と、その下に敷いた赤の画像
  const firstImg = n => n.kind === 'image' ? n : (n.children || []).map(firstImg).find(Boolean);
  const underImg = n => n.backgroundImage ? n.backgroundImage : (n.children || []).map(underImg).find(Boolean);
  const tiltImg = x => firstImg(x.w).src;
  const tiltText = async (h, m, param) => (await run({ file: 'tilt-clock-widget.js', family: 'accessoryInline', now: T(0, h, m), param })).w.children[0].text;
  check('TILT 小数（既定）：23:10→23 / 23:40→23.5 / 7:40→7.5 / 0:05→0',
    [await tiltText(23, 10), await tiltText(23, 40), await tiltText(7, 40), await tiltText(0, 5)].join(' ') === '23時 23.5時 7.5時 0時');
  check('TILT 時刻：23:10→23:00 / 23:40→23:30', [await tiltText(23, 10, '時刻'), await tiltText(23, 40, '時刻,右')].join(' ') === '23:00 23:30');
  check('TILT 半：23:10→23時 / 23:40→23時半', [await tiltText(23, 10, '半'), await tiltText(23, 40, '半')].join(' ') === '23時 23時半');
  // 半の印：30 分前は消えたドット 1 つ、30 分過ぎは点いたドット 1 つ（点灯ドット数の差が 1）
  const litCount = async (m, param) => tiltImg(await run({ file: 'tilt-clock-widget.js', family: 'accessoryRectangular', now: T(0, 23, m), param })).ops.filter(o => o.c.alpha > .5).length;
  check('TILT 半の印は 30 分を過ぎると 1 つ点く', (await litCount(40, '半')) - (await litCount(10, '半')) === 1);
  r = await run({ file: 'tilt-clock-widget.js', family: 'accessoryRectangular', now: T(0, 23, 10) });
  check('TILT 次の 30 分で描き直す（23:10→23:30）', r.w.refreshAfterDate.getTime() === new FDate(2026, 9, 5, 23, 30, 5).getTime());
  r = await run({ file: 'tilt-clock-widget.js', family: 'accessoryRectangular', now: T(0, 23, 40) });
  check('TILT 23:40 の次は翌日 0:00', r.w.refreshAfterDate.getTime() === new FDate(2026, 9, 6, 0, 0, 5).getTime());
  const left = tiltImg(r), right = tiltImg(await run({ file: 'tilt-clock-widget.js', family: 'accessoryRectangular', now: T(0, 23, 40), param: '右' }));
  // 左：(x, y) = (v, 62 − u)／右：(150 − v, u) なので、右のドットは左を 180 度回した位置にある
  const centers = (img, f) => img.ops.map(o => f(o.r.x + o.r.width / 2, o.r.y + o.r.height / 2).map(n => n.toFixed(2)).join(',') + (o.c.alpha > .5 ? '#' : '.')).sort().join(' ');
  check('TILT 左と右は 180 度反対向き', centers(left, (x, y) => [150 - x, 62 - y]) === centers(right, (x, y) => [x, y]) && ascii(left, 5) !== ascii(right, 5));
  const inside = img => img.ops.every(o => o.r.x >= -0.01 && o.r.y >= -0.01 && o.r.x + o.r.width <= img.size.width + 0.01 && o.r.y + o.r.height <= img.size.height + 0.01);
  let allIn = true;
  for (const [h, m] of [[0, 5], [7, 40], [11, 40], [19, 10], [23, 40]]) for (const fam of ['accessoryRectangular', 'accessoryCircular', 'small'])
    for (const param of ['', '右', '時刻', '半,右']) {
      const x = await run({ file: 'tilt-clock-widget.js', family: fam, now: T(0, h, m), param });
      allIn = allIn && inside(tiltImg(x)) && (!underImg(x.w) || inside(underImg(x.w)));
    }
  check('TILT どの時刻・形・向きでもドットが枠の中に収まる', allIn && left.size.width === 150 && left.size.height === 62);
  {
    // 明暗の自動（ホーム画面・既定）：数字は白で描いて明暗で変わるインクで塗る。赤（● BEDTIME）は下に敷いた別の画像
    const x = await run({ file: 'tilt-clock-widget.js', family: 'small', now: T(0, 23, 40) }), im = firstImg(x.w), un = underImg(x.w);
    const hx = n => [...new Set(n.ops.map(o => o.c.hex))].join();
    check('TILT 明暗の自動：数字はインクで塗る白・赤は下の画像', !x.errs.length && hx(im.src) === '#ffffff' && !!im.tintColor && !!im.tintColor.dyn && !!un && hx(un) === '#d71921'
      && x.w.backgroundColor.dyn && x.w.backgroundColor.dyn.dark.hex === '#0f0f0f', hx(im.src) + ' / ' + (un ? hx(un) : '-'));
    const l = await run({ file: 'tilt-clock-widget.js', family: 'small', now: T(0, 23, 40), param: 'light' }), li = firstImg(l.w);
    check('TILT light：今まで通り 1 枚（黒と赤）・塗らない', !li.tintColor && hx(li.src).includes('#111111') && hx(li.src).includes('#d71921') && !underImg(l.w), hx(li.src));
    const lock = await run({ file: 'tilt-clock-widget.js', family: 'accessoryRectangular', now: T(0, 23, 40) }), lk = firstImg(lock.w);
    check('TILT ロック画面は今まで通り（白の濃淡・塗らない）', !lk.tintColor && hx(lk.src) === '#ffffff' && !underImg(lock.w));
  }

  // ---------- HOURGLASS（砂時計） ----------
  const HG = 'hourglass-widget.js';
  const hgOut = async (input, now) => { const x = await run({ file: HG, shortcut: input, now }); return x.log.find(l => l.startsWith('output ')) || 'output なし'; };
  reset();
  check('HOURGLASS ショートカット「6:00」を 0:00 に → 360 分で開始', (await hgOut('6:00', T(1, 0, 0))) === 'output 360');
  r = await run({ file: HG, family: 'medium', now: T(1, 2, 0) });
  t = dump(r.w);
  check('HOURGLASS 2:00 時点：残り 4:00:00・67%・00:00 → 06:00', t.includes('{4:00:00') && t.includes('"67%"') && t.includes('"00:00 → 06:00"') && t.includes('"6:00 まで"'), t);
  check('HOURGLASS 砂 1 粒ぶん（約 13 分）で描き直す', Math.abs(r.w.refreshAfterDate - T(1, 2, 0) - 6 * 3600000 / 28) < 1000);
  check('HOURGLASS タップでショートカット「砂時計」を開く', r.w.url === 'shortcuts://run-shortcut?name=' + encodeURIComponent('砂時計'));
  const sandLit = img => img.ops.filter(o => o.c.hex === '#111111' && o.c.alpha === 1).length;
  const hgImg = x => firstImg(x.w).src;
  const lit2 = sandLit(hgImg(await run({ file: HG, family: 'medium', now: T(1, 2, 0), param: 'light' })));
  const lit5 = sandLit(hgImg(await run({ file: HG, family: 'medium', now: T(1, 5, 0), param: 'light' })));
  check('HOURGLASS 砂の数は上下合わせて 28 のまま', lit2 === 28 && lit5 === 28, lit2 + ' / ' + lit5);
  check('HOURGLASS 落ちている砂粒だけ赤', hgImg(await run({ file: HG, family: 'medium', now: T(1, 2, 0), param: 'light' })).ops.filter(o => o.c.hex === '#d71921').length === 1);
  {
    // 明暗の自動（既定）：砂・空きは白の濃淡（明暗で変わるインクで塗る）、落ちている砂粒（赤）は同じ大きさの下の画像
    const x = await run({ file: HG, family: 'medium', now: T(1, 2, 0) }), im = firstImg(x.w), un = underImg(x.w);
    const host = (function find(n) { return (n.children || []).includes(im) ? n : (n.children || []).map(find).find(Boolean); })(x.w);
    check('HOURGLASS 明暗の自動：砂はインクで塗る白・赤い砂粒は下の画像 1 つ', !x.errs.length && im.src.ops.every(o => o.c.hex === '#ffffff') && im.src.ops.filter(o => o.c.alpha === 1).length === lit2
      && !!im.tintColor && !!im.tintColor.dyn && !!un && un.ops.length === 1 && un.ops[0].c.hex === '#d71921' && host.size.width === im.imageSize.width && host.size.height === im.imageSize.height);
  }
  r = await run({ file: HG, family: 'accessoryInline', now: T(1, 7, 0) });
  check('HOURGLASS 終わったら DONE（インラインは「終了」）', r.w.children[0].text === '砂時計 06:00 終了', r.w.children[0].text);
  r = await run({ file: HG, family: 'accessoryInline', now: T(1, 19, 0) });
  check('HOURGLASS 終わって 12 時間を過ぎたら待機', r.w.children[0].text === '砂時計 待機中');
  check('HOURGLASS「25」→ 25 分', (await hgOut('25', T(1, 9, 0))) === 'output 25');
  check('HOURGLASS「7:30」を 8:00 に → 翌日 7:30 まで（1410 分）', (await hgOut('７:30'.replace('７', '7'), T(1, 8, 0))) === 'output 1410');
  check('HOURGLASS 時刻のいろいろな書き方（23:00 に → 6:30 まで 450 分）',
    (await hgOut('6時30分', T(1, 23, 0))) === 'output 450' && (await hgOut('午前6:30', T(1, 23, 0))) === 'output 450'
    && (await hgOut('2026/10/07 6:30', T(1, 23, 0))) === 'output 450' && (await hgOut('６：３０', T(1, 23, 0))) === 'output 450');
  check('HOURGLASS 午後の時刻（9:00 に「午後11:15」→ 855 分）', (await hgOut('午後11:15', T(1, 9, 0))) === 'output 855');
  check('HOURGLASS「7時」→ 7:00 まで（6:00 に → 60 分）', (await hgOut('7時', T(1, 6, 0))) === 'output 60');
  check('HOURGLASS 長さの書き方（25分→25／1時間→60／1.5時間→90／1時間30分→90）',
    [await hgOut('25分', T(1, 9, 0)), await hgOut('1時間', T(1, 9, 0)), await hgOut('1.5時間', T(1, 9, 0)), await hgOut('1時間30分', T(1, 9, 0))].join(' ')
      === 'output 25 output 60 output 90 output 90');
  check('HOURGLASS 読めない値は開始しない（何も返さない）', (await hgOut('あとで', T(1, 8, 0))) === 'output なし');
  check('HOURGLASS「停止」で記録を消す（何も返さない）', (await hgOut('停止', T(1, 8, 10))) === 'output なし'
    && (await run({ file: HG, family: 'accessoryInline', now: T(1, 8, 20) })).w.children[0].text === '砂時計 待機中');
  seedHourglass(T(1, 0), T(1, 6));
  const tl = hgImg(await run({ file: HG, family: 'accessoryRectangular', now: T(1, 2, 0), param: '左' }));
  const tr = hgImg(await run({ file: HG, family: 'accessoryRectangular', now: T(1, 2, 0), param: '右' }));
  const ctr = (img, f) => img.ops.map(o => f(o.r.x + o.r.width / 2, o.r.y + o.r.height / 2).map(n => n.toFixed(2)).join(',') + o.c.alpha).sort().join(' ');
  check('HOURGLASS 左・右に回すと 180 度反対向き', ctr(tl, (x, y) => [150 - x, 62 - y]) === ctr(tr, (x, y) => [x, y]));
  const only = hgImg(await run({ file: HG, family: 'accessoryRectangular', now: T(1, 2, 0), param: 'だけ' }));
  const onlyR = hgImg(await run({ file: HG, family: 'accessoryRectangular', now: T(1, 2, 0), param: 'だけ,右' }));
  const onlyHome = hgImg(await run({ file: HG, family: 'small', now: T(1, 2, 0), param: 'だけ,light' }));
  const xs = only.ops.map(o => o.r.x + o.r.width / 2);
  check('HOURGLASS「だけ」：縦長の砂時計（9×21）を長方形いっぱいに横倒しで描く', Math.max(...xs) - Math.min(...xs) > 130 && only.ops.length === onlyR.ops.length,
    (Math.max(...xs) - Math.min(...xs)).toFixed(0) + 'pt');
  check('HOURGLASS「だけ」：砂は上下合わせて 39 粒・落ちている砂粒だけ赤', sandLit(onlyHome) === 39 && onlyHome.ops.filter(o => o.c.hex === '#d71921').length === 1, String(sandLit(onlyHome)));
  check('HOURGLASS「だけ」：左と右は 180 度反対向き', ctr(only, (x, y) => [150 - x, 62 - y]) === ctr(onlyR, (x, y) => [x, y]));
  check('HOURGLASS 回した表示は枠の中に収まる', [only, onlyR].every(img => img.ops.every(o => o.r.x >= -0.01 && o.r.y >= -0.01 && o.r.x + o.r.width <= 150.01 && o.r.y + o.r.height <= 62.01)) && [tl, tr].every(img => img.ops.every(o => o.r.x >= -0.01 && o.r.y >= -0.01 && o.r.x + o.r.width <= 150.01 && o.r.y + o.r.height <= 62.01)));

  // ---------- LAUNCHER の編集画面（▶ メニュー：0 アプリを開く / 1 アプリを編集 / 2 小 …）----------
  const L = 'launcher-widget.js';
  const lUrls = async (param, fam = 'medium') => urls((await run({ file: L, family: fam, now: T(1, 10), param })).w);
  // ui：開いた一覧画面ごとの操作。tap(table, 文字) で行を選ぶ、btn(table, 文字, ボタン) で行のボタンを押す
  const tap = (tb, text) => { const r = tb.find(text); return r.onSelect(tb.rows.indexOf(r)); };
  const btn = (tb, text, b) => tb.find(text).cells.find(c => c.type === 'button' && c.title === b).onTap();
  const edit = (ui, opt = {}) => run({ file: L, app: true, now: T(1, 10), sheets: [1].concat(opt.sheets || []), texts: opt.texts, alerts: opt.alerts, photos: opt.photos, web: opt.web, ui });
  reset();
  let seen = [];
  await edit([async tb => { seen = tb.lines(); }]);
  check('LAUNCHER 編集画面：セット名・アプリの行（アイコン・表示名・日本語名）・ページの区切り・追加',
    seen[0].startsWith('セット：すべて') && seen.some(l => l === 'NOTION') && seen.filter(l => l.startsWith('── ここから')).length === 2 && seen[seen.length - 1] === '＋ アプリを追加', seen.slice(0, 4).join(' / '));
  // セットを作る（空）→ 追加画面で 2 つ入れて 1 つ外す
  await edit([async tb => { await tap(tb, 'セット：すべて'); await tap(tb, '＋ アプリを追加'); }, async tb => { await tap(tb, 'NOTION'); await tap(tb, 'YT'); await tap(tb, 'LINE'); await tap(tb, 'LINE'); seen = tb.lines(); }],
    { sheets: [0, 0], texts: ['勉強'] });
  check('LAUNCHER セットを作る → 追加画面でタップして入れる・外す（✓）', (await lUrls('勉強')).join(' ') === 'notion:// youtube://' && seen.some(l => l.includes('YT') && l.endsWith('✓')) && seen.some(l => l.startsWith('LINE') && !l.endsWith('✓')),
    (await lUrls('勉強')).join(' '));
  check('LAUNCHER 追加画面は種類ごと（Apple のアプリ／勉強・仕事／AI／SNS・連絡／エンタメ／買い物・お金／生活・その他）', ['Apple のアプリ', '勉強・仕事', 'AI', 'SNS・連絡', 'エンタメ', '買い物・お金', '生活・その他'].every(c => seen.includes(c)));
  // ⇅ 並べ替え（WebView）：ページでの並びを閉じたときに読み出して保存。ページの中身も確かめる
  let page = '';
  await edit([async tb => { await tap(tb, 'セット：すべて'); await tap(tb, '⇅ 並べ替え'); }], { sheets: [0], web: html => { page = html; return { ORDER: [1, 0] }; } });
  const js = (page.match(/<script>([\s\S]*)<\/script>/) || [])[1] || '';
  let parsed = true; try { new Function(js); } catch (e) { parsed = false; }
  check('LAUNCHER 並べ替え：長押しドラッグのページ（タイル・日本語名・元に戻す）を開き、閉じたら並びを保存', (await lUrls('勉強')).join(' ') === 'youtube:// notion://'
    && (page.match(/class="t[^"]*" data-i=/g) || []).length === 2 && page.includes('YouTube') && page.includes('元の並びに戻す') && parsed && js.includes('touchstart'), (await lUrls('勉強')).join(' '));
  await edit([async tb => { await tap(tb, 'セット：すべて'); await tap(tb, '⇅ 並べ替え'); }], { sheets: [0], web: () => ({ ORDER: [0, 0] }) });
  check('LAUNCHER 並べ替え：おかしな並びは保存しない', (await lUrls('勉強')).join(' ') === 'youtube:// notion://');
  await edit([async tb => { await tap(tb, 'セット：すべて'); await tap(tb, '⇅ 並べ替え'); }], { sheets: [0], web: () => ({ ORDER: [1, 0] }) });
  // ↑ で並べ替え、✕ で外す、行のタップで表示名を変える
  await edit([async tb => { await tap(tb, 'セット：すべて'); btn(tb, 'YT', '↑'); }], { sheets: [0] });
  check('LAUNCHER ↑ で並べ替え', (await lUrls('勉強')).join(' ') === 'youtube:// notion://');
  await edit([async tb => { await tap(tb, 'セット：すべて'); await tap(tb, 'YT'); }], { sheets: [0, 0], texts: ['tube'] });
  check('LAUNCHER 行をタップして表示名を変える（大文字に）', dump((await run({ file: L, family: 'medium', now: T(1, 10), param: '勉強' })).w).includes('"TUBE"'));
  await edit([async tb => { await tap(tb, 'セット：すべて'); btn(tb, 'TUBE', '✕'); }], { sheets: [0] });
  check('LAUNCHER ✕ で外す', (await lUrls('勉強')).join(' ') === 'notion://');
  // 自分で入れる（URL）
  await edit([async tb => { await tap(tb, 'セット：すべて'); await tap(tb, '＋ アプリを追加'); }, async tb => { await tap(tb, '＋ 自分で入れる'); }],
    { sheets: [0, 0, 6, 1], texts: ['myapp://', 'my'] });
  r = await run({ file: L, family: 'medium', now: T(1, 10), param: '勉強' });
  check('LAUNCHER 自分で入れる（URL・表示名・アイコン・色）', urls(r.w).join(' ') === 'notion:// myapp://' && dump(r.w).includes('[SF star 19 #d71921') && !dump(r.w).includes('bg#d71921'), urls(r.w).join(' '));
  // アイコンを写真から選ぶ（自分で入れるとき・変更するとき）
  const pic = shot(1200, 800, [], [0, 0, 0], 'myphoto');
  await edit([async tb => { await tap(tb, 'セット：すべて'); await tap(tb, '＋ アプリを追加'); }, async tb => { await tap(tb, '＋ 自分で入れる'); }],
    { sheets: [0, 1, 1], texts: ['ゲーム', 'game'], photos: [pic] });
  const sets = JSON.parse(FILES.get('/icloud/launcher/sets.json')), mine = sets.find(x => x.name === '勉強').apps.find(a => a.label === 'GAME');
  const saved = mine && FILES.get('/icloud/launcher/icons/' + mine.image);
  check('LAUNCHER 自分で入れる：ショートカット＋写真から選んだ画像（正方形 180px に切り抜いて保存）', !!saved && saved.size.width === 180 && saved.size.height === 180
    && mine.url === 'shortcuts://run-shortcut?name=' + encodeURIComponent('ゲーム') && !mine.style, JSON.stringify(mine));
  check('LAUNCHER 写真を選ぶと noDot（表示名が同じドットアイコンより写真）', !!mine && mine.noDot === true, JSON.stringify(mine));
  r = await run({ file: L, family: 'medium', now: T(1, 10), param: '勉強' });
  const tiles = n => (n.children || []).flatMap(c => (c.kind === 'image' ? [c] : tiles(c)));
  check('LAUNCHER 自分の画像はタイルいっぱいに表示（線画・地の色なし）', tiles(r.w).some(i => !i.symbol && i.imageSize.width === 38), dump(r.w).split('\n').filter(l => l.includes('[')).slice(-3).join(' / '));
  await edit([async tb => { await tap(tb, 'セット：すべて'); await tap(tb, 'GAME'); }], { sheets: [0, 2, 5] });
  check('LAUNCHER アイコンを線画に戻すと画像は外れる', !JSON.parse(FILES.get('/icloud/launcher/sets.json')).find(x => x.name === '勉強').apps.find(a => a.label === 'GAME').image);
  {
    // 前に写真を選んだだけのアプリ（noDot なし）は、表示名にドットアイコンがあればドット（2026-12-17 ユーザー指摘「変わってない」：
    // COOP・RKTNPAY・ENGBAT が前の写真のままだった）。写真を選び直した（noDot）アプリと、ドットが無いアプリは写真
    const keep = FILES.get('/icloud/launcher/sets.json');
    FILES.set('/icloud/launcher/icons/old-coop.png', shot(180, 180, [], [0, 0, 0], 'oldcoop'));
    FILES.set('/icloud/launcher/icons/my-turtle.png', shot(180, 180, [], [0, 0, 0], 'myturtle'));
    FILES.set('/icloud/launcher/icons/my-game.png', shot(180, 180, [], [0, 0, 0], 'mygame'));
    FILES.set('/icloud/launcher/sets.json', JSON.stringify([{ name: '写真', apps: [
      { label: 'COOP', icon: 'building.2', url: 'https://example.com/coop', image: 'old-coop.png' },
      { label: 'ENGBAT', icon: 'dot:engbat', url: 'https://example.com/engbat', image: 'my-turtle.png', noDot: true },
      { label: 'GAME', icon: 'star', url: 'game://', image: 'my-game.png' }] }]));
    const ts = tiles((await run({ file: L, family: 'medium', now: T(1, 10), param: '写真' })).w);
    {
      // DRIVE（Google ドライブ・2026-12-18 追加）：選択肢の「ドライブ」（表示名 DRIVE）はドットアイコンで出る
      const keep2 = FILES.get('/icloud/launcher/sets.json');
      FILES.set('/icloud/launcher/sets.json', JSON.stringify([{ name: 'D', apps: [{ label: 'DRIVE', icon: 'externaldrive', url: 'googledrive://' }] }]));
      const dr = tiles((await run({ file: L, family: 'medium', now: T(1, 10), param: 'D' })).w);
      check('LAUNCHER DRIVE はドットアイコン（雲と上向きの矢印）', dr.length === 1 && !dr[0].symbol && dr[0].src.ops.length > 40, dr.map(i => i.symbol || (i.src.ops || []).length).join());
      FILES.set('/icloud/launcher/sets.json', keep2);
    }
    check('LAUNCHER 前の写真よりドットアイコン（COOP）／選び直した写真（ENGBAT）とドットの無いアプリ（GAME）は写真',
      ts.length === 3 && ts[0].src.ops.length > 40 && ts[1].src.name === 'myturtle' && ts[2].src.name === 'mygame', ts.map(i => i.src.name || (i.src.ops || []).length).join());
    FILES.set('/icloud/launcher/sets.json', keep);
  }
  await edit([async tb => { await tap(tb, 'セット：すべて'); btn(tb, 'GAME', '✕'); }], { sheets: [0] });

  // 名前変更・使えない名前・削除・初期化
  await edit([async tb => { await tap(tb, 'セット：すべて'); await tap(tb, 'セット：勉強'); }], { sheets: [0, 2], texts: ['学校'] });
  check('LAUNCHER セットの名前を変える（古い名前は最初のセットになる）', (await lUrls('学校')).length === 2 && (await lUrls('勉強')).length === 8);
  r = await edit([async tb => { await tap(tb, 'セット：すべて'); }], { sheets: [1], texts: ['2'] });
  check('LAUNCHER 数字・dark・透明 はセット名に使えない', r.log.some(l => l.includes('使えない名前です')));
  await edit([async tb => { await tap(tb, 'セット：すべて'); await tap(tb, 'セット：学校'); }], { sheets: [0, 3], alerts: [0] });
  check('LAUNCHER セットを削除', (await lUrls('学校')).length === 8 && JSON.parse(FILES.get('/icloud/launcher/sets.json')).length === 1);
  await edit([async tb => { btn(tb, 'CAL', '✕'); await tap(tb, 'セット：すべて'); }], { sheets: [3], alerts: [0] });
  check('LAUNCHER 初期に戻す', (await lUrls('', 'extraLarge')).length === 18);
  await edit([async tb => { await tap(tb, 'セット：すべて'); }], { sheets: [0, 1], texts: ['朝'] });
  r = await run({ file: L, family: 'small', now: T(1, 10), param: '朝', scriptName: 'L' });
  check('LAUNCHER 小：セット名の Parameter でそのセットの 1 個目（複製したセット「朝」）', /^calshow:\d+$/.test(r.w.url), r.w.url);

  // 選択肢（追加画面の一覧）の編集。初めて作るときは今セットに入っているアプリも入れる
  reset();
  FILES.set('/icloud/launcher/sets.json', JSON.stringify([{ name: '朝', apps: [{ label: 'NOTION', icon: 'doc.text', url: 'notion://' }, { label: 'FOO', icon: 'star', url: 'foo://' }] }]));
  const cat = () => JSON.parse(FILES.get('/icloud/launcher/catalog.json')).groups;
  const inCat = url => cat().find(g => g.items.some(x => x.url === url));
  const setUrls = () => JSON.parse(FILES.get('/icloud/launcher/sets.json'))[0].apps.map(a => a.url).join(' ');
  await edit([async tb => { await tap(tb, '＋ アプリを追加'); }, async tb => { seen = tb.lines(); }]);
  check('LAUNCHER 選択肢：初めて作るとき、セットの中の一覧に無いアプリを「自分で追加」に入れる', (inCat('foo://') || {}).cat === '自分で追加' && inCat('notion://').cat !== '自分で追加'
    && seen.includes('自分で追加') && seen.some(l => l.startsWith('FOO')) && seen.includes('✎ 選択肢を編集'), JSON.stringify(cat().map(g => g.cat)));
  // 選択肢を追加（新しい種類「ゲーム」）→ 追加画面に出て、タップでセットに入る
  await edit([async tb => { await tap(tb, '＋ アプリを追加'); }, async tb => { await tap(tb, '✎ 選択肢を編集'); await tap(tb, 'BAR'); }, async tb => { await tap(tb, '＋ 選択肢を追加'); seen = tb.lines(); }],
    { sheets: [0, 0, 0, 8], texts: ['bar://', 'バー', 'bar', 'ゲーム'], alerts: [0] });
  const bar = (inCat('bar://') || { items: [] }).items.find(x => x.url === 'bar://');
  check('LAUNCHER 選択肢を追加（日本語名・表示名・新しい種類）→ 追加画面でセットに入れる', !!bar && inCat('bar://').cat === 'ゲーム' && bar.name === 'バー' && bar.label === 'BAR'
    && setUrls() === 'notion:// foo:// bar://' && seen.some(l => l.startsWith('ゲーム（1）')), JSON.stringify(bar) + ' / ' + setUrls());
  // 選択肢の変更・並べ替え・外す（セットの中はそのまま）
  await edit([async tb => { await tap(tb, '＋ アプリを追加'); }, async tb => { await tap(tb, '✎ 選択肢を編集'); }, async tb => { await tap(tb, 'BAR'); }], { sheets: [0], texts: ['バー２'] });
  check('LAUNCHER 選択肢の日本語名を変える', inCat('bar://').items[0].name === 'バー２');
  await edit([async tb => { await tap(tb, '＋ アプリを追加'); }, async tb => { await tap(tb, '✎ 選択肢を編集'); }, async tb => { btn(tb, 'TODO', '↑'); }]);
  check('LAUNCHER 選択肢を ↑ で並べ替え', cat()[0].items.slice(0, 2).map(x => x.label).join(' ') === 'TODO CAL', cat()[0].items.slice(0, 3).map(x => x.label).join(' '));
  await edit([async tb => { await tap(tb, '＋ アプリを追加'); }, async tb => { await tap(tb, '✎ 選択肢を編集'); }, async tb => { btn(tb, 'BAR', '✕'); }]);
  check('LAUNCHER 選択肢を ✕ で外す（セットの中には残る）', !inCat('bar://') && setUrls() === 'notion:// foo:// bar://');
  // 保存済みの選択肢（古い配列の形）に、コードで増えた初期の選択肢を足す。外したものは戻さない
  FILES.set('/icloud/launcher/catalog.json', JSON.stringify([{ cat: 'Apple のアプリ', items: [{ name: 'カレンダー', label: 'CAL', icon: 'calendar', url: 'calshow:' }] }]));
  await edit([async tb => { await tap(tb, '＋ アプリを追加'); }, async tb => { seen = tb.lines(); }]);
  check('LAUNCHER 古い選択肢に、増えた初期の選択肢（iPad のアプリ）を足す', ['obsidian://', 'ibooks://', 'discord://'].every(u => inCat(u)) && cat().length === 7
    && seen.includes('AI') && seen.some(l => l.startsWith('OBSDN')), JSON.stringify(cat().map(g => g.cat + g.items.length)));
  await edit([async tb => { await tap(tb, '＋ アプリを追加'); }, async tb => { await tap(tb, '✎ 選択肢を編集'); }, async tb => { btn(tb, 'OBSDN', '✕'); }]);
  await edit([async tb => { await tap(tb, '＋ アプリを追加'); }]);
  check('LAUNCHER 外した初期の選択肢は、開き直しても戻らない', !inCat('obsidian://'));
  // 自分で入れたアプリは「自分で追加」にも入る
  await edit([async tb => { await tap(tb, '＋ アプリを追加'); }, async tb => { await tap(tb, '＋ 自分で入れる'); }], { sheets: [0, 0, 0], texts: ['baz://', 'baz'] });
  check('LAUNCHER 自分で入れたアプリは選択肢の「自分で追加」にも入る', (inCat('baz://') || {}).cat === '自分で追加');
  // 初期の選択肢に戻す：今セットに入っているアプリ（外した BAR も）を入れて作り直す
  await edit([async tb => { await tap(tb, '＋ アプリを追加'); }, async tb => { await tap(tb, '✎ 選択肢を編集'); }, async tb => { await tap(tb, '初期の選択肢に戻す'); }], { alerts: [0] });
  check('LAUNCHER 初期の選択肢に戻す（セットの中のアプリも入れる）', !cat().some(x => x.cat === 'ゲーム') && ['foo://', 'bar://', 'baz://'].every(u => (inCat(u) || {}).cat === '自分で追加'),
    JSON.stringify(cat().map(g => g.cat + g.items.length)));
  // ショートカット名の置き換え（日本語名 → ユーザーが作った「アプリを開く N」）。保存済みのセット・選択肢も読むときに直す
  const oldSafari = 'shortcuts://run-shortcut?name=' + encodeURIComponent('Nothing X'), newSafari = 'shortcuts://run-shortcut?name=' + encodeURIComponent('アプリを開く 41');
  FILES.set('/icloud/launcher/sets.json', JSON.stringify([{ name: '朝', apps: [{ label: 'NTHX', icon: 'headphones', url: oldSafari }, { label: 'SAFARI', icon: 'safari', url: 'shortcuts://run-shortcut?name=' + encodeURIComponent('アプリを開く 2') }, { label: 'CALC', icon: 'x', url: 'shortcuts://run-shortcut?name=' + encodeURIComponent('計算機') }] }]));
  FILES.set('/icloud/launcher/catalog.json', JSON.stringify({ groups: [{ cat: 'Apple のアプリ', items: [{ name: 'Nothing X', label: 'NTHX', icon: 'headphones', url: oldSafari }] }], known: [oldSafari] }));
  r = await run({ file: L, family: 'medium', now: T(1, 10), param: '朝' });
  check('LAUNCHER 保存済みのセットの開く先を、作ったショートカットの名前・直接開く URL に置き換える', urls(r.w).join(' ') === [newSafari, 'x-safari-https://www.google.com', 'calc://'].join(' ') && setUrls() === urls(r.w).join(' '), urls(r.w).join(' '));
  await edit([async tb => { await tap(tb, '＋ アプリを追加'); }]);
  check('LAUNCHER 保存済みの選択肢も置き換え、二重にならない', cat().flatMap(g => g.items).filter(x => x.url === newSafari).length === 1 && !JSON.stringify(cat()).includes(oldSafari)
    && (inCat('abceed://') || {}).cat === '勉強・仕事' && !inCat('shortcuts://run-shortcut?name=' + encodeURIComponent('アプリを開く 2')));
  // 2026-10-25 Safari で開くのを確かめたアプリ：ショートカット経由の保存済みセットを URL 直接に
  const scu = n => 'shortcuts://run-shortcut?name=' + encodeURIComponent(n);
  FILES.set('/icloud/launcher/sets.json', JSON.stringify([{ name: '朝', apps: [['MUJI', 'アプリを開く 39'], ['RKTNPAY', 'アプリを開く 84'], ['PHONE', 'アプリを開く 107'], ['REMOTE', 'リモコン'], ['ICLOUD', 'iCloud Drive']].map(([label, n]) => ({ label, icon: 'x', url: scu(n) })) }]));
  r = await run({ file: L, family: 'medium', now: T(1, 10), param: '朝' });
  check('LAUNCHER MUJI・楽天ペイ・電話・リモコン・iCloud Drive は URL で直接開く', urls(r.w).join(' ') === 'mujipassport:// rakutenpay:// mobilephone:// tvremote:// shareddocuments://', urls(r.w).join(' '));
  // setlog：スクリプトに入れた白黒の画像を初期のアイコンに。保存済みのセットにも入れ、線画に戻したら入れ直さない
  const SETLOG = 'shortcuts://run-shortcut?name=' + encodeURIComponent('アプリを開く 23');
  FILES.set('/icloud/launcher/sets.json', JSON.stringify([{ name: '朝', apps: [{ label: 'SETLOG', icon: 'list.bullet', url: SETLOG }, { label: 'NOTION', icon: 'doc.text', url: 'notion://' }] }]));
  r = await run({ file: L, family: 'medium', now: T(1, 10), param: '朝' });
  check('LAUNCHER setlog はドットアイコン（初期の白黒の画像より優先。画像は保存済みのセットにも入る）', tiles(r.w).filter(i => !i.symbol && (i.src.ops || []).length > 20).length === 2 && JSON.parse(FILES.get('/icloud/launcher/sets.json'))[0].apps[0].image === 'builtin:setlog', dump(r.w).split('\n').filter(l => l.includes('[')).slice(0, 2).join(' / '));
  await edit([async tb => { await tap(tb, 'SETLOG'); }], { sheets: [2, 6] });
  r = await run({ file: L, family: 'medium', now: T(1, 10), param: '朝' });
  {
    const a0 = JSON.parse(FILES.get('/icloud/launcher/sets.json'))[0].apps[0];
    check('LAUNCHER setlog を線画に選び直したら線画のまま（画像もドットも入れ直さない）', tiles(r.w)[0].symbol === 'star' && !a0.image && a0.noDot === true, JSON.stringify(a0));
  }
  // ドットアイコンを選ぶ（アイコン →「ドットアイコンから選ぶ」→ 一覧）：表示名が違っても使える
  await edit([async tb => { await tap(tb, 'SETLOG'); }], { sheets: [2, 3, 12] });
  r = await run({ file: L, family: 'medium', now: T(1, 10), param: '朝' });
  {
    const a0 = JSON.parse(FILES.get('/icloud/launcher/sets.json'))[0].apps[0];
    check('LAUNCHER ドットアイコンを一覧から選ぶ（icon が dot:キー・線画の指定は外れる）', a0.icon === 'dot:study' && !a0.noDot && !tiles(r.w)[0].symbol && tiles(r.w)[0].src.ops.length > 40, JSON.stringify(a0));
  }
  reset();

  // ---------- タップ領域の分割 ----------
  r = await run({ file: 'clock-widget.js', family: 'large', now: new FDate(2026, 9, 5, 10) });
  check('CLOCK 大：時刻→アラーム／24H→タイマー／世界時計→世界時計', urls(r.w).join(' ') === 'clock-alarm:// clock-timer:// clock-worldclock://', urls(r.w).join(' '));
  r = await run({ file: 'clock-widget.js', family: 'medium', now: new FDate(2026, 9, 5, 10) });
  check('CLOCK 中：時刻→アラーム／世界時計の行→世界時計／24 時間の点→タイマー（PDF の形）', urls(r.w).join(' ') === 'clock-alarm:// clock-worldclock:// clock-timer://', urls(r.w).join(' '));
  r = await run({ file: 'todo-widget.js', family: 'large', now: T(0, 10, 30), reminders: REM.A });
  const cal1 = 'calshow:' + Math.floor(T(1, 0).getTime() / 1000 - 978307200);
  check('TODO 大：明日の欄はカレンダーの明日', urls(r.w).join(' ') === cal1 && r.w.url === 'x-apple-reminderkit://', urls(r.w).join(' '));
  r = await run({ file: 'todo-widget.js', family: 'medium', now: T(0, 10, 30), reminders: REM.A.slice(0, 2).concat(REM.A.slice(5)) });
  check('TODO 中：明日の区切りと行はカレンダーの明日', urls(r.w).length >= 1 && urls(r.w).every(x => x === cal1), urls(r.w).join(' '));
  r = await run({ file: 'countdown-widget.js', family: 'large', now: T(0, 10, 30) });
  check('COUNTDOWN 大：今年の帯はカレンダーの今日', urls(r.w).includes('calshow:' + Math.floor(T(0, 10, 30).getTime() / 1000 - 978307200)), urls(r.w).join(' '));

  // ---------- DASHBOARD（特大に複数並べる）----------
  {
    const fs = require('fs'), path = require('path');
    const SRC = { calendar: 'today-tomorrow-widget.js', countdown: 'countdown-widget.js', habit: 'habit-widget.js', todo: 'todo-widget.js', clock: 'clock-widget.js', launcher: 'launcher-widget.js', hourglass: 'hourglass-widget.js' };
    const install = () => Object.entries(SRC).forEach(([n, f]) => FILES.set('/icloud/' + n + '.js', fs.readFileSync(path.join(__dirname, '..', f), 'utf8')));
    const Dsh = 'dashboard-widget.js';
    // 枠の区切りは V2 で点線の画像（子を持たない）になった。スタックだけを見る
    const slotsOf = w => w.children[0].children.filter(c => c.kind === 'stack' && c.children.length).flatMap(c => c.children.filter(x => x.kind === 'stack' && (x.children.length || x.padding)));
    // 枠の中身の高さ（見積もり）が枠に収まるか
    const over = w => slotsOf(w).map(sl => { const inner = sl.children.map(H).reduce((a, b) => a + b, 0) + (sl.padding ? sl.padding[0] + sl.padding[2] : 0); return inner - sl.size.height; });
    const ev = [{ title: '英語', startDate: T(0, 13), endDate: T(0, 14), isAllDay: false, location: 'B棟', calendar: { title: '大学' } }];
    reset(); seedHabit(HAB.A); install();
    r = await run({ file: Dsh, family: 'extraLarge', pad: true, now: T(0, 10, 30), events: ev, reminders: REM.A });
    let sl = slotsOf(r.w), t = dump(r.w);
    check('DASHBOARD A：中 × 4（カレンダー・カウントダウン・習慣・TODO が中サイズで並ぶ）', sl.length === 4 && sl.every(x => x.size.height === 170 && x.size.width === 357 && !x.backgroundColor) && t.includes('"英語"') && t.includes('冬休み') && t.includes('読書') && t.includes('レポート提出') && !r.errs.length, (r.errs[0] || '') + over(r.w).join(','));
    check('DASHBOARD A：枠に収まる（見積もり）', over(r.w).every(x => x <= 0), over(r.w).join(','));
    check('DASHBOARD 習慣のタップ先は habit スクリプト', t.includes('scriptName=habit&habit='), '');
    for (const [k, n] of [['B', 3], ['C', 2], ['D', 3]]) {
      r = await run({ file: Dsh, family: 'extraLarge', pad: true, now: T(0, 10, 30), events: ev, reminders: REM.A, param: k });
      check('DASHBOARD ' + k + '：枠 ' + n + ' つ・大は高さ 342・枠に収まる', slotsOf(r.w).length === n && slotsOf(r.w).some(x => x.size.height === 342) && over(r.w).every(x => x <= 0) && !r.errs.length, over(r.w).join(',') + ' ' + (r.errs[0] || ''));
    }
    // E：3 列（既定は 縦長・小×2・縦長）
    r = await run({ file: Dsh, family: 'extraLarge', pad: true, now: T(0, 10, 30), events: ev, reminders: REM.A, param: 'E' });
    sl = slotsOf(r.w); t = dump(r.w);
    check('DASHBOARD E：3 列（縦長・小×2・縦長）・枠に収まる', sl.length === 4 && sl.map(x => x.size.width + 'x' + x.size.height).join(' ') === '237x342 237x170 237x170 237x342' && over(r.w).every(x => x <= 0) && !r.errs.length && t.includes('"英語"') && t.includes('筋トレ') && sl.every(x => W(x) <= x.size.width + 0.5), sl.map(x => Math.round(W(x))).join(',') + ' ' + sl.map(x => x.size.width + 'x' + x.size.height).join(' ') + ' ' + over(r.w).join(',') + ' ' + (r.errs[0] || ''));
    // ▶ →「並べ方を選ぶ」→ E、「枠の中身を選ぶ」→ 右の列の形を切り替え（枠 4 つの下の 3 番目）→ 右下（小）にランチャー
    await run({ file: Dsh, app: true, pad: true, now: T(0, 10, 30), sheets: [2, 4] });
    await run({ file: Dsh, app: true, pad: true, now: T(0, 10, 30), sheets: [3, 6] });
    await run({ file: Dsh, app: true, pad: true, now: T(0, 10, 30), sheets: [3, 4, 0, 5], texts: [''] });
    r = await run({ file: Dsh, family: 'extraLarge', pad: true, now: T(0, 10, 30), events: ev, reminders: REM.A });
    sl = slotsOf(r.w);
    check('DASHBOARD E：列の形を切り替え（右を小×2）・右下にランチャー（小）', sl.length === 5 && sl[4].size.height === 170 && dump(sl[4]).includes('"CAL"') && dump(sl[4]).includes('[DOT') && JSON.parse(FILES.get('/icloud/dashboard/layout.json')).sets[0].e.join('') === 'TSS', sl.length + ' ' + FILES.get('/icloud/dashboard/layout.json'));
    // 縦長の列にランチャー（大）：タイルを列の幅に縮める
    await run({ file: Dsh, app: true, pad: true, now: T(0, 10, 30), sheets: [3, 0, 0, 5], texts: [''] });
    r = await run({ file: Dsh, family: 'extraLarge', pad: true, now: T(0, 10, 30), events: ev, reminders: REM.A });
    const lw = slotsOf(r.w)[0];
    check('DASHBOARD E：縦長の列のランチャーは列の幅に収まる', W(lw) - lw.size.width <= 0 && dump(lw).includes('[SF '), W(lw) + ' / ' + lw.size.width);
    // 2/3＋1/3：左の 2/3 にランチャー（大）、右の 1/3 に習慣（縦長）
    FILES.set('/icloud/dashboard/layout.json', JSON.stringify({ sets: [{ name: 'メイン', layout: 'E', e: ['T', 'S', 'T'], split: '111' }] }));
    await run({ file: Dsh, app: true, pad: true, now: T(0, 10, 30), sheets: [3, 7] });          // 列の幅 111 → 21（枠 4・列の形 3 の下）
    await run({ file: Dsh, app: true, pad: true, now: T(0, 10, 30), sheets: [3, 0, 0, 5], texts: [''] });   // 左（2/3）（大）にランチャー
    await run({ file: Dsh, app: true, pad: true, now: T(0, 10, 30), sheets: [3, 1, 0, 2], texts: [''] });   // 右（1/3）（縦長）に習慣
    r = await run({ file: Dsh, family: 'extraLarge', pad: true, now: T(0, 10, 30), events: ev, reminders: REM.A });
    sl = slotsOf(r.w);
    check('DASHBOARD E：2/3 にランチャー（大）・1/3 に習慣（縦長）', sl.length === 2 && sl[0].size.width === 475 && sl[1].size.width === 237 && dump(sl[0]).includes('[SF ') && dump(sl[1]).includes('筋トレ') && over(r.w).every(x => x <= 0) && !r.errs.length,
      sl.map(x => x.size.width).join(',') + ' ' + JSON.stringify(JSON.parse(FILES.get('/icloud/dashboard/layout.json')).sets[0].split));
    // 枠ごとに日付の有無：右（1/3）の習慣の枠だけ日付なし
    await run({ file: Dsh, app: true, pad: true, now: T(0, 10, 30), sheets: [3, 1, 1] });
    r = await run({ file: Dsh, family: 'extraLarge', pad: true, now: T(0, 10, 30), events: ev, reminders: REM.A });
    sl = slotsOf(r.w);
    check('DASHBOARD 枠ごとに日付を出す・出さない（右の習慣だけ消す）', (dump(sl[0]).match(/\[DOT/g) || []).length > 0 && !dump(sl[1]).includes('"MON"') && JSON.parse(FILES.get('/icloud/dashboard/layout.json')).sets[0].slots.E[6].nd === true,
      JSON.stringify(JSON.parse(FILES.get('/icloud/dashboard/layout.json')).sets[0].slots.E));
    // セット：今のセットを複製して「勉強」→ 並べ方 A に。Parameter のセット名で表示を分ける
    await run({ file: Dsh, app: true, pad: true, now: T(0, 10, 30), sheets: [0, 0], texts: ['勉強'] });
    await run({ file: Dsh, app: true, pad: true, now: T(0, 10, 30), sheets: [2, 0] });
    const nOf = async param => slotsOf((await run({ file: Dsh, family: 'extraLarge', pad: true, now: T(0, 10, 30), events: ev, reminders: REM.A, param })).w).length;
    check('DASHBOARD セット：複製して名前を付け、Parameter のセット名で切り替え（無ければ最初）', (await nOf('勉強')) === 4 && (await nOf('')) === 2 && (await nOf('ないもの')) === 2
      && JSON.parse(FILES.get('/icloud/dashboard/layout.json')).sets.map(x => x.name).join() === 'メイン,勉強', FILES.get('/icloud/dashboard/layout.json').slice(0, 80));
    r = await run({ file: Dsh, app: true, pad: true, now: T(0, 10, 30), sheets: [0, 3], alerts: [0] });
    check('DASHBOARD セット：削除', JSON.parse(FILES.get('/icloud/dashboard/layout.json')).sets.map(x => x.name).join() === 'メイン');
    // 3 分割の 1/3 に習慣・時計（大）：28 日の点・24 時間の点が列の幅に収まる
    FILES.set('/icloud/dashboard/layout.json', JSON.stringify({ sets: [{ name: 'メイン', layout: 'E', e: ['T', 'T', 'T'], split: '111', slots: { E: [{ w: 'calendar' }, {}, {}, { w: 'habit' }, {}, {}, { w: 'clock' }, {}, {}] } }] }));
    seedHabit(HAB.A); install();
    FILES.set('/icloud/dashboard/layout.json', JSON.stringify({ sets: [{ name: 'メイン', layout: 'E', e: ['T', 'T', 'T'], split: '111', slots: { E: [{ w: 'calendar' }, {}, {}, { w: 'habit' }, {}, {}, { w: 'clock' }, {}, {}] } }] }));
    r = await run({ file: Dsh, family: 'extraLarge', pad: true, now: T(0, 10, 30), events: ev });
    {
      const imgs = n => n.kind === 'image' ? [n] : (n.children || []).flatMap(imgs);
      const widest = sl => Math.max(...imgs(sl).map(i => i.imageSize.width));
      const [, hb, ck] = slotsOf(r.w);
      check('DASHBOARD 1/3 の習慣（28 日）・時計（24 時間）の点が列に収まる', widest(hb) <= 205 && widest(ck) <= 205 && dump(hb).includes('筋トレ'), widest(hb) + ' / ' + widest(ck));
    }
    // 列の形を変えると、入れていたものを引き継ぐ（縦長の習慣 → 小の上に習慣）
    await run({ file: Dsh, app: true, pad: true, now: T(0, 10, 30), sheets: [3, 4] });
    check('DASHBOARD 列の形を変えると中身を引き継ぐ', JSON.parse(FILES.get('/icloud/dashboard/layout.json')).sets[0].slots.E[1].w === 'calendar', JSON.stringify(JSON.parse(FILES.get('/icloud/dashboard/layout.json')).sets[0].slots.E.slice(0, 3)));
    // 3 分割の 1/3（幅 237）のカウントダウン：残り時間の帯（単位 d・h）が横に収まる
    FILES.set('/icloud/countdown/show-large.json', JSON.stringify(['p:YEAR', 'p:MONTH', 'p:WEEK', 'p:TODAY', 'cd:冬休み']));
    FILES.set('/icloud/dashboard/layout.json', JSON.stringify({ sets: [{ name: 'メイン', layout: 'E', e: ['T', 'T', 'T'], split: '111', slots: { E: Array(9).fill({ w: 'countdown', p: '' }) } }] }));
    r = await run({ file: Dsh, family: 'extraLarge', pad: true, now: T(0, 10, 30) });
    {
      // V2：狭い列は PDF の dashboard のとおり縦に積む（COUNTDOWN · 名前／大きな数字／点／DAYS と 2 件目）→ 残りは行
      const cd = slotsOf(r.w)[0], imgs = n => n.kind === 'image' ? [n] : (n.children || []).flatMap(imgs);
      const rows = cd.children.filter(c => c.url);
      const widest = Math.max(...imgs(cd).map(i => i.imageSize.width));
      const t = dump(cd);
      check('DASHBOARD 1/3 のカウントダウン：縦に積んで列の幅に収まる（点・数字・行・単位 d・h）', t.includes('"COUNTDOWN · "') && t.includes('"今年"') && widest <= cd.size.width - 32 && rows.length === 3 && rows.every(x => W(x) <= cd.size.width - 32) && t.includes('"h"') && t.includes('"d"') && t.includes('"12/24"'),
        widest + ' ' + rows.map(x => Math.round(W(x))).join(',') + ' ' + t.slice(0, 300));
    }
    FILES.delete('/icloud/countdown/show-large.json');
    FILES.delete('/icloud/dashboard/layout.json');
    // ▶ →「並べ方を選ぶ」→ C、「枠の中身を選ぶ」→ 右（大）→ 時計（4）＋ Parameter
    await run({ file: Dsh, app: true, pad: true, now: T(0, 10, 30), sheets: [2, 2] });
    await run({ file: Dsh, app: true, pad: true, now: T(0, 10, 30), sheets: [3, 1, 0, 4], texts: ['デリー,東京'] });
    r = await run({ file: Dsh, family: 'extraLarge', pad: true, now: T(0, 10, 30), events: ev });
    t = dump(r.w);
    check('DASHBOARD ▶ で並べ方と枠の中身（スクリプト・Parameter）を選ぶ', slotsOf(r.w).length === 2 && t.includes('DELHI') && JSON.parse(FILES.get('/icloud/dashboard/layout.json')).sets[0].layout === 'C', t.slice(0, 200));
    r = await run({ file: Dsh, family: 'extraLarge', pad: true, now: T(0, 10, 30), events: ev, param: 'A,クリア' });
    t = dump(r.w);
    check('DASHBOARD Parameter の A〜D とクリアはすべての枠に渡る', slotsOf(r.w).length === 4 && !t.includes('#ff3b30') && !t.includes('regularMono'));
    r = await run({ file: Dsh, app: true, pad: true, now: T(0, 10, 30), sheets: [4, 3] });
    check('DASHBOARD ▶ →「中のウィジェットを編集」→ 並べているもの（C：カレンダー・時計）を先頭に・選んだスクリプトを開く', r.log.some(l => l.includes('」カレンダー（calendar）|時計（clock）|')) && r.log.includes('open scriptable:///run?scriptName=habit'), r.log.join(' | '));
    FILES.delete('/icloud/todo.js');
    r = await run({ file: Dsh, family: 'extraLarge', pad: true, now: T(0, 10, 30), param: 'A' });
    check('DASHBOARD スクリプトが無い枠は案内を出す（ほかの枠はそのまま）', dump(r.w).includes('「todo」というスクリプトが見つかりません') && dump(r.w).includes('冬休み'));
    FILES.set('/icloud/todo.js', '// 古い TODO\nScript.complete();');
    r = await run({ file: Dsh, family: 'extraLarge', pad: true, now: T(0, 10, 30), param: 'A' });
    check('DASHBOARD 古いコードの枠は貼り替えの案内', dump(r.w).includes('コードが古いので'));
    reset();
  }

  console.log(fail ? `\n${fail} 件失敗` : '\n全ケース OK');
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.log('THROW', e.stack); process.exitCode = 1; });
