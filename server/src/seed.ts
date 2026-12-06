/**
 * 开发用：创建几个演示用户，方便本地验收
 * 用法：pnpm seed
 */
import { ensureAdmin, createUser, listUserRecords } from './store/users.js';
import { ensureDataFile } from './store/userData.js';
import { ensureDataDirs } from './jsonFile.js';

const DEMO = [
  { username: 'zhangsan', password: '123456', role: 'user' as const },
  { username: 'lisi', password: '123456', role: 'user' as const },
];

async function main(): Promise<void> {
  await ensureDataDirs();
  await ensureAdmin();
  const existing = new Set((await listUserRecords()).map((u) => u.username));
  for (const demo of DEMO) {
    if (existing.has(demo.username)) {
      console.log('已存在，跳过：', demo.username);
      continue;
    }
    const user = await createUser(demo);
    await ensureDataFile(user.id);
    console.log('已创建：', demo.username, '/', demo.password);
  }
  console.log('完成。管理员：admin / admin123');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
