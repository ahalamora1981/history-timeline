# 部署说明（`www.xxxx.com.cn/history-timeline`）

## 0. 目录约定

| 路径 | 用途 |
| --- | --- |
| `/var/www/history-timeline` | 代码 + `dist`（发版时替换） |
| `/var/lib/history-timeline` | **数据目录**（users.json、users/*.json、sessions.json），绝不放进代码目录 |
| `/etc/history-timeline.env` | 环境变量 |

## 1. 首次部署

```bash
mkdir -p /var/www/history-timeline /var/lib/history-timeline
cd /var/www/history-timeline
# 上传代码（不含 node_modules / server/data / dist）
pnpm install --prod=false
pnpm build

# 环境变量
cp deploy/history-timeline.env.example /etc/history-timeline.env
vi /etc/history-timeline.env      # 至少改 ADMIN_PASSWORD

chown -R www-data:www-data /var/lib/history-timeline

# systemd
cp deploy/history-timeline.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now history-timeline

# nginx
cp deploy/nginx.conf.example /etc/nginx/conf.d/history-timeline.conf
nginx -t && systemctl reload nginx
```

首次启动会自动创建管理员（用户名/密码取自环境变量），并在日志里打印警告。

## 2. 发版

```bash
systemctl stop history-timeline
tar czf /backup/ht-data-$(date +%F-%H%M).tgz -C /var/lib history-timeline
rsync -a --delete ./dist/ /var/www/history-timeline/dist/
rsync -a --delete ./server/ /var/www/history-timeline/server/
systemctl start history-timeline
```

数据在 `/var/lib`，发版不会碰它。

## 3. 备份（建议 cron）

```cron
30 3 * * * tar czf /backup/ht-data-$(date +\%F).tgz -C /var/lib history-timeline
```

恢复：解压覆盖 `/var/lib/history-timeline`，重启服务。

## 4. 健康检查

```bash
curl -s https://www.xxxx.com.cn/history-timeline/api/health
# {"ok":true,"data":{"up":true,"time":"..."}}
```

## 5. 注意事项

- **只能单实例**：文件锁是进程内的，pm2 多实例 / 多台机器会互相覆盖数据。
- nginx `alias` 与 `proxy_pass` 末尾的斜杠不能漏，否则路径会被拼错。
- Cookie `Path=/history-timeline`，与子路径一致；改路径要同时改 `COOKIE_PATH`。
- 如果整站是 HTTP（不推荐），把 `COOKIE_SECURE` 设为 0。
