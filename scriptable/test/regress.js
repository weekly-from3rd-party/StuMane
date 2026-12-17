// 回帰テスト：透明背景の検出と切り抜き、カレンダー絞り込み、時刻表記（前日/翌/24:00）、アプリ内プレビュー
const { run, dump, shot, FILES } = require('./harness'); const D = require('./data');
let fail = 0; const check = (n, ok, x = '') => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'NG  ') + n + (x ? '  ' + x : '')); };
(async () => {
  // 透明背景：位置合わせ → 検出 → 切り抜き → 反映
  const MED = { x: 99, y: 282, w: 1092, h: 510, rad: 66 }, SML = { x: 681, y: 918, w: 510, h: 510, rad: 66 };
  const icons = [{ x: 99, y: 1560, w: 180, h: 180, rad: 40, c: [153, 51, 204] }, { x: 560, y: 1560, w: 216, h: 216, rad: 48, c: [230, 40, 235] }];
  let r = await run({ family: 'medium', now: D.T(0, 11), events: D.A, param: '透明' });
  check('透明・未設定はピンク表示', r.w.backgroundColor && r.w.backgroundColor.hex === '#ff00ff');
  r = await run({ app: true, now: D.T(0, 11), sheets: [4, 1], photos: [shot(1290, 2796, [MED, SML], [234, 51, 245], 'pink', icons), shot(1290, 2796, [], [0, 0, 0], 'empty')] });
  const c = FILES.get('/docs/today-tomorrow/clear-medium.png'); 
  check('透明・中の位置をピクセル単位で検出', c && c.crop.x === 99 && c.crop.y === 282 && c.crop.w === 1092 && c.crop.h === 510, JSON.stringify(c && c.crop));
  r = await run({ family: 'medium', now: D.T(0, 11), events: D.A, param: '透明' });
  check('透明・設定後は背景画像で表示', !!r.w.backgroundImage && !r.w.backgroundColor && !r.errs.length);
  // アプリ内プレビュー・各サイズ
  r = await run({ app: true, now: D.T(0, 11), events: D.A, sheets: [1] });
  check('アプリ内プレビュー（中）', r.log.includes('presentMedium'));
  for (const fam of ['small', 'medium', 'large', 'extraLarge', 'accessoryRectangular', 'accessoryCircular', 'accessoryInline']) {
    r = await run({ family: fam, now: D.T(0, 11, 15), events: D.A, param: '大学,バイト,日本の祝日' });
    check('絞り込み・' + fam, !r.errs.length && !!r.w.refreshAfterDate, r.errs[0]);
  }
  // カレンダーのグループ（▶ メニューの最後「カレンダーのグループを編集」。iCloud の today-tomorrow/groups.json）
  {
    const titles = n => [...dump(n).matchAll(/"([^"]+)"  <(?:medium|semibold) /g)].map(m => m[1]).filter(t => !/^\d\d:\d\d$/.test(t));
    const ev2 = [D.ev('講義', D.T(0, 13), D.T(0, 14), '', false, '大学'), D.ev('シフト', D.T(0, 15), D.T(0, 18), '', false, 'バイト'), D.ev('映画', D.T(0, 19), D.T(0, 21), '', false, '個人')];
    // メニュー 5 番目（iPhone）→ ＋ 新しいグループ → 名前 → 大学・バイトに ✓ → 保存
    r = await run({ app: true, now: D.T(0, 11), events: ev2, sheets: [5, 0, 0, 2, 3], texts: ['学校'] });
    const g = JSON.parse(FILES.get('/icloud/today-tomorrow/groups.json'));
    check('グループ：カレンダーをタップで選んで名前を付けて保存', g.length === 1 && g[0].name === '学校' && g[0].calendars.join() === 'バイト,大学', JSON.stringify(g));
    r = await run({ family: 'large', now: D.T(0, 11), events: ev2, param: '学校' });
    check('グループ：Parameter のグループ名でそのカレンダーだけ', titles(r.w).join() === '講義,シフト', titles(r.w).join());
    r = await run({ family: 'large', now: D.T(0, 11), events: ev2, param: '個人' });
    check('グループ：グループに無い名前はカレンダー名として読む', titles(r.w).join() === '映画', titles(r.w).join());
    r = await run({ family: 'large', now: D.T(0, 11), events: ev2, param: '学校,個人,dark' });
    check('グループ：グループとカレンダー名を混ぜられる', titles(r.w).length === 3);
    r = await run({ app: true, now: D.T(0, 11), events: ev2, sheets: [2, 1] });
    check('グループ：▶ のプレビューでグループを選べる', r.log.some(l => l.startsWith('sheet「どのグループで見ますか」')) && r.log.includes('presentLarge'), r.log.join(' | '));
    r = await run({ app: true, now: D.T(0, 11), events: ev2, sheets: [5, 0, 1], texts: ['学校2'] });
    check('グループ：名前を変える', JSON.parse(FILES.get('/icloud/today-tomorrow/groups.json'))[0].name === '学校2');
    r = await run({ app: true, now: D.T(0, 11), events: ev2, sheets: [5, 1], texts: ['学校2'] });
    check('グループ：同じ名前は作らない', r.log.some(l => l.includes('同じ名前があります')));
    r = await run({ app: true, now: D.T(0, 11), events: ev2, sheets: [5, 0, 2], alerts: [0] });
    check('グループ：削除', JSON.parse(FILES.get('/icloud/today-tomorrow/groups.json')).length === 0);
  }
  // Parameter「クリア」：薄字・罫線を濃く、強調は縦の棒、グループ名と混ぜても絞り込みに使わない
  r = await run({ family: 'medium', now: D.T(0, 11), events: D.A, param: 'クリア' });
  {
    const t = dump(r.w);
    const lg = dump((await run({ family: 'large', now: D.T(0, 8), events: D.MANY, param: 'クリア' })).w);
    check('クリア：強調は縦の棒（3pt・赤ではなく文字色）・薄字 85%・文字は 1 段太く', /H 3x14\.3 bg#111111/.test(t) && !t.includes('#d71921') && lg.includes('@0.85') && !t.includes('regularMono') && !r.errs.length, t.slice(0, 300));
    const imgs = n => n.kind === 'image' ? [n] : (n.children || []).flatMap(imgs);
    const cols = new Set(imgs(r.w).flatMap(i => i.src.ops || []).map(o => o.c.hex));
    check('クリア：ドット数字は白で描く（暗い色の画像はクリア表示で消えるため）', cols.size && [...cols].every(h => h === '#ffffff'), [...cols].join(','));
    check('クリア：カレンダー名として扱わない（予定が出る）', /"[^"]+"  <(semibold|bold) 13/.test(t));
  }
  {
    const a = dump((await run({ family: 'large', now: D.T(0, 11), events: D.MANY })).w), b = dump((await run({ family: 'large', now: D.T(0, 11), events: D.MANY, param: '日付なし,大学' })).w);
    const rows = x => (x.match(/"[^"]+"  <(semibold|medium) 14\.5/g) || []).length;
    check('日付なし：大の日付の見出しが消え、空いた分だけ予定が増える（カレンダー名としては読まない）', !b.includes(' EVENTS"') && a.includes(' EVENTS"') && rows(b) > rows(a), rows(a) + '→' + rows(b));
  }
  // 時刻ラベル：前日〜／翌日まで／24:00／終日
  r = await run({ family: 'large', now: D.T(0, 0, 30), events: [D.ev('夜間観察', D.T(-1, 22), D.T(0, 1), '野外'), D.ev('徹夜', D.T(0, 20), D.T(1, 0), ''),
                  D.ev('夜行バス', D.T(0, 23), D.T(1, 2), '札幌駅')] });
  const txt = dump(r.w);
  check('前日から続く予定は「前日」', txt.includes('"前日"'));
  check('24時ちょうどは「〜24:00」', txt.includes('"〜24:00"'));
  check('翌日にまたぐ終了は「〜翌02:00」（2 行目は「〜終了・場所」）', txt.includes('"〜翌02:00・札幌駅"'));
  // 終わった予定：特大・大の今日は、最後に終わった 1 件を灰色で残す（大は今日が全部入るときだけ）。中は出さない
  r = await run({ family: 'extraLarge', now: D.T(0, 14, 30), events: D.A });
  const xl = dump(r.w);
  check('特大：最後に終わった 1 件だけ残す（時刻を灰色に）', xl.includes('"徳永研 ミーティング"') && /"13:00"  <semiboldMono 12\.5 #666666(~#[0-9a-f]{6})?>/.test(xl) && !xl.includes('"生物学概論"') && !xl.includes('"環境共生学演習"') && !xl.includes('"夜間観察"'));
  check('特大：残した予定は赤くしない（次の予定の時刻だけ赤）', /"17:00"  <semiboldMono 12\.5 #d71921>/.test(xl) && /"13:00"  <semiboldMono 12\.5 #666666(~#[0-9a-f]{6})?>/.test(xl) && (xl.match(/#d71921/g) || []).length === 1);
  r = await run({ family: 'medium', now: D.T(0, 14, 30), events: D.A });
  check('medium：終わった予定は出さない', !dump(r.w).includes('"徳永研 ミーティング"'));
  r = await run({ family: 'large', now: D.T(0, 14, 30), events: D.A });
  check('large：終わった予定は最後の 1 件だけ（時刻を灰色に）', dump(r.w).includes('"徳永研 ミーティング"') && /"13:00"  <semiboldMono 12\.5 #666666(~#[0-9a-f]{6})?>/.test(dump(r.w)) && !dump(r.w).includes('"生物学概論"'));
  r = await run({ family: 'large', now: D.T(0, 9, 55), events: D.MANY });
  check('large：今日が入りきらないときは終わった予定を出さない', !dump(r.w).includes('"今日の予定9"') && dump(r.w).includes('"今日の予定10"') && dump(r.w).includes('件"'));
  r = await run({ family: 'extraLarge', now: D.T(0, 0, 30), events: D.A });
  check('特大：終わった予定が無ければ今日の列に灰色の時刻はない', !/<semiboldMono 12\.5 #666666(~#[0-9a-f]{6})?>/.test(dump(r.w.children[0].children[0])));
  console.log(fail ? `\n${fail} 件失敗` : '\n全ケース OK');
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.log('THROW', e.stack); process.exitCode = 1; });
