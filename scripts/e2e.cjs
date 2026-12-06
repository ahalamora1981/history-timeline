
const pw = require('C:/Users/Jun/AppData/Roaming/npm/node_modules/playwright');
(async () => {
  const browser = await pw.chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('dialog', (d) => d.accept());
  const log = [];
  const url = 'http://localhost:5173/history-timeline/';

  await page.goto(url);
  await page.waitForTimeout(800);
  log.push('登录页标题: ' + (await page.locator('.login-card h1').innerText()));

  // admin 登录
  await page.fill('#u', 'admin');
  await page.fill('#p', 'admin123');
  await page.click('.login-card .btn-primary');
  await page.waitForSelector('table', { timeout: 8000 });
  log.push('管理员进入: ' + (await page.locator('.admin-head h2').innerText()));
  await page.screenshot({ path: 'shots/01-admin.png', fullPage: true });

  // 新建用户
  await page.click('.toolbar .btn-primary');
  await page.waitForSelector('.modal');
  await page.fill('.modal .field:nth-of-type(1) input', 'zhangsan');
  await page.fill('.modal .field:nth-of-type(2) input', '123456');
  await page.click('.modal .btn-primary');
  await page.waitForTimeout(900);
  const rows = await page.locator('tbody tr').count();
  log.push('用户行数: ' + rows);
  await page.screenshot({ path: 'shots/02-admin-user.png', fullPage: true });

  // 退出 → 用户登录
  await page.click('.topnav .who button');
  await page.waitForSelector('.login-card');
  await page.fill('#u', 'zhangsan');
  await page.fill('#p', '123456');
  await page.click('.login-card .btn-primary');
  await page.waitForSelector('.hero h1', { timeout: 8000 });
  log.push('用户首页: ' + (await page.locator('.hero h1').innerText()).replace(/\s+/g, ''));
  await page.screenshot({ path: 'shots/03-start.png', fullPage: true });

  // 生成试卷
  await page.click('.actions .btn-primary');
  await page.waitForSelector('.exam-top', { timeout: 8000 });
  await page.waitForTimeout(600);
  log.push('题数: ' + (await page.locator('.nav i').count()));
  log.push('第1题: ' + (await page.locator('.qhead').innerText()));

  // 答选择题：每题点第一个选项，前 15 题
  for (let i = 1; i <= 15; i++) {
    await page.locator('.nav i').nth(i - 1).click();
    await page.waitForTimeout(120);
    const opts = page.locator('.opts .opt');
    if (await opts.count()) await opts.first().click();
  }
  await page.locator('.nav i').nth(14).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'shots/04-exam-choice.png', fullPage: true });

  // 连连看：第 16 题，连 4 对
  await page.locator('.nav i').nth(15).click();
  await page.waitForTimeout(400);
  log.push('16题: ' + (await page.locator('.qhead').innerText()));
  const lefts = page.locator('.mleft .mitem');
  const rights = page.locator('.mright .mitem');
  for (let i = 0; i < 4; i++) {
    await lefts.nth(i).click();
    await page.waitForTimeout(120);
    await rights.nth(i).click();
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'shots/05-exam-match.png', fullPage: true });

  // 排序：第 21 题，拖动第 1 行到第 3 行
  await page.locator('.nav i').nth(20).click();
  await page.waitForTimeout(400);
  log.push('21题: ' + (await page.locator('.qhead').innerText()));
  const rowsBox = await page.locator('.order .oitem').nth(0).boundingBox();
  await page.mouse.move(rowsBox.x + 300, rowsBox.y + rowsBox.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(rowsBox.x + 300, rowsBox.y + rowsBox.height / 2 + i * 12);
    await page.waitForTimeout(16);
  }
  await page.screenshot({ path: 'shots/06-exam-order-drag.png', fullPage: true });
  await page.mouse.up();
  const orderText = await page.locator('.order .oitem .txt').allTextContents();
  log.push('拖动后: ' + orderText.join(' | '));
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'shots/07-exam-order.png', fullPage: true });

  // 交卷
  await page.click('.exam-top .btn-sm');
  await page.waitForSelector('.result-head', { timeout: 8000 });
  await page.waitForTimeout(1500);
  log.push('得分: ' + (await page.locator('.score-big').innerText()).replace(/\s+/g, ''));
  log.push('保存状态: ' + (await page.locator('.score-meta').innerText()));
  await page.screenshot({ path: 'shots/08-result.png', fullPage: true });

  // 学习页
  await page.click('.topnav .tabs button:nth-child(1)');
  await page.waitForSelector('.study', { timeout: 8000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'shots/09-study.png', fullPage: true });

  // 自测
  await page.click('.study-foot .btn-ghost:nth-child(1)');
  await page.waitForTimeout(600);
  if (await page.locator('.selftest').count()) {
    log.push('自测可用: ' + (await page.locator('.st-prog').innerText()));
    await page.locator('.selftest .opt').first().click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'shots/10-selftest.png' });
    await page.locator('.selftest .modal-foot .btn-primary').click();
    await page.waitForTimeout(200);
  }

  // 我的
  await page.click('.topnav .tabs button:nth-child(3)');
  await page.waitForSelector('.mine', { timeout: 8000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'shots/11-mine.png', fullPage: true });

  console.log(log.join('\n'));
  await browser.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
