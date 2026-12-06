const pw = require('C:/Users/Jun/AppData/Roaming/npm/node_modules/playwright');
const U = 'e2e' + String(Date.now()).slice(-4);
const P = 'e2e123456';
const log = [];
(async () => {
  const browser = await pw.chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const login = async (u, p) => {
    await page.fill('#u', u);
    await page.fill('#p', p);
    await page.click('.login-card .btn-primary');
  };
  const progress = async () => (await page.locator('.exam-foot .eyebrow').innerText()).split('\n')[0].trim();
  await page.goto('http://localhost:5173/history-timeline/');
  await page.waitForTimeout(600);

  await login('admin', 'admin123');
  await page.waitForSelector('.admin table');
  await page.click('.toolbar .btn-primary');
  await page.waitForSelector('.modal .field');
  await page.fill('.modal .field:nth-of-type(1) input', U);
  await page.fill('.modal .field:nth-of-type(2) input', P);
  await page.click('.modal .btn-primary');
  await page.waitForTimeout(900);
  log.push('临时账号: ' + U);
  await page.locator('.topnav .who button').click();
  await page.waitForSelector('.login-card');

  await login(U, P);
  await page.waitForSelector('.hero h1');
  await page.click('.actions .btn-primary');
  await page.waitForSelector('.exam-top');
  const topBtn = page.locator('.exam-top button');
  log.push('[未答完] 交卷 disabled=' + (await topBtn.isDisabled()) + ' 文案="' + (await topBtn.innerText()).trim() + '"');

  // 先处理一道排序题，验证「未确认不算已答」
  const total = await page.locator('.nav i').count();
  const kindOf = async (i) => {
    await page.locator('.nav i').nth(i).click();
    await page.waitForTimeout(60);
    return page.locator('.qhead').innerText();
  };
  let orderAt = -1;
  for (let i = 0; i < total; i += 1) {
    if ((await kindOf(i)).includes('时序排序')) { orderAt = i; break; }
  }
  await page.locator('.oitem').first().locator('[aria-label="下移"]').click();
  await page.waitForTimeout(300);
  log.push('[排序题] 只调整顺序后 → 已答=' + (await progress()) + ' 确认按钮=' + (await page.locator('.btn-confirm').count()) + ' 交卷disabled=' + (await topBtn.isDisabled()));
  await page.screenshot({ path: 'shots/23-order-need-confirm.png' });
  await page.locator('.btn-confirm').click();
  await page.waitForTimeout(300);
  log.push('[排序题] 点确认后 → 已答=' + (await progress()) + ' 已确认标记=' + (await page.locator('.oconfirmed').count()) + ' 交卷disabled=' + (await topBtn.isDisabled()));
  await page.locator('.oitem').nth(1).locator('[aria-label="上移"]').click();
  await page.waitForTimeout(300);
  log.push('[排序题] 再次调整后 → 已答=' + (await progress()) + ' 确认按钮回退=' + (await page.locator('.btn-confirm').count()));
  await page.locator('.btn-confirm').click();
  await page.waitForTimeout(200);

  // 作答其余题目
  for (let i = 0; i < total; i += 1) {
    const kind = await kindOf(i);
    if (kind.includes('选择题')) {
      await page.locator('.opts .opt').first().click();
    } else if (kind.includes('连连看')) {
      const Lf = page.locator('[data-side="left"]');
      const Rt = page.locator('[data-side="right"]');
      for (let k = 0; k < 4; k += 1) { await Lf.nth(k).click(); await Rt.nth(k).click(); }
    } else {
      if (await page.locator('.btn-confirm').count()) {
        await page.locator('.oitem').first().locator('[aria-label="下移"]').click();
        await page.locator('.btn-confirm').click();
      }
    }
  }
  await page.waitForTimeout(400);
  log.push('[答完] ' + (await progress()) + ' 交卷 disabled=' + (await topBtn.isDisabled()));
  await page.screenshot({ path: 'shots/15-all-answered.png' });

  await topBtn.click();
  await page.waitForSelector('.modal-sm', { timeout: 4000 });
  await page.waitForTimeout(400);
  log.push('[交卷弹窗] ' + (await page.locator('.modal-sm h3').innerText()));
  await page.screenshot({ path: 'shots/16-confirm-submit.png' });
  await page.getByRole('button', { name: '确认交卷' }).click();
  await page.waitForSelector('.result-head', { timeout: 8000 });
  log.push('[交卷后] ' + (await page.locator('.score-big').innerText()).replace('\n', ' ') + ' 分');

  // 断点续做：确认状态是否保留
  await page.locator('.topnav .tabs button').nth(2).click();
  await page.waitForSelector('.mine');
  await page.getByRole('button', { name: '清空我的数据' }).click();
  await page.waitForSelector('.modal-sm');
  await page.waitForTimeout(400);
  log.push('[清空弹窗] ' + (await page.locator('.modal-sm h3').innerText()));
  await page.getByRole('button', { name: '取消' }).click();

  await page.locator('.topnav .who button').click();
  await page.waitForSelector('.login-card');
  await login('admin', 'admin123');
  await page.waitForSelector('.admin table');
  await page.locator('tr', { hasText: U }).locator('button.danger').click();
  await page.waitForSelector('.modal-sm');
  await page.waitForTimeout(400);
  log.push('[删除弹窗] ' + (await page.locator('.modal-sm h3').innerText()));
  await page.getByRole('button', { name: '确认删除' }).click();
  await page.waitForTimeout(900);
  log.push('[删除后] 行数=' + (await page.locator('tr', { hasText: U }).count()) + ' toast=' + ((await page.locator('.toast').innerText()).trim()));

  console.log(log.join(String.fromCharCode(10)));
  await browser.close();
})().catch((e) => { console.error(log.join(String.fromCharCode(10))); console.error('FAIL', e.message); process.exit(1); });