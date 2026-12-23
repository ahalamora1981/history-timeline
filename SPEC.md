# SPEC · 历史合格考时间线测验 App

> 版本 **v2.1**（v2.0 规格 + 实现说明） · 状态：已确认（题型 / 布局 / 阅卷方式 / 学习模块 / 用户体系 / 部署路径）
> 前置产物：`data/knowledge.json`（307 条，★83 / ✓66 / 无158）、`data/chapters.json`（18 章）
> 部署目标：`https://www.xxxx.com.cn/history-timeline/`

---

## 0. v2.0 变更摘要

| 变更 | 说明 |
| --- | --- |
| **引入服务端** | 从纯前端改为 `React(静态) + Node/Express(API)` 一体部署 |
| **用户体系** | 新增登录、会话、角色（admin / user） |
| **数据迁移** | 成绩 / 错题 / 学习进度 / 设置 **全部改存服务端**，每用户一个 JSON 文件 |
| **localStorage 下线** | 前端不再持久化任何业务数据 |
| **子路径部署** | 全部资源与 API 走 `/history-timeline/` 前缀 |

---

## 1. 项目概述

一个**学习 + 测验**的历史时间类知识点应用，带账号体系。

三类角色看到的界面不同：

| 角色 | 可见模块 | 说明 |
| --- | --- | --- |
| 未登录 | 登录页 | 只能登录，看不到任何内容 |
| **user** | 学习 / 测验 / 我的 | 自己的成绩、错题、学习进度 |
| **admin** | 用户管理（仅此一项） | 新增 / 修改 / 删除 / 查看用户，**不能做题** |

- 目标用户：高中历史合格考备考学生（老师/家长用 admin 账号统一建号）
- 核心价值：把「时间—事件」做成**可读 → 可测 → 测错可回读**的闭环，且数据落在服务器上，换设备不丢
- 非目标：不做自助注册、不做社交、不做题库在线编辑、不做成绩排行

---

## 2. 技术方案

### 2.1 前端

| 项 | 选择 |
| --- | --- |
| 构建 | Vite |
| 框架 | React 18 + TypeScript |
| 样式 | Tailwind CSS |
| 路由 | 单页状态机 `view: login | study | quiz | mine | admin`，不引入 router |
| 请求 | 原生 `fetch` + 薄封装（`src/lib/api.ts`），credentials: 'include' |
| 持久化 | **无**。不写 localStorage，会话靠 httpOnly Cookie |
| 测试 | 生成器纯函数用 vitest 覆盖不变量 |

### 2.2 后端

| 项 | 选择 |
| --- | --- |
| 运行时 | Node.js 20 LTS |
| 框架 | Express 4 |
| 语言 | TypeScript（`tsx` 跑开发，`tsc` 出产物） |
| 存储 | **文件系统**：每用户一个 JSON 文件（按需求），用户账号表一个 JSON |
| 密码 | `node:crypto` scrypt + 随机 salt，`timingSafeEqual` 比对（不引第三方库） |
| 会话 | 随机 32 字节 token → `sessions.json`（带 TTL）+ httpOnly Cookie |
| 并发 | 单进程 + 每文件写锁 + 原子写（`tmp` → `rename`） |
| 进程管理 | systemd 或 pm2 **单实例**（见 12.4 限制） |

### 2.3 部署拓扑

```
浏览器 ──HTTPS──▶ nginx ──/history-timeline/────────▶ dist/ (静态 SPA)
                      └──/history-timeline/api/──▶ node :8787 (/api/*)
```

---

## 3. 数据模型

### 3.1 题库 `data/knowledge.json`（只读，前端与后端共用）

```ts
type Level = 'star' | 'check' | 'none';        // 高 / 中 / 低
type Precision = 'year'|'month'|'day'|'range'|'ym-range'|'decade-range'|'season'|'year-end'|'approx'
                 |'century'|'century-range';   // 后两者为 world 段新增（世纪 / 世纪区间）

interface Item {
  id: string;              // J001..J081 / X001..X041 / D001..D024 / W001..W133 / A001..A028
  time: string;            // 展示文本，如 "1858年"、"约公元前2070—约公元前1600年"
  title: string;           // 事件 / 朝代名
  precision: Precision;
  start: number[];         // [年] | [年,月] | [年,月,日]，公元前为负
  end: number[] | null;
  level: Level; mark: '★'|'✓'|'';
  importance: 'high'|'medium'|'low'; importanceCN: '高'|'中'|'低';
  note?: string;
}
```

当前统计：**307 条**，★ 83 / ✓ 66 / 无标记 158。

| 分块 | 条目 | 说明 |
| --- | --- | --- |
| 中国近代史（jindai, J001–J081） | 81 | 1840—1949 |
| 中国现代史（xiandai, X001–X041） | 41 | 1949—2017（X035–X041 由 V2 新增） |
| 中国古代史大事（ancient, A001–A028） | 28 | 远古—1727（V2 中国栏古代部分） |
| 中国古代朝代（dynasty, D001–D024） | 24 | 约前2070—1911（清仍为 1644—1911） |
| 世界史（world, W001–W133） | 133 | 远古—2016，含 4 条原图手写批注补充 |

> v1.1 已修正 X022 标记与 D001 时间字段；v2.2 由 `images/V2-China&World/*.heic` 新增世界史 133 条、中国史 7 条；v2.3 新增中国古代史大事 28 条，并给 J046 / X004 / X010 / X019 补入 V2 新增细节。

### 3.2 章节 `data/chapters.json`

见第 6.5 节章节表。归属规则：`start[0]` ∈ `[from, to]`，`override` 优先；朝代块整块归 c11；中国近现代条目归 `block = 'modern'` 章节（c01–c10），世界史条目归 `block = 'world'` 章节（c12–c17），古代史大事归 `block = 'ancient'` 章节（c18）。

### 3.3 用户账号表 `server/data/users.json`

```jsonc
{
  "version": 1,
  "users": [
    { "id": "u_admin",
      "username": "admin",
      "role": "admin",                  // admin | user
      "passwordHash": "scrypt$16384$8$1$<saltHex>$<hashHex>",
      "disabled": false,
      "createdAt": "2025-12-06T10:00:00.000Z",
      "lastLoginAt": "2025-12-06T11:00:00.000Z" }
  ]
}
```

- 首次启动若 `users.json` 不存在或 `users` 为空 → 自动创建 `admin` / `admin123`（可用环境变量 `ADMIN_USERNAME` / `ADMIN_PASSWORD` 覆盖），并在日志里警告「请尽快修改默认密码」
- 用户名唯一、不区分大小写比较、长度 3–32、只允许字母数字下划线中文

### 3.4 用户数据 `server/data/users/{userId}.json`（一人一文件）

```jsonc
{
  "version": 1,
  "userId": "u_7f3a...",
  "updatedAt": "2025-12-06T11:00:00.000Z",
  "settings": { "scope": "all", "level": "checked" },
  "paper": null,                       // 未完成试卷快照，结构同 v1 的 PaperSnapshot
  "history": [
    { "id": "1733900000", "date": "2025-12-06T11:00:00.000Z", "seed": 1733900000,
      "score": 80, "duration": 866,
      "breakdown": { "choice": 48, "match": 12, "order": 20 },
      "counts": { "choice": [12,15], "match": [3,5], "order": [5,5] } }
  ],
  "mistakes": [
    { "itemId": "J055", "times": 3, "lastAt": "2025-12-06T11:00:00.000Z", "lastType": "choice" }
  ],
  "study": { "readChapters": ["c01","c02"], "lastChapterId": "c03", "readAt": { "c01": "..." } }
}
```

上限：`history` 100 条、`mistakes` 300 条，超出丢最旧。单个文件预估 < 100 KB。

### 3.5 会话表 `server/data/sessions.json`

```jsonc
{ "version": 1, "sessions": [
  { "token": "<64 hex>", "userId": "u_admin", "createdAt": "...", "expiresAt": "..." } ] }
```

TTL 7 天，启动时清理过期项，每次校验顺延（滑动过期）。

---

## 4. 试卷结构

**固定 25 题 × 4 分 = 100 分**：

| 序号 | 题型 | 题数 | 单题分值 | 小计 |
| --- | --- | --- | --- | --- |
| 一 | 单选题 | 15 | 4 | 60 |
| 二 | 连连看 | 5 | 4 | 20 |
| 三 | 时序排序 | 5 | 4 | 20 |

事件消耗 15 + 20 + 20 = **55 个互不相同的事件**；全卷按事件 id 跨题型去重。

知识块配比：近代 30% / 现代 16% / 世界 37% / 古代史 10% / 朝代 7%。难度档与抽样权重：

| 档位 | 纳入 | 权重 |
| --- | --- | --- |
| 全部 | ★+✓+无 | ★3 / ✓2 / 无1 |
| ★+✓（默认） | ★+✓ | 等权 |
| 仅 ★ | ★ | 等权 |

随机性：mulberry32 可播种 PRNG（详见第 5 节）；`seed` 随成绩一起入库，可复现。

**组卷与判分在前端完成**（题库已随包下发），判分后把成绩 POST 给服务端。
> 安全边界：成绩可被技术用户伪造。本项目是学习工具，不做防作弊，明确列为非目标。

---

## 5. 题型规格

### 5.1 单选题（15 题）

- 方向 7:3 —— `time→event`（「`1858年` 发生了」）/ `event→time`（「`《瑷珲条约》` 签于」）
- 干扰项分层抽取，优先级：
  1. 年份 ±1/±2 内的邻近事件
  2. 同主题同期（抗战 1931–1945 / 解放战争 1946–1949 / 建国初期 1949–1956 / 改革开放 1978–）
  3. 同条约/会议/战役/文件体系
  4. 世纪换算陷阱（区间类互替）
  5. 数字形近（1894 vs 1898、1911 vs 1919）
  6. 全局兜底
- 硬校验：同精度族（年精度族展示统一截断到年 / 区间族）、非等价、不撞答案、四选项不重复；Fisher-Yates 洗牌
- 计分：4 / 0
- 答题中：选项选中只有朱红描边 + 浅底，无对错色

### 5.2 连连看（5 题）

- 每题 4 对，左右两栏打乱；右栏洗牌后不得为恒等排列
- 4 对取自同一主题簇（不足时退化为年份邻近 4 条）；4 个时间文本必须两两不同
- 交互：点左项 → 点右项连线（SVG 三次贝塞尔，0.25s 描边动画）；再点已连项断开
- 「确认本题」= 锁定；可「修改本题」解锁；**不判分、零反馈**
- 答题中所有线为中性墨色 `#6B6355`，已连卡片 `#F7F3E9` 茶色底；**禁止出现墨绿/朱红**
- 计分（交卷后）：每对 1 分

### 5.3 时序排序（5 题）

- 4 个事件文本，只给事件不给时间，初始顺序打乱且 ≠ 正确顺序
- 4 项 `yearStart` 两两不同、跨度建议 ≤ 30 年
- 交互：Pointer Events 拖拽（桌面 + 触屏，4px 阈值，`touch-action:none`）+ ↑↓ 按钮 + 键盘；拖动中序号实时重排
- 计分（交卷后）：每项位置正确 1 分

---

## 6. 页面与流程

```
登录页 ─┬─ admin ──▶ 用户管理（唯一可见页面）
        └─ user  ──▶ 学习 / 测验 / 我的

学习 ─▶ Study（章节列表 + 时间轴 + 本节自测）
测验 ─▶ Start ──生成──▶ Exam ──交卷──▶ Result
我的 ─▶ Mine（成绩 / 错题 / 清空数据）
```

### 6.1 登录页 Login

- 居中卡片（420px）：标题「时间线测验」+ 副标题「高中历史 · 合格考」
- 用户名、密码两个输入框 + 登录按钮
- 错误提示：「用户名或密码不正确」（不区分是哪一个错）
- 连续失败 5 次 / 分钟 → 「尝试过于频繁，请稍后再试」
- 底部小字：「账号由管理员分配」
- 登录成功后按角色跳转；已是登录态访问根路径 → 直接跳对应首页

### 6.2 用户管理 Admin（仅 admin）

- 顶部：品牌 + 「用户管理」+ 右上角 `admin ▾`（退出登录）
- 统计条：总用户数 / 启用 / 停用 / 本周活跃
- 工具栏：搜索框 + 「+ 新增用户」
- 表格列：`用户名` `角色` `状态` `成绩数` `错题数` `平均分` `最近登录` `操作`
  - 操作：`详情` `重置密码` `停用/启用` `删除`
- 新增/编辑弹窗：用户名、密码（新增必填 / 编辑留空表示不改）、角色（user / admin）
- 删除：二次确认，文案明确「将同时删除该用户的成绩、错题与学习进度，且不可恢复」
- admin 不能删除自己；不能停用自己
- 移动端：表格转卡片列表

### 6.3 开始页 Start（user）

- 题库统计卡：307 条，★83 / ✓66 / 无158；学习章节 18 章
- 设置：出题范围（全部/侧重近代/侧重现代/侧重古代史/侧重朝代/侧重世界）、难度档（全部/★+✓/仅★）；不计时、只记录用时
- 主按钮「生成试卷」；次按钮「重做上次的卷」（有 seed 时显示）
- 若 18 章全读完，显示提示「已读完全部章节，去做一张卷子检验一下」

### 6.4 答题页 Exam

- 顶部：进度条 + 「第 n / 25 题」+ 题型标签 + 用时 + 交卷
- 题号导航三态：已答（`#EDE6D5` 底墨字）/ 未答（描边灰字）/ 当前（朱红实底白字）
- 一题一屏，题卡最大 880px
- 交卷前若有未答题，弹确认
- **答题中零正确性反馈**
- 答案随时可改；每次切题把 `paper` 快照 PUT 到服务端（节流 3s），换设备可续做

### 6.5 学习页 Study

- 布局：左目录 250px + 右阅读区（移动端目录收为横向 chip 条）
- 目录顶部 **3 个 tab**：`中国古代`（2 章：中国古代史大事、中国古代朝代）/ `中国近现代`（10 章）/ `世界史`（6 章）；切 tab 时跳到该 tab 上次所在章节（没有则第一章）
- 目录：当前 tab 内的章节列表，`序号（tab 内序号）+ 标题 + 条目数`，当前节高亮；底部进度 `已读 x / 18 节`
- 阅读区：章标题 + 年份跨度 + 条目数 + 导读（左侧 3px 朱红竖线）+ 竖向时间轴
  - 脊线 `#E5E0D5` 1px；节点：★ 朱红实心带光晕 / ✓ 空心描边 / 无标记 `#D8D2C4` 小点
  - 卡片：`时间（等宽 + 茶色底）` + 事件全文 + `★/✓` 角标
- 工具条：搜索（事件文本 + 年份）、筛选（全部 / 仅 ★ / 仅 ✓），可叠加
- 顶部进度：`已读 7 / 17 节`；底部：`← 上一节` · `本节自测 · 5 题` · `标记已读，下一节 →`
- 进度同步到服务端 `study` 字段

**章节表（条目数已实测）**：

| # | 章节 | 年份 | 条目 |
| --- | --- | --- | --- |
| 01 | 列强侵略与抗争 | 1840—1859 | 7 |
| 02 | 洋务运动与边疆危机 | 1860—1894 | 5 |
| 03 | 戊戌变法与义和团 | 1895—1901 | 6 |
| 04 | 辛亥革命与民国初年 | 1902—1919 | 12 |
| 05 | 中共成立与国民革命 | 1920—1927 | 10 |
| 06 | 土地革命与红军长征 | 1928—1936 | 14 |
| 07 | 全民族抗战 | 1937—1944 | 13 |
| 08 | 抗战胜利与解放战争 | 1945—1949 | 15 |
| 09 | 建国与社会主义建设 | 1950—1977 | 19 |
| 10 | 改革开放与新时代 | 1978—2017 | 21 |
| 11 | 中国古代朝代 | 约前2070—1911 | 24 |
| 12 | 古代文明与中古世界 | 远古—14世纪 | 24 |
| 13 | 走向近代 | 14—16世纪 | 17 |
| 14 | 资产阶级革命与工业革命 | 17世纪—1870 | 21 |
| 15 | 垄断资本主义与第一次世界大战 | 1871—1918 | 18 |
| 16 | 两次世界大战之间的世界 | 1919—1945 | 24 |
| 17 | 二战后的世界 | 1946—2017 | 29 |
| 18 | 中国古代史大事 | 远古—1840年前 | 28 |
| | **合计** | | **307** |

> tab 归属：中国古代 = c18 中国古代史大事 + c11 中国古代朝代；中国近现代 = c01–c10；世界史 = c12–c17。

### 6.6 结算页 Result

- 大分数 + 用时 + 三题型分行统计
- 逐题：题干 / 你的答案 / 正确答案 / 对错色条 / 知识点 ★✓ + 年表原文
- 交卷成功后 POST `/api/me/history` 并入错题本；失败时提示「成绩未保存，请重试」并保留本地内存结果可手动重试
- 按钮：「再来一张」「只练错题」「回首页」

### 6.7 我的页 Mine（user）

- 数据总览：做题张数 / 平均分 / 最高分 / 错题条数 / 已读章节
- 历史成绩：SVG 折线 + 最近 20 条列表（日期 / 分数 / 用时 / 三题型小分）
- 错题本：按错误次数降序，`事件 + 正确时间 + ★/✓ + 错几次`，右侧「去复习」跳学习页
- 数据管理：`清空我的数据`（二次确认）。
  导出功能 v2.1 已移除：普通用户拿到 JSON 也没有用处，服务器侧备份由运维的 `deploy/README.md` 覆盖。
- **不再有 localStorage 说明**，改为「数据已同步到服务器」

### 6.8 阅卷规则

| | 正式卷 | 学习自测 |
| --- | --- | --- |
| 作答中反馈 | **零反馈** | 即时反馈，答一题判一题 |
| 可修改 | 交卷前全部可改 | 判过不可改 |
| 阅卷时机 | 交卷时一次性判 25 题 | 逐题判 |
| 计入成绩 | 是 → 写 `history` | 否，只写 `mistakes` |

---

## 7. 后端 API

所有接口以 `/api` 为前缀（线上由 nginx 映射到 `/history-timeline/api`）。请求/响应均为 JSON。

### 7.1 认证

| 方法 | 路径 | 权限 | 说明 |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | 公开 | `{username, password}` → 设 Cookie，返回 `{user:{id,username,role}}` |
| POST | `/api/auth/logout` | 登录 | 销毁会话、清 Cookie |
| GET | `/api/auth/me` | 公开 | 登录态返回用户，否则 `401` |

### 7.2 我的数据（role = user）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/me/summary` | 总览：做题数 / 平均分 / 最高分 / 错题数 / 已读章节 |
| GET | `/api/me/data` | 返回整份用户 JSON（前端启动时拉一次） |
| POST | `/api/me/history` | 追加一条成绩 `{seed, score, duration, breakdown, counts}` |
| PUT | `/api/me/mistakes` | 整体替换错题表（体量小，简单可靠） |
| PUT | `/api/me/study` | 更新学习进度 |
| PUT | `/api/me/settings` | 更新出题范围 / 难度档 |
| PUT | `/api/me/paper` | 保存未完成试卷快照 |
| DELETE | `/api/me/data` | 清空本人数据（保留账号） |

### 7.3 用户管理（role = admin）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/admin/users` | 列表，含每人 `historyCount` / `mistakeCount` / `avgScore` / `lastLoginAt` / `disabled` |
| POST | `/api/admin/users` | 新建 `{username, password, role}` |
| GET | `/api/admin/users/:id` | 单个用户详情 + 最近 10 条成绩 |
| PATCH | `/api/admin/users/:id` | 改 `{password?, role?, disabled?}` |
| DELETE | `/api/admin/users/:id` | 删除用户 + 其数据文件 |

### 7.4 统一约定

```jsonc
// 成功
{ "ok": true, "data": ... }
// 失败
{ "ok": false, "error": { "code": "INVALID_CREDENTIALS", "message": "用户名或密码不正确" } }
```

| 状态码 | code | 场景 |
| --- | --- | --- |
| 400 | `INVALID_INPUT` | 参数缺失/格式错误 |
| 401 | `UNAUTHENTICATED` | 未登录 / 会话过期 |
| 403 | `FORBIDDEN` | 角色不足（user 调 admin 接口 / admin 调 user 接口） |
| 404 | `NOT_FOUND` | 用户不存在 |
| 409 | `USERNAME_TAKEN` | 用户名已存在 |
| 429 | `TOO_MANY_ATTEMPTS` | 登录过于频繁 |
| 500 | `INTERNAL_ERROR` | 服务端异常 |

---

## 8. 权限与安全

| 项 | 规则 |
| --- | --- |
| 会话 | 32 字节随机 token；Cookie `ht_session`，`HttpOnly` `SameSite=Lax` `Path=/history-timeline`，HTTPS 下加 `Secure` |
| 密码 | scrypt(N=16384,r=8,p=1) + 16 字节随机 salt；比对用 `timingSafeEqual`；长度 ≥ 6 |
| 登录限流 | 同一 IP + 用户名，1 分钟内失败 5 次 → 429，锁 60 秒 |
| 越权 | 中间件 `requireAuth` / `requireUser` / `requireAdmin`；admin 访问 user 接口 → 403，反之亦然 |
| 路径穿越 | `:id` 只接受 `^u_[a-z0-9]{8,32}$`，拼路径前校验 |
| 注入 | 无 SQL；所有写文件走统一序列化，拒绝非对象输入 |
| CORS | 不开放。前后端同源（nginx 反代），仅允许同源请求 |
| 敏感日志 | 不记录明文密码、Cookie、token |
| 默认管理员 | 首次启动创建 `admin/admin123`，终端打印醒目警告提示修改 |

---

## 9. 持久化（服务端文件）

```
server/data/
├─ users.json              # 账号表（含 scrypt 哈希）
├─ users/
│   ├─ u_admin.json        # admin 自己也可能有数据文件（通常为空）
│   ├─ u_7f3a91c2.json     # 张三：成绩、错题、学习进度、设置
│   └─ u_b12d4e7a.json     # 李四
└─ sessions.json           # 会话表
```

**写入策略**：

1. 每个文件一把进程内互斥锁（`Map<path, Promise>` 串行队列）
2. 原子写：先写 `xxx.json.tmp`，`fsync` 后 `rename`，避免断电产生半个文件
3. 读时若 JSON 解析失败 → 备份为 `xxx.corrupt-<ts>.json` 并返回该用户的空白默认结构（不让一个坏文件拖垮服务）
4. 启动时校验 `users.json` 与 `users/` 目录一致性：有账号无文件 → 建空文件；有文件无账号 → 改名 `orphan-*` 保留

**备份**：`server/data` 目录整体可 tar 备份；文档中给出 cron 示例。

---

## 10. 视觉规范

| 用途 | 色值 |
| --- | --- |
| 页面底色 | `#FAF8F3` |
| 卡片底色 | `#FFFDF8` |
| 正文墨色 | `#1F1F1F` |
| 次级文字 | `#8A8578` |
| 分割线 | `#E5E0D5` |
| 强调 / 朱红 | `#B33A3A` |
| 正确 / 墨绿 | `#3F6B4F`（仅交卷后） |
| 中性连线 | `#6B6355` |
| 时间锚点底色 | `#F2ECDE` |

字体：标题 `Noto Serif SC` / 正文 `Noto Sans SC` / 数字 `JetBrains Mono`。基准 16px，行高 1.7。

**禁用纯黑实心块**：所有选中/完成态用「纸感浅底 + 细边框 + 浮起阴影」。

新增两个页面沿用同一套语言：

- **登录页**：居中卡片，标题衬线大字，密码框 focus 时朱红细描边；失败提示用朱红小字，不弹窗
- **用户管理页**：表格行高 56px，分隔线 `#F1ECE1`；角色用 `admin` 朱红细标签 / `user` 灰标签；停用行整行降透明度 50%；操作按钮为文字按钮，`删除` 单独用朱红

---

## 11. 目录结构

```
历史合格考/
├─ SPEC.md
├─ prototype/index.html           ← UI 原型
├─ data/knowledge.json            ← 题库（前后端共用）
├─ data/knowledge.md
├─ data/chapters.json
├─ .env.example                   ← PORT / ADMIN_USERNAME / ADMIN_PASSWORD / SESSION_TTL
├─ package.json                   ← 同时管理前后端（pnpm workspaces 或单一包）
├─ vite.config.ts                 ← base: '/history-timeline/'
├─ index.html
├─ src/                           ← 前端
│  ├─ main.tsx / App.tsx / index.css
│  ├─ lib/api.ts                  ← fetch 封装，BASE = import.meta.env.BASE_URL + 'api'
│  ├─ lib/rng.ts / sample.ts
│  ├─ lib/quiz/{choice,match,order,paper,grade}.ts
│  ├─ data/{knowledge,chapters}.ts
│  ├─ pages/{Login,Admin,Study,Start,Exam,Result,Mine}.tsx
│  └─ components/{TopNav,ChoiceQuestion,MatchQuestion,OrderQuestion,
│                 ChapterNav,Timeline,StudyCard,ProgressNav,ScoreCard,LevelBadge}.tsx
├─ server/
│  ├─ src/index.ts                ← Express 启动，挂 /api
│  ├─ src/config.ts
│  ├─ src/auth.ts                 ← scrypt、会话、中间件、限流
│  ├─ src/store/jsonFile.ts       ← 原子写 + 写锁 + 损坏恢复
│  ├─ src/store/{users,userData,sessions}.ts
│  └─ src/routes/{auth,me,admin}.ts
└─ deploy/
   ├─ nginx.conf.example
   ├─ history-timeline.service   ← systemd
   └─ README.md                  ← 部署与备份步骤
```

---

## 12. 部署（`/history-timeline` 子路径）

### 12.1 前端构建

```ts
// vite.config.ts
export default defineConfig({
  base: '/history-timeline/',
  server: { proxy: { '/history-timeline/api': {
    target: 'http://127.0.0.1:8787',
    rewrite: p => p.replace('/history-timeline/api', '/api')
  } } }
});
```

前端所有接口请求统一：`const API = import.meta.env.BASE_URL + 'api'`（生产为 `/history-timeline/api`，开发同样走代理）。
**禁止**任何以 `/` 开头的硬编码资源路径或接口路径。

### 12.2 nginx

```nginx
location /history-timeline/ {
    alias /var/www/history-timeline/dist/;
    try_files $uri $uri/ /history-timeline/index.html;
}

location /history-timeline/api/ {
    proxy_pass http://127.0.0.1:8787/api/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

注意 `alias` 末尾的斜杠、`proxy_pass` 末尾的 `/api/`——两者决定路径是否被正确剥离。

### 12.3 服务端

```
PORT=8787
DATA_DIR=/var/lib/history-timeline
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin123
SESSION_TTL_DAYS=7
COOKIE_PATH=/history-timeline
TRUST_PROXY=1
```

`DATA_DIR` 指向 `/var/lib/history-timeline`（不要放在项目目录里，避免发版覆盖数据）。

### 12.4 限制与注意

- **只能单实例**：文件锁是进程内的，多实例会互相覆盖。要横向扩展必须换数据库。
- 发版顺序：先停服务 → 备份 `DATA_DIR` → 替换 `dist` 与 `server` → 起服务。
- 备份：`tar czf /backup/ht-$(date +%F).tgz -C /var/lib history-timeline`，建议 cron 每日。
- 旧版本 localStorage 数据不迁移（用户重新开始），文档中提示。

---

## 13. 边界情况

| 场景 | 处理 |
| --- | --- |
| 未登录访问任意页 | 前端捕获 401 → 跳登录页；登录后回原页 |
| 会话过期 | 任意接口返回 401 → 前端清状态、提示「登录已过期」、跳登录 |
| admin 访问 user 路由 | 服务端 403 + 前端直接不渲染这些入口 |
| 用户名重复 | 409，前端在输入框下方提示 |
| 删除自己 | 服务端 400 拒绝 |
| 停用用户在线 | 下次任意请求 401（会话校验时检查 `disabled`） |
| 数据文件损坏 | 备份为 `*.corrupt-*` 并重建空白结构 |
| 题库某范围不足 55 条 | 开始页禁用该范围并提示 |
| 干扰项池不足 3 个 | 逐级放宽（同年代 → ±10 年 → 全局 → 跨知识块） |
| 同年多事件（1912 年 3 条） | 排序题、连连看排除；选择题允许但选项不得重复 |
| 公元前事件 | 排序按数值比较（负数天然正确）；展示「公元前221年」 |
| 断网交卷 | 结果留在内存，显示「成绩未保存，点击重试」 |

---

## 14. 验收标准

**数据与题库**

- [ ] `data/knowledge.json` 307 条，统计为 ★83 / ✓66 / 无158；X022 为「中」，D001 `start = [-2070]`
- [ ] 18 章条目数合计 307，无漏归、无重复归属

**组卷与判分**

- [ ] 连开 20 张卷均为 25 题 / 100 分，配比 15/5/5
- [ ] 每张卷事件 id 全局唯一
- [ ] 选择题 4 个不重复选项、干扰项与答案同精度族
- [ ] 连连看每题 4 对、4 个时间文本互异、右栏非恒等排列
- [ ] 排序题 4 项年份互异、初始顺序 ≠ 正确顺序
- [ ] 总分 = 三项分项之和 ≤ 100

**界面与交互**

- [ ] 答题中无任何正确性反馈（无绿/红、无正确答案）
- [ ] 排序题拖拽在鼠标与触屏下均可换位
- [ ] 移动端 375px 无横向滚动

**账号与数据**

- [ ] 未登录访问任意路由被重定向到登录页
- [ ] admin 登录后只能看到用户管理，直接访问 `/history-timeline/study` 之类的入口不存在
- [ ] user 调用 `/api/admin/users` 返回 403
- [ ] 新建用户 → 登录 → 做题 → 退出 → 重新登录，成绩与错题仍在
- [ ] 同一账号在另一浏览器登录，看到的是同一份数据（换设备验证）
- [ ] 删除用户后其 `users/{id}.json` 被同时删除
- [ ] `server/data/users/` 下每个用户恰好一个 JSON 文件
- [ ] 连续错误密码 5 次触发 429

**部署**

- [ ] 生产构建产物中所有静态资源路径以 `/history-timeline/` 开头
- [ ] 在 `www.xxxx.com.cn/history-timeline/` 下刷新任意页面不 404（SPA fallback）
- [ ] 登录 Cookie 的 `Path` 为 `/history-timeline`，未影响同域其他应用

---

## 15. 后续扩展（不在 v2.0 范围）

自助注册、找回密码、成绩排行、班级/分组、题库在线编辑、世纪换算题、四连判断、归属分类、填空年份、时间轴定位、条约配对、知识点自评与权重联动、间隔重复（SRS）、深色模式、导出 PDF、数据库化（替换文件存储以支持多实例）。

---

## 16. 实现说明（v2.1 · 与 v2.0 规格的差异）

实施过程中有 4 处对规格做了调整，均已落地并在下文说明理由。

### 16.1 样式方案：原生 CSS，未使用 Tailwind

为保证与已确认的原型 1:1 还原，直接复用了原型的 CSS（`src/index.css`，约 26 KB，使用 CSS 变量 + BEM 式类名），没有引入 Tailwind。
收益：构建零配置、产物更小（CSS gzip 5.1 KB）、视觉与确认稿完全一致。后续若要换 Tailwind，替换的是同一个 `index.css`，不影响组件结构。

### 16.2 「出题范围」改为「侧重」而非硬过滤

原规格：全部 / 仅近代 / 仅现代 / 朝代（硬过滤）。
问题：25 题要消耗 **55 个事件**，而单块题库分别只有 81 / 34 / 24 条，单块范围无法成卷。
现实现：文案改为 **全部 / 侧重近代 / 侧重现代 / 侧重朝代**，选中的块以 **70%** 概率出题，其余 30% 从其他块补足；仍保证 25 题、事件不重复。

### 16.3 题型配比自适应（仅影响「仅 ★」档）

原规格：固定 15 单选 + 5 连线 + 5 排序。
问题：「仅 ★」只有 41 条，而 15 + 5×4 + 5×4 = 55 个事件，凑不满。
现实现：`planLayout(poolSize)` 按可用事件数计算 —— `extra = min(10, floor((poolSize - 25) / 3))`，连线/排序各分一半，其余给单选。
`poolSize ≥ 55` 时就是 15/5/5，完全符合原规格；只有「仅 ★」会变成例如 20/3/2。开始页会显示「本卷 N 道单选、M 道连线、K 道排序」并说明原因。

### 16.4 「只练错题」= 错题加权，而不是只出错题

错题通常只有十几条，要撑起 25 题（55 个事件）不可能。
现实现：正常组卷，但错题事件被抽中的权重 **×6**（`GenContext.priority`），保证错题大概率出现，同时卷面结构仍是 25 题 / 100 分。

### 16.5 其他实现细节

| 项 | 实现 |
| --- | --- |
| 会话 | 内存 Map 为准，30 秒防抖落盘到 `sessions.json`；进程退出前 flush |
| 成绩写入顺序 | 先 `PUT /me/mistakes` 再 `POST /me/history`；任一失败，结果页显示「成绩未保存 · 重试」 |
| 未完成试卷 | 切题/作答后 2.5 秒防抖 `PUT /me/paper`；「保存并退出」立即落盘 |
| 学习进度 | 「标记已读」一次性写入，避免两次 `onStudyChange` 用旧值互相覆盖 |
| 时间精度 | 年精度族（year/month/day/season/year-end）展示统一截断为「XXXX年」，区间族保留原文 |
| 「给年份选事件」唯一性 | 只选「展示年份在全库唯一」的条目，避免 1912 年三条事件都能答对 |
| 排序/连线的区间交集 | 同一题内的条目不允许时间区间相交，避免两个选项都「说得通」 |

### 16.6 目录（实际产物）

```
历史合格考/
├─ SPEC.md / README.md
├─ prototype/index.html          原型（9 个页面）
├─ data/knowledge.json           307 条
├─ data/chapters.json            18 章
├─ src/                          前端
│  ├─ index.css                  全部样式
│  ├─ App.tsx                    会话 + 视图状态机
│  ├─ lib/{api,rng}.ts
│  ├─ lib/quiz/{pool,types,choice,match,order,paper,grade}.ts
│  ├─ data/{knowledge,chapters}.ts
│  ├─ pages/{Login,Admin,Start,Exam,Result,Study,Mine}.tsx
│  └─ components/{TopNav,ChoiceQuestion,MatchQuestion,OrderQuestion}.tsx
├─ server/src/
│  ├─ index.ts / config.ts / auth.ts / middleware.ts / http.ts / jsonFile.ts / ids.ts
│  ├─ store/{users,userData,sessions}.ts
│  ├─ routes/{auth,me,admin}.ts
│  └─ seed.ts
├─ scripts/                      组卷自检 + 端到端脚本
├─ deploy/                       nginx / systemd / env 模板 + 部署说明
└─ shots/                        验收截图
```

### 16.7 验收执行记录

| 用例 | 结果 |
| --- | --- |
| 组卷自检：40 个种子 + 12 种范围/难度组合 | 全部通过（题数、去重、选项、时间互异、初始顺序） |
| admin 登录 → 只见用户管理 → 新增用户 | 通过 |
| 新建用户登录 → 生成试卷（25 题） | 通过 |
| 选择题作答 → 题号导航三态 | 通过 |
| 连连看 4 对连线（答题中无对错色） | 通过 |
| 排序题拖拽换位（鼠标） | 通过 |
| 交卷 → 计分入库（history / mistakes） | 通过 |
| 「保存并退出」→ 首页「继续上次答题」→ 恢复题号与答案 | 通过 |
| 学习页：18 章（3 个目录 tab）、标记已读持久化 | 通过 |
| 本节自测：5 题、即时反馈、错题入错题本 | 通过 |
| 只练错题：25 题卷、错题加权 | 通过 |
| 服务重启后登录，成绩/错题/进度仍在 | 通过 |
| 生产构建产物路径以 `/history-timeline/` 开头 | 通过 |

### 16.8 交卷门槛与弹窗规范（v2.1 增补）

**交卷门槛**：必须 **25 题全部作答** 才可交卷，不再允许"提前交卷 + 二次确认"。

| 题型 | 视为"已作答"的条件 |
| --- | --- |
| 单选 | 已选中某一项 |
| 连连看 | 4 对已全部连上 |
| 排序 | 至少拖动/上下移动过一次 |

未答满时：顶部「交卷」按钮置灰，文案显示"交卷 · 还差 N 题"；最后一题位的按钮改为「还有 N 题未答 · 去作答」，点击直接跳到第一道未答题（题号导航里未答题是空心描边，一眼可见）。

**弹窗**：全部改用自研 `ConfirmDialog`（`src/components/ConfirmDialog.tsx`），不出现任何浏览器原生 `confirm/alert`。

| 位置 | 标题 | 按钮 |
| --- | --- | --- |
| 交卷 | 确认交卷？ | 再检查一遍 / 确认交卷（朱红实底） |
| 我的 · 清空数据 | 清空全部数据？ | 取消 / 确认清空（朱红危险色） |
| 用户管理 · 删除 | 删除用户？ | 取消 / 确认删除（朱红危险色） |

规范：宽度 372px、圆角与卡片一致、标题衬线 18px、正文 13px 次级色两行内、
遮罩 `rgba(40,34,24,.28)` + 2px 模糊、入场 0.16s 淡入 + 8px 上浮、ESC 关闭、点遮罩等价取消、
确认按钮自动聚焦、危险操作用朱红实底（非黑）。管理员操作用底部 toast 反馈（4 秒自动消失）。

### 16.9 错题本口径校正（v2.1 增补）

现象：用户反馈"错题本里的知识点和做过的题对不上"。核查结论：**计分与错题写入没有错误**，
但有三处设计问题放大了错觉，已修。

**核查方法**

| 手段 | 结果 |
| --- | --- |
| 用 seed 重放历史试卷，比对错题 id 是否都出现在卷面 | 用户 64 条错题 **0 条**在两张卷之外 |
| 脚本答满分（按 seed 重放的正确顺序逐题作答） | 得分 100，错题本 **0 条** |
| 100 张不同 seed 的卷面覆盖率 | 难度档"★+✓"只覆盖 **71/139** 条 |

**三个问题**

1. **误操作交卷会灌满错题本**：11 秒、4 分的随机点选，一次性写入 54 条错题，而错题本只能加不能删。
   修复：错题本每行加「最近错误时间」与「移除」；超过 8 条可展开全部；标题下注明"跨试卷累计"。
2. **默认难度档题库太小**：默认"★+✓"只有 71 条，而一张卷消耗 55 条 → 任意两张卷平均重复 **43.1/55**。
   实测对照：全部 139 条时重复 23.9/55，100 张卷可覆盖全部 139 条。
   修复：默认难度档改为"全部"；旧账号保留原设置，可在首页自行切换。
3. **「只练错题」卷续做会换题**：只练错题用 `focusIds` 加权组卷，但快照里没存该字段，
   续做时按普通规则重放 → 题目全变，造成"我明明做过这道"的错位。
   修复：`PaperSnapshot` 增加 `focusIds`，续做时一并传入 `generatePaper`；实测续做前后首题一致。

### 16.10 学习页移动端适配（v2.1 增补）

原来只有一条笼统的 `@media (max-width: 720px)` 规则，学习页在手机上是坏的：**页面横向溢出 1761px**，
顶栏被挤到 414px 宽（超出 390 视口），时间轴卡片和正文一起被拉宽。

| 问题 | 原因 | 修法 |
| --- | --- | --- |
| 整页横向溢出 | ``.study`` 用 ``250px 1fr``，网格列 `min-width: auto` 被内容撑开 | 改为 ``250px minmax(0, 1fr)``，移动端 ``minmax(0, 1fr)`` |
| 章节列表撑破布局 | ``overflow-x: auto`` 生效但父级没有宽度约束 | 父级加负边距全宽 + ``min-width: 0``，滚动条隐藏、加 ``scroll-snap`` |
| 顶栏 414px 超宽 | 桌面版 ``margin: 0 -28px`` 未在移动端覆盖 | 移动端改成 ``margin: 0 -16px``、高度 52px、间距收紧 |
| 章节标题区挤成一行 | ``justify-content: space-between`` 的内联样式 | 抽出 ``.ch-meta`` 类，移动端改竖排 |
| 页脚三个按钮挤爆 | ``上一节 / 自测 / 下一节`` 一行放不下 | 上一节独占一行，自测与下一节各占一半 |
| 自测弹层过大 | 固定 620px | 移动端 padding 收紧、题干 17px、按钮等分 |

另外：切章时把横向目录里的当前项滚到居中——用 ``list.scrollTo`` 而不是 ``scrollIntoView``，
后者会连带把整页滚走。

验收（390×844、360、320、430、768 五个宽度）：``scrollWidth === innerWidth``，无横向溢出；
1280 桌面版布局与改动前一致。


---

## 17. v2.2 更新（世界史数据与界面）

- 数据源：`images/V2-China&World/IMG_20261223_*.heic`（11 页，统编版《中外历史纲要（下）》附录「中外历史大事年表」p146—156，三栏：时间 / 中国 / 外国）。
- `data/knowledge.json` 新增第三块 `world`（`groups[0].id = 'world'`），共 **133 条** W001–W133：
  - 来自 V2 外国栏的 129 条，按 `；` 拆分为单事件条目（同一时间点可多条），保留原图红笔标记（★→high / ✓→medium / 无→low，★42 / ✓36 / 无55）。
  - 4 条来自原图手写批注补充（W 条目内带 `note` 说明）：1487 迪亚士到达好望角、1939 德国闪击波兰、1941 日本偷袭珍珠港、1993 欧洲联盟（欧盟）成立（✓）。
  - 世纪类时间新增 precision：`century` / `century-range`（展示文本用原文，排序用 `start[0]`）。
- 中国史校对后新增 7 条（X035–X041，均为 V2 有、旧数据无）：1967 氢弹、2002 十六大、2007 十七大、2008 北京奥运会、2012 十八大、2016 G20 杭州峰会、2017 十九大；均无红笔标记（low）。
- 章节：`c10` 扩为「改革开放与新时代 1978—2017」；新增 `c12–c17` 六个世界史章节（`block: 'world'`）；共 17 章。
- 组卷范围新增 `scope = 'world'`（侧重世界）；服务端 `me.ts` 校验、`scripts/check.ts` 均已覆盖。默认知识块配比见第 4 节。

### 17.1 v2.3 增补（中国古代史大事 + 目录 tab）

- 新增第三大块 `ancient`（中国古代史大事，A001–A028，28 条，全部 low）：来自 V2 中国栏 1840 年前的全部 28 行；清朝起始仍按 1644 年（D024 不变），1636 年「皇太极在盛京称帝，改国号为大清」仅作为一条古代史事件收录。
- 同一事件有新增细节的 4 条旧条目已补全（不改时间，仅改 title）：
  - J046 →「中华苏维埃第一次全国代表大会召开，中华苏维埃共和国临时中央政府成立」
  - X004 →「中国人民志愿军赴朝作战，抗美援朝战争开始」
  - X010 →「周恩来率团参加万隆会议」
  - X019 →「中美《联合公报》发表，中美关系开始走向正常化；中日正式建交」
- 新增章节 c18「中国古代史大事」（block: 'ancient'，from -1700000，to 1839），共 18 章。
- 学习页目录改为 3 个 tab：**中国古代**（c18 古代史大事 + c11 古代朝代）/ **中国近现代**（c01–c10）/ **世界史**（c12–c17）。章节序号、上一节/下一节按当前 tab 内部计算；`scope` 增加 `ancient`（侧重古代史），默认配比更新为近代 30% / 现代 16% / 世界 37% / 古代史 10% / 朝代 7%。
- 题库总计 307 条（★83 / ✓66 / 无158），18 章合计 307 条。
