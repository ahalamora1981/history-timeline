
const pw = require('C:/Users/Jun/AppData/Roaming/npm/node_modules/playwright');
(async () => {
  const browser = await pw.chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('dialog', (d) => d.accept());
  const log = [];
  await page.goto('http://localhost:5173/history-timeline/');
  await page.waitForTimeout(600);

  await page.fill('#u', 'zhangsan');
  await page.fill('#p', '123456');
  await page.click('.login-card .btn-primary');
  await page.waitForSelector('.hero h1');

  // 生成试卷，答 2 题，保存并退出
  await page.click('.actions .btn-primary');
  await page.waitForSelector('.exam-top');
  await page.locator('.opts .opt').first().click();
  await page.click('.exam-foot .btn-primary'); // 下一题
  await page.waitForTimeout(200);
  await page.locator('.opts .opt').nth(1).click();
  await page.click('.linkbtn');
  await page.waitForSelector('.hero h1', { timeout: 8000 });
  await page.waitForTimeout(500);

  const resumeVisible = await page.locator('.actions .btn-ghost', { hasText: '继续上次答题' }).count();
  log.push('继续按钮: ' + (resumeVisible ? '出现 ✅' : '缺失 ❌'));
  await page.screenshot({ path: 'shots/12-start-resume.png', fullPage: true });

  // 继续答题 → 应该回到第 2 题且保留答案
  await page.locator('.actions .btn-ghost', { hasText: '继续上次答题' }).click();
  await page.waitForSelector('.exam-top');
  await page.waitForTimeout(400);
  const qtext = await page.locator('.exam-top .qtxt').innerText();
  const answered = await page.locator('.exam-foot .eyebrow').innerText();
  log.push('恢复位置: ' + qtext.replace(/\s+/g, ' '));
  log.push('恢复进度: ' + answered.split('\n')[0]);
  const selectedCount = await page.locator('.opt.sel').count();
  log.push('第2题答案已恢复: ' + (selectedCount === 1 ? '是 ✅' : '否 ❌'));

  await page.click('.linkbtn');
  await page.waitForSelector('.hero h1');

  // 学习页自测
  await page.click('.topnav .tabs button:nth-child(1)');
  await page.waitForSelector('.study');
  await page.getByRole('button', { name: /本节自测/ }).click();
  await page.waitForSelector('.selftest', { timeout: 5000 });
  log.push('自测进度: ' + (await page.locator('.st-prog').innerText()));
  await page.locator('.selftest .opt').first().click();
  await page.waitForTimeout(300);
  log.push('作答反馈: ' + (await page.locator('.st-feedback').innerText()).slice(0, 20));
  await page.screenshot({ path: 'shots/13-selftest.png' });
  await page.locator('.selftest .modal-foot .btn-primary').click();
  await page.waitForTimeout(300);
  await page.locator('.selftest .modal-foot .btn-ghost').click();
  await page.waitForTimeout(300);

  // 标记已读
  await page.getByRole('button', { name: /标记已读|下一节/ }).click();
  await page.waitForTimeout(600);
  log.push('已读计数: ' + (await page.locator('.chap-head span').nth(1).innerText()));

  // 我的 → 只练错题
  await page.click('.topnav .tabs button:nth-child(3)');
  await page.waitForSelector('.mine');
  await page.getByRole('button', { name: /只练错题/ }).first().click();
  await page.waitForSelector('.exam-top', { timeout: 8000 });
  log.push('错题卷题数: ' + (await page.locator('.nav i').count()));

  // 错题加权是否命中错题（抽查前几题的事件）
  const firstQ = await page.locator('.qstem').innerText();
  log.push('错题卷首题: ' + firstQ.replace(/\s+/g, ' ').slice(0, 40));

  console.log(log.join('\n'));
  await browser.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
