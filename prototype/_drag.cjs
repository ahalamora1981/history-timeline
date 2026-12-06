
const pw = require('C:/Users/Jun/AppData/Roaming/npm/node_modules/playwright');
const path = require('path');
(async () => {
  const browser = await pw.chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const url = 'file:///' + path.resolve('prototype/index.html').replace(/\\/g, '/');
  await page.goto(url);
  await page.click('.proto button[data-go="exam-order"]');
  await page.waitForTimeout(400);
  const rows = page.locator('.order .oitem');
  const r0 = await rows.nth(0).boundingBox();
  // 拖第 1 行到第 3 行位置
  await page.mouse.move(r0.x + 300, r0.y + r0.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(r0.x + 300, r0.y + r0.height / 2 + i * 14);
    await page.waitForTimeout(16);
  }
  await page.screenshot({ path: 'prototype/shot-4b-dragging.png' });
  const midOrder = await page.locator('.order .oitem .txt').allTextContents();
  await page.mouse.up();
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'prototype/shot-4c-dragged.png' });
  const finalOrder = await page.locator('.order .oitem .txt').allTextContents();
  const idx = await page.locator('.order .oitem .idx').allTextContents();
  console.log('拖动中:', JSON.stringify(midOrder));
  console.log('拖动后:', JSON.stringify(finalOrder), '序号:', JSON.stringify(idx));
  await browser.close();
})();
