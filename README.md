# 时间线测验 · 高中历史合格考

历史时间类知识点的**学习 + 测验**应用。前端 React，后端 Node/Express，数据按用户分别存为 JSON 文件。

- 题库 `data/knowledge.json`：307 条（★ 83 / ✓ 66 / 无标记 158）—— 中国古代史大事 28 条、中国古代朝代表 24 条、中国近现代 122 条、世界史 133 条
- 学习章节 `data/chapters.json`：18 章（中国近现代 10 章、中国古代 2 章、世界史 6 章）；学习页目录按「中国古代 / 中国近现代 / 世界史」3 个 tab 分组
- 每次组卷：25 题 × 4 分 = 100 分（15 单选 + 5 连线 + 5 排序）
- 部署路径：`/history-timeline/`

## 快速开始

```bash
pnpm install
pnpm dev            # API :8787 + Vite :5173
```

打开 <http://localhost:5173/history-timeline/>

默认管理员：`admin` / `admin123`（首次启动自动创建，生产环境务必用 `ADMIN_PASSWORD` 覆盖）

```bash
pnpm seed           # 可选：创建演示用户 zhangsan / lisi（密码 123456）
pnpm typecheck      # 前后端类型检查
pnpm build          # 产出 dist/
node scripts/check.ts  # 组卷不变量自检（40 个种子 × 12 种范围/难度组合）
```

## 角色

| 角色 | 能看到 |
| --- | --- |
| 未登录 | 只有登录页 |
| user | 学习 / 测验 / 我的 |
| admin | 只有用户管理（增删改查、重置密码、停用） |

## 数据

`server/data/`（生产环境请用 `DATA_DIR` 指到 `/var/lib/...`）：

```
users.json          账号表（scrypt 哈希，无明文密码）
users/{id}.json     每个用户的成绩 / 错题 / 学习进度 / 未完成试卷
sessions.json       会话
```

写入用「临时文件 → fsync → rename」保证原子性，每个文件一把进程内锁。
**只能单实例运行**（文件锁是进程内的）。

## 部署到服务器

```bash
git clone git@github.com:ahalamora1981/history-timeline.git   # 私有仓库，需 deploy key 或 PAT
cd history-timeline
pnpm install --prod=false && pnpm build
```

完整步骤（Node/pnpm、deploy key、数据目录、systemd、nginx、验证、发版、备份）见 `deploy/README.md`。

## 文档

- `SPEC.md` — 完整设计规格
- `deploy/README.md` — 服务器部署与备份
