// JavaScript で描画されるページをヘッドレスで開き、本文テキストを保存する（JLCPCB の部品・ヘルプページ用）。
// 使い方: node tools/page_text.js <URL> <出力.txt> [待ち時間ms]
const fs = require('fs');
const { chromium } = require('playwright');

(async () => {
  const [url, out, wait = '6000'] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 }, locale: 'en-US' });
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(+wait);
    const text = await page.innerText('body');
    fs.writeFileSync(out, text);
    console.log(`${url} -> ${out} (${text.length} chars)`);
  } catch (e) {
    console.log(`${url} FAILED: ${e.message.split('\n')[0]}`);
  }
  await browser.close();
})();
