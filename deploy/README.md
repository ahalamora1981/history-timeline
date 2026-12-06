# 部署说明（`www.xxxx.com.cn/history-timeline`）

从零 clone 到能在浏览器里打开，全程约 10 分钟。命令以 Ubuntu/Debian 为例，其他发行版只需换包管理器。

## 0. 目录约定

| 路径 | 用途 |
| --- | --- |
| `/var/www/history-timeline` | 代码 + `dist`（发版时整体覆盖） |
| `/var/lib/history-timeline` | **数据目录**：users.json、users/*.json、sessions.json |
| `/etc/history-timeline.env` | 环境变量（含管理员密码，权限 600） |

> 数据目录刻意放在代码目录之外，发版/重新 clone 都不会碰到真实数据。

## 1. 准备运行环境

```bash
# Node 20 以上（推荐 22 LTS）
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs git nginx
node -v            # 应 >= v20

# pnpm
sudo corepack enable
sudo corepack prepare pnpm@latest --activate
```

## 2. 拿代码（仓库是 private，需要授权）

### 方式 A：部署密钥（推荐，只读、可随时吊销）

```bash
ssh-keygen -t ed25519 -C "history-timeline-deploy" -f ~/.ssh/ht_deploy -N ""
cat ~/.ssh/ht_deploy.pub      # 复制这行，粘到 GitHub 仓库 → Settings → Deploy keys（不要勾 write）

cat >> ~/.ssh/config <<'EOF'
Host github-history-timeline
  HostName github.com
  User git
  IdentityFile ~/.ssh/ht_deploy
  IdentitiesOnly yes
EOF
chmod 600 ~/.ssh/config

sudo mkdir -p /var/www
sudo git clone git@github-history-timeline:ahalamora1981/history-timeline.git /var/www/history-timeline
```

### 方式 B：临时用 token（省事，但 token 会留在 shell 历史里）

```bash
sudo git clone https://<你的PAT>@github.com/ahalamora1981/history-timeline.git /var/www/history-timeline
cd /var/www/history-timeline
sudo git remote set-url origin https://github.com/ahalamora1981/history-timeline.git
```

## 3. 安装依赖 + 构建前端

```bash
cd /var/www/history-timeline
sudo pnpm install --prod=false     # 构建用得到 vite，所以不能只装生产依赖
sudo pnpm build                    # 产出 dist/（资源路径已带 /history-timeline/ 前缀）
```

如果 `pnpm build` 报 esbuild 相关的错：

```bash
sudo pnpm approve-builds --all     # pnpm 10+ 默认拦截依赖的 postinstall
sudo pnpm build
```

## 4. 决定用哪份数据（重要）

仓库里**包含** `server/data/`：一个 `admin / admin123` 账号和两个演示账号（tsy、taojun 的做题记录）。
两种上手方式，选一个：

### A. 干净上线（推荐）

把数据目录指到仓库外的空目录，首次启动会按环境变量里的密码新建管理员：

```bash
sudo mkdir -p /var/lib/history-timeline
sudo chown -R www-data:www-data /var/lib/history-timeline
```

### B. 直接沿用仓库里的数据

不设 `DATA_DIR`（默认就是 `server/data`）。注意：**`ADMIN_PASSWORD` 只在“没有管理员”时才生效**，
`users.json` 已经存在时它会被忽略，admin 密码仍然是 `admin123`。登录后请立刻在用户管理里重置密码。

## 5. 环境变量

```bash
sudo tee /etc/history-timeline.env > /dev/null <<'EOF'
PORT=8787
DATA_DIR=/var/lib/history-timeline
ADMIN_USERNAME=admin
ADMIN_PASSWORD=换成一个强密码
SESSION_TTL_DAYS=7
COOKIE_PATH=/history-timeline
TRUST_PROXY=1
COOKIE_SECURE=1
EOF
sudo chmod 600 /etc/history-timeline.env
```

| 变量 | 说明 |
| --- | --- |
| `DATA_DIR` | 数据目录；**必须在代码目录之外** |
| `ADMIN_PASSWORD` | 仅在数据目录里还没有管理员时生效 |
| `COOKIE_PATH` | 必须与部署子路径一致，改成别的路径要同步改 |
| `COOKIE_SECURE` | 整站 HTTPS 才设 1；纯 HTTP 设 0，否则登录后 Cookie 存不下 |
| `TRUST_PROXY` | 在 nginx 后面设 1，否则限流拿不到真实 IP |

## 6. systemd 常驻

```bash
sudo cp /var/www/history-timeline/deploy/history-timeline.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now history-timeline
sudo systemctl status history-timeline --no-pager
sudo journalctl -u history-timeline -n 30 --no-pager   # 首次启动会打印管理员账号信息
```

## 7. nginx 反向代理

```bash
sudo cp /var/www/history-timeline/deploy/nginx.conf.example /etc/nginx/conf.d/history-timeline.conf
sudo vi /etc/nginx/conf.d/history-timeline.conf      # 改 server_name 与证书路径
sudo nginx -t && sudo systemctl reload nginx
```

配置里两个 `location` 的斜杠不能错，否则会 404 或把 API 当静态文件：

```nginx
location /history-timeline/ {
    alias /var/www/history-timeline/dist/;
    try_files $uri $uri/ /history-timeline/index.html;   # SPA 回退
}
location /history-timeline/api/ {
    proxy_pass http://127.0.0.1:8787/api/;               # 末尾 /api/ 是重写规则
}
```

## 8. 验证

```bash
curl -s http://127.0.0.1:8787/api/health                       # 后端通不通
curl -s https://www.xxxx.com.cn/history-timeline/api/health    # nginx 反代通不通
curl -sI https://www.xxxx.com.cn/history-timeline/ | head -1   # 前端页面 200
```

然后用浏览器打开 `https://www.xxxx.com.cn/history-timeline/`，用管理员账号登录，在用户管理里建号。

## 9. 日常发版

```bash
cd /var/www/history-timeline
sudo git pull
sudo pnpm install --prod=false
sudo pnpm build
sudo systemctl restart history-timeline
```

数据在 `/var/lib/history-timeline`，发版不碰。

## 10. 备份（建议 cron）

```cron
30 3 * * * tar czf /backup/ht-data-$(date +\%F).tgz -C /var/lib history-timeline
```

恢复：解压覆盖 `/var/lib/history-timeline`，重启服务。

## 11. 注意事项

- **只能单实例**：文件锁是进程内的，pm2 多实例或多台机器会互相覆盖数据。
- **8787 不要对外**：`ufw deny 8787`，只让 nginx 走本机回环访问。
- 前端 `base` 固定为 `/history-timeline/`；要换路径得同时改 `vite.config.ts`、`COOKIE_PATH`、nginx 三处。
- `sessions.json` 里是会话 token，备份文件同样要限制权限。