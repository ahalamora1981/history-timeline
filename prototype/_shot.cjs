
const pw = require('C:/Users/Jun/AppData/Roaming/npm/node_modules/playwright');
const path = require('path');
(async () => {
  const browser = await pw.chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const url = 'file:///' + path.resolve('prototype/index.html').replace(/\\/g, '/');
  await page.goto(url);
  await page.waitForTimeout(400);
  const shots = [
    ['login','prototype/shot-8-login.png'],
    ['admin','prototype/shot-9-admin.png'],
    ['study','prototype/shot-6-study.png'],
    ['mine','prototype/shot-7-mine.png'],
  ];
  for (const [id,out] of shots) {
    await page.click('.proto button[data-go="' + id + '"]');
    await page.waitForTimeout(450);
    await page.screenshot({ path: out, fullPage: true });
  }
  await browser.close();
  console.log('done');
})();
