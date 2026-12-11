# Windows 开发说明

项目在 **Windows 原生**运行：Node + PowerShell。除部署目标（阿里云 Ubuntu 服务器）和
GitHub Actions 的 `ubuntu-latest` 之外，仓库里不再有 WSL、bash、rsync 或 Linux 路径依赖。

## 环境

| 需要 | 说明 |
| --- | --- |
| Git for Windows | 自带 OpenSSH；Git LFS 一般随附，`git lfs version` 验证 |
| Node LTS | 22 或 24 均可；`node -v`、`npm -v` |
| PowerShell 5.1 | 系统自带即可 |
| `ssh.exe` / `tar.exe` | Windows 10/11 自带，部署脚本用 |

不需要 WSL，不需要 MSYS2 的 `rsync`，也不需要把脚本软链到 `~/.local/bin`。

## 仓库初始化

```powershell
git lfs install
git lfs pull
git config core.autocrlf false   # 源码是 LF，必须关掉自动转换
git config core.longpaths true   # node_modules 路径深
npm install
```

## 日常命令

```powershell
npm run dev        # http://localhost:5173，自动生成 WebP 变体
npm run build      # 优化图片 -> tsc -> vite build -> 生成 RSS
npm run preview    # 预览 dist/
npm run images     # 只重跑图片优化
```

脚本都是 Node ESM，位于 `scripts/`：

| 脚本 | 用途 |
| --- | --- |
| `optimize-images.mjs` | 生成 WebP 变体与 `src/data/image-manifest.json`（两者都是产物，已忽略） |
| `generate-rss.mjs` | 生成 `dist/rss.xml`（读 `SITE_URL`） |
| `private-post.mjs` | 私有文章移入 / 移出 `content/posts/private/` |
| `blog-img.mjs` | 从下载目录挑图迁移（`npm run img`，交互或 `--img_path`） |
| `deploy.mjs` | 构建并部署到阿里云（`npm run deploy`） |
| `ssh-proxy.mjs` | 给 `ssh` 用的 HTTP CONNECT `ProxyCommand` |

关于路径、正文、图片、私有文章等写作约定，见 `AGENTS.md`。

### 迁移图片

```powershell
npm run img                                              # 交互：D:\Download\temp -> public\images\original
npm run img -- --img_path D:\Download\temp\IMG_7502.JPG   # 单张，无交互
npm run img -- -c                                        # 复制而不是移动
```

默认来源 `D:\Download\temp`，不存在时用 `%USERPROFILE%\Downloads`。迁完重启 dev 或
`npm run images` 生成变体。

### 部署

```powershell
npm run deploy                 # 隐藏私有内容 -> 构建 -> tar 流式上传 -> 远端解包
npm run deploy -- --skip-build # 用现有 dist/
npm run deploy -- --dry-run    # 只打印计划
```

配置读 `.deploy.env`（模板 `.deploy.env.example`，不进 git）。服务器侧（Nginx、证书）见
`deploy/README.md`，那些 `bash` / `apt` 步骤是在 ECS 上执行的，和本机无关。

走代理时设 `DEPLOY_SSH_PROXY=127.0.0.1:7897`，脚本用 `scripts/ssh-proxy.mjs` 做 CONNECT 转发。

## 容易踩的坑

- **`sharp` 加载失败**：不要从别处（尤其 Linux/WSL）复制 `node_modules`，删掉重装即可；
  仍报需要 `node-gyp` 时再装 VS Build Tools 的「使用 C++ 的桌面开发」。
- **Git 报 `git-lfs: No such file or directory` 或指向 `/home/...`**：说明某个 git config 里还留着
  WSL 时代的 LFS filter。检查 `git config --show-origin --get filter.lfs.process`，应为 `git-lfs`；
  仓库里多余的 `[filter "lfs"]` 段直接删掉（全局 `[filter "lfs"]` 已经够用）。
- **整棵树显示已修改**：`core.autocrlf` 被系统设成了 `true`；在仓库里
  `git config core.autocrlf false`，再 `git checkout -- .` 或重新 clone。
- **文件监听慢 / `npm install` 慢**：把仓库和 `node_modules` 加进 Defender 排除项
  （管理员 PowerShell）：`Add-MpPreference -ExclusionPath "D:\Profile\blog"`。
- **路径过长报错**：已有 `core.longpaths=true`；仍不行就开系统长路径（注册表 `LongPathsEnabled=1`）。
- **大小写**：Windows 不区分大小写，`import './Foo'` 写成 `./foo` 在本机能过、Linux 构建会挂。
  最终构建仍由 GitHub Actions 在 Ubuntu 上跑一次，能兜住这类问题。
- **手机上还是旧页面**：PWA 缓存，点页面里的更新提示，或彻底关掉浏览器再打开。
- **`dist/` 里出现私有文章**：直接 `npm run build` 会包含它们（方便本机预览）；
  用 `npm run deploy` 才会在构建前临时移出。不要把手工构建的 `dist/` 直接传服务器。
