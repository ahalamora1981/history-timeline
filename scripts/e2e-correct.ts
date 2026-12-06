import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { chromium } = require('C:/Users/Jun/AppData/Roaming/npm/node_modules/playwright');
import { generatePaper } from '../src/lib/quiz/paper';
import { byId } from '../src/data/knowledge';

const API = 'http://127.0.0.1:8787/api';
const U = 'at' + String(Date.now()).slice(-4);
const P = 'at123456';

async function loginAdmin(): Promise<string> {
  const res = await fetch(API + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const raw = res.headers.get('set-cookie') ?? '';
  const m = raw.match(/ht_session=([^;]+)/);
  return m ? m[1] : '';
}

async function main() {
  const token = await loginAdmin();
  const created = await fetch(API + '/admin/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: 'ht_session=' + token },
    body: JSON.stringify({ username: U, password: P, role: 'user' }),
  }).then((r) => r.json() as any);
  const uid = created.data.id as string;
  console.log('测试账号', U, uid);

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  let snap: any = null;
  page.on('request', (r) => {
    if (r.method() === 'PUT' && r.url().includes('/me/paper')) {
      try { const b = JSON.parse(r.postData() || '{}'); if (b.paper) snap = b.paper; } catch {}
    }
  });
  await page.goto('http://localhost:5173/history-timeline/');
  await page.waitForTimeout(600);
  await page.fill('#u', U);
  await page.fill('#p', P);
  await page.click('.login-card .btn-primary');
  await page.waitForSelector('.hero h1');
  await page.locator('.actions .btn-primary').first().click();
  await page.waitForSelector('.exam-top');
  await page.click('.linkbtn'); // 保存并退出，拿到 seed
  await page.waitForSelector('.hero h1');
  await page.waitForTimeout(700);
  if (!snap) throw new Error('没抓到试卷快照');
  const paper = generatePaper(snap.seed, snap.settings);
  console.log('重放试卷 seed=' + snap.seed + ' 题型分布: ' + paper.questions.map((q) => q.kind[0]).join(''));

  await page.locator('.actions .btn-ghost', { hasText: '继续上次答题' }).click();
  await page.waitForSelector('.exam-top');

  for (let i = 0; i < paper.questions.length; i += 1) {
    const q = paper.questions[i];
    await page.locator('.nav i').nth(i).click();
    await page.waitForTimeout(70);
    if (q.kind === 'choice') {
      await page.locator('.opts .opt').nth(q.answer).click();
    } else if (q.kind === 'match') {
      for (const pair of q.pairs) {
        await page.locator('[data-side="left"][data-id="' + pair.itemId + '"]').click();
        await page.locator('[data-side="right"][data-id="' + pair.itemId + '"]').click();
      }
    } else {
      const want = q.correct.map((id: string) => byId.get(id)!.title);
      for (let k = 0; k < want.length; k += 1) {
        let titles = await page.locator('.oitem .txt').allInnerTexts();
        let j = titles.indexOf(want[k], k);
        if (j < 0) throw new Error('排序题找不到目标项: ' + want[k]);
        while (j > k) {
          await page.locator('.oitem').nth(j).locator('[aria-label="上移"]').click();
          await page.waitForTimeout(50);
          j -= 1;
        }
      }
      await page.locator('.btn-confirm').click();
    }
  }
  await page.waitForTimeout(400);
  console.log('已答:', (await page.locator('.exam-foot .eyebrow').innerText()).split(String.fromCharCode(10))[0]);
  await page.locator('.exam-top button').click();
  await page.waitForSelector('.modal-sm');
  await page.getByRole('button', { name: '确认交卷' }).click();
  await page.waitForSelector('.result-head');
  console.log('得分:', (await page.locator('.score-big').innerText()).replace(String.fromCharCode(10), ' '));
  await page.locator('.topnav .tabs button').nth(2).click();
  await page.waitForSelector('.mine');
  await page.waitForTimeout(400);
  const sumLabels = await page.locator('.sum b').allInnerTexts();
  console.log('我的统计:', sumLabels.join(' / '), '（做题/平均/最高/错题）');
  console.log('错题本标题:', (await page.locator('.sec-head span').allInnerTexts()).join(' | '));
  await page.screenshot({ path: 'shots/28-perfect-score.png', fullPage: true });
  await browser.close();

  await fetch(API + '/admin/users/' + uid, { method: 'DELETE', headers: { Cookie: 'ht_session=' + token } });
  console.log('已删除测试账号');
}

main().catch((e) => { console.error('FAIL', e.message); process.exit(1); });