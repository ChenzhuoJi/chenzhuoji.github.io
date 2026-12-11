# 部署到阿里云 ECS（Ubuntu / Debian）

站点是纯静态 SPA：本机（Windows）`npm run deploy` 生成 `dist/`，然后用 `tar` + `ssh` 流式传到服务器解包，由 Nginx 托管。
下面的 `deploy/nginx.conf` 已经处理了前端路由回退、静态资源缓存和 PWA 入口不缓存。

> 本机是 Windows，仓库里**没有** bash / rsync 依赖；下面标 `bash` 的代码块都是在**服务器上**执行的。

## 0. 上线前确认

1. **备案**：域名已备案，且备案主体与这台 ECS 对应。大陆服务器未备案的域名会被拦。
2. **DNS**：在域名解析里加 A 记录，指向 ECS 公网 IP：
   - `@` → `1.2.3.4`
   - `www` → `1.2.3.4`（可选；不加的话下面证书和 `server_name` 都只写主域名）
3. **安全组**：放行入方向 `80`、`443`；`22` 建议只对自己的 IP 开放。

## 1. 服务器装 Nginx

```bash
sudo apt update
sudo apt install -y nginx
sudo systemctl enable --now nginx
```

如果部署用户不是 root，先给网站目录授权（用 root 部署可跳过）：

```bash
sudo mkdir -p /var/www/axolotl-king
sudo chown -R "$USER":"$USER" /var/www/axolotl-king
```

## 2. 配置 Nginx

把仓库里的 `deploy/nginx.conf` 传到服务器，或者直接在服务器上新建：

```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/axolotl-king
sudo sed -i 's/example.com/你的域名/g' /etc/nginx/sites-available/axolotl-king
sudo ln -sf /etc/nginx/sites-available/axolotl-king /etc/nginx/sites-enabled/axolotl-king
sudo nginx -t
sudo systemctl reload nginx
```

此时用 IP 访问应该已经能看到站点（`server_name` 不匹配时会落到默认站点，先不纠结）。
真正绑定域名在下一步。

> 想先用 IP 验证，可以把 `server_name` 临时改成 `_`，并删掉 `sites-enabled/default`：
> `sudo rm -f /etc/nginx/sites-enabled/default`

## 3. 上 HTTPS

已备案域名可以直接用 Let's Encrypt：

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d 你的域名
```

有 `www` 解析时再加 `-d www.你的域名`。按提示填邮箱，选择把 HTTP 重定向到 HTTPS；
不想留邮箱可以加 `--register-unsafely-without-email`，之后用
`certbot update_account --email 你的邮箱` 补上。
certbot 会自动改写 Nginx 配置并安排续期，可以验证一下：

```bash
sudo certbot renew --dry-run
```

也可以用阿里云控制台的免费 SSL 证书，手动上传证书后在 Nginx 里加 443 server 块，
效果一样。

## 4. 配置本地一键部署

本地需要能免密 SSH 登录服务器。没有密钥的话：

```powershell
ssh-keygen -t ed25519 -C "blog-deploy"
type $env:USERPROFILE\.ssh\id_ed25519.pub | ssh root@你的服务器IP "mkdir -p ~/.ssh && cat >> ~/.ssh/authorized_keys"
```

> 用 `ubuntu` 用户登录就把 `root` 换成 `ubuntu`，并在 `.deploy.env` 里同步改 `DEPLOY_USER`。
> Windows 的 OpenSSH 对私钥权限很严；自己生成的密钥没问题，从别处拷来的 `.pem` 需要修正 ACL：
> `icacls $key /inheritance:r` 再 `icacls $key /grant:r "$env:USERNAME:R"`。

复制配置模板并填写：

```powershell
Copy-Item .deploy.env.example .deploy.env
```

`.deploy.env` 示例（路径写 Windows 的，`~` 也会展开成 `%USERPROFILE%`）：

```ini
DEPLOY_HOST=1.2.3.4
DEPLOY_USER=root
DEPLOY_PORT=22
DEPLOY_PATH=/var/www/axolotl-king
DEPLOY_SSH_KEY=$env:USERPROFILE\.ssh\id_ed25519
SITE_URL=https://你的域名
# 本机走 Clash/VPN 的 TUN 时再加这一行
# DEPLOY_SSH_PROXY=127.0.0.1:7897
```

`SITE_URL` 会传给 `generate-rss.mjs`，用来生成 RSS 里的文章链接；不填会退回旧的 GitHub Pages 地址。
`.deploy.env` 已在 `.gitignore` 里，不会提交。

## 5. 部署

```powershell
npm run deploy                 # 构建 + 上传
npm run deploy -- --dry-run    # 只演练，看会做什么
npm run deploy -- --skip-build # 跳过构建，上传现有 dist/
```

脚本做三件事：`npm run build`（构建前把私有文章/图片临时移出）→ 在服务器上 `mkdir -p` 站点目录 →
本机 `tar -czf -` 打包 `dist/` 流式管道给远端 `tar -xzf -`，解包前先清空站点目录。
等价于原来的 `rsync --delete`：服务器上 `dist/` 里已不存在的旧文件（例如改名后的旧 hash 资源）会被删掉，
所以 `DEPLOY_PATH` 必须是这个站点专用目录，不要指向 `/var/www` 根目录。

首次部署后打开 `https://你的域名` 检查：

- 首页、`/posts`、任意文章页刷新都正常（Nginx 的 `try_files` 回退生效）
- `/rss.xml` 里的链接是新的域名
- 手机浏览器能弹出「安装到主屏幕」（PWA manifest / sw.js 可访问）
- 浏览器控制台没有 404

## 日常更新

```powershell
# 写文章 / 改样式后
npm run deploy
```

PWA 用的是「提示更新」模式：部署后手机上可能仍显示旧页面，
点页面里的更新提示，或彻底关掉再打开即可。

## 常见问题

- **上传卡在 0% / 连不上 22 端口**：本机代理（Clash / VPN）的 TUN 网卡可能丢大包。
  在 `.deploy.env` 里设 `DEPLOY_SSH_PROXY=127.0.0.1:7897`（Clash 的 HTTP 端口），
  脚本会用 `scripts/ssh-proxy.mjs` 作为 SSH 的 `ProxyCommand`（Windows 没有 `nc`，所以不用 `nc -X connect`）。
  脚本也已默认指定 `KexAlgorithms=curve25519-sha256`，避免握手卡在 `SSH2_MSG_KEX_ECDH_REPLY`。
- **访问是 403**：站点目录还没上传，或 `dist/index.html` 不存在；先跑一次 `npm run deploy`。
- **证书签发失败**：确认 `80` 端口从公网可达、DNS 已指向这台机器、域名已备案。
  可以先 `curl -I http://你的域名` 自查。
- **手机上还是旧页面**：PWA 缓存，点页面里的更新提示，或彻底关闭浏览器再打开。

## 备注

- 仓库里原来的 `.github/workflows/deploy.yml` 仍会在 push 到 `master` 时部署到 GitHub Pages。
  可以留着当备份，也可以删掉，只保留阿里云这一条链路。
- **私有文章默认不会上线**：`npm run deploy` 在构建前会把 `content/posts/private/` 和
  `public/images/private/` 临时移到系统临时目录，构建完成后自动移回。直接跑 `npm run build`
  仍会把它们打进 `dist/`（方便本机预览），所以不要手动把 `dist/` 传上去。
  确实想让私有文章也上线，在 `.deploy.env` 里设 `DEPLOY_INCLUDE_PRIVATE=1`。
- 回滚：`dist/` 里都是本次构建结果，服务器没有历史版本。需要回滚时，在本地切到旧提交重新 `npm run deploy -- --skip-build`（先构建）。
- 图片是构建期生成的 WebP 变体，`dist/` 约 16 MB；新增图片后照常 `npm run deploy` 即可。
