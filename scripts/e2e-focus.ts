import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Jun/AppData/Roaming/npm/node_modules/playwright');

const API = 'http://127.0.0.1:8787/api';
const U = 'fr' + String(Date.now()).slice(-4);
const P = 'fr123456';

async function adminToken() {
  const res = await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'admin123' }) });
  return (res.headers.get('set-cookie') ?? '').match(/ht_session=([^;]+)/)?.[1] ?? '';
}

async function main() {
  const token = await adminToken();
  const created: any = await fetch(API + '/admin/users', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: 'ht_session=' + token }, body: JSON.stringify({ username: U, password: P, role: 'user' }) }).then((r) => r.json());
  const uid = created.data.id;
  console.log('测试账号', U);

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const login = async (u: string, p: string) => { await page.fill('#u', u); await page.fill('#p', p); await page.click('.login-card .btn-primary'); };
  await page.goto('http://localhost:5173/history-timeline/');
  await page.waitForTimeout(500);
  await login(U, P);
  await page.waitForSelector('.hero h1');
  await page.locator('.actions .btn-primary').first().click();
  await page.waitForSelector('.exam-top');

  // 全部答错，制造错题
  const n = await page.locator('.nav i').count();
  for (let i = 0; i < n; i += 1) {
    await page.locator('.nav i').nth(i).click();
    await page.waitForTimeout(50);
    const kind = await page.locator('.qhead').innerText();
    if (kind.includes('选择题')) await page.locator('.opts .opt').first().click();
    else if (kind.includes('连连看')) {
      const L = page.locator('[data-side="left"]'); const R = page.locator('[data-side="right"]');
      for (let k = 0; k < 4; k += 1) { await L.nth(k).click(); await R.nth(k).click(); }
    } else { await page.locator('.oitem').first().locator('[aria-label="下移"]').click(); await page.locator('.btn-confirm').click(); }
  }
  await page.locator('.exam-top button').click();
  await page.waitForSelector('.modal-sm');
  await page.getByRole('button', { name: '确认交卷' }).click();
  await page.waitForSelector('.result-head');

  // 我的 → 错题本（新版）→ 只练错题
  await page.locator('.topnav .tabs button').nth(2).click();
  await page.waitForSelector('.mine');
  await page.waitForTimeout(400);
  const rows = await page.locator('.mrow').count();
  console.log('错题本首屏显示', rows, '行；有展开按钮:', await page.getByRole('button', { name: /展开全部/ }).count());
  console.log('首行:', (await page.locator('.mrow').first().innerText()).replace(/\n/g, ' | '));
  await page.screenshot({ path: 'shots/29-mistakes-with-time.png', fullPage: false });

  const beforeRemove = await page.locator('.mrow').count();
  await page.locator('.mrow').first().locator('.rm').click();
  await page.waitForTimeout(700);
  console.log('点移除后首行数', beforeRemove, '->', await page.locator('.mrow').count(), '| 总数文案:', await page.locator('.sec-head span').nth(1).innerText());

  await page.getByRole('button', { name: /只练错题/ }).click();
  await page.waitForSelector('.exam-top');
  await page.waitForTimeout(300);
  const q1Before = (await page.locator('.qstem, .choice-stem, .stem').first().innerText()).replace(/\s+/g, ' ').slice(0, 40);
  const navText = await page.locator('.exam-top .qtxt').innerText();
  await page.locator('.linkbtn').click();
  await page.waitForSelector('.hero h1');
  await page.waitForTimeout(600);
  await page.locator('.actions .btn-ghost', { hasText: '继续上次答题' }).click();
  await page.waitForSelector('.exam-top');
  await page.waitForTimeout(400);
  const q1After = (await page.locator('.qstem, .choice-stem, .stem').first().innerText()).replace(/\s+/g, ' ').slice(0, 40);
  console.log('只练错题卷续做前:', q1Before);
  console.log('只练错题卷续做后:', q1After);
  console.log('同一张卷?', q1Before === q1After ? '是' : '否');

  await browser.close();
  await fetch(API + '/admin/users/' + uid, { method: 'DELETE', headers: { Cookie: 'ht_session=' + token } });
  console.log('已清理测试账号');
}
main().catch((e) => { console.error('FAIL', e.message); process.exit(1); });