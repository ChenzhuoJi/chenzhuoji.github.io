# AGENTS.md

Axolotl King —— React + Vite + TypeScript 的极简博客。只在 Windows（PowerShell）上开发。

## 设计原则

**极简（minimal）**：黑白灰、图标优先、默认答案是"不加"。新增元素必须替换掉什么，
或服务某条已有原则；创意花在交互上，不做装饰性 UI。细节见 `design/PRINCIPLES.md`，
版式基准是 `design/minimal/index.html`。

例外：`/` 首页是 90 年代个人主页，样式只写在 `src/retro.css`、只挂在 `.retro` 下，
不套站内版式。

## 命令

```powershell
npm install
npm run dev        # http://localhost:5173，自动生成 WebP 变体
npm run build      # 图片优化 -> tsc -> vite build -> RSS
npm run preview
npm run images     # 只重跑图片优化
npm run deploy     # 构建并上传阿里云（--dry-run / --skip-build）
```

环境问题（LFS、`sharp`、长路径、Defender）见 `WINDOWS.md`。

## 结构

```
src/
├── index.css            # 站点样式（含原 Tailwind preflight 的内联 reset）
├── retro.css            # 首页专用，.retro 作用域
├── fonts.css            # 自托管字体：JetBrains Mono、Montserrat Alternates
├── data/                # site.ts（站名/社交）、photos.ts（影）
├── hooks/               # useTheme / usePosts / useSearch
├── utils/               # posts.ts（读 content/posts/*.md）、cjkSpacing.ts
├── components/          # 14 个小部件，图标统一走 Icon.tsx
├── pages/               # Home / AllPosts / Post / Gallery / NotFound / Landing
└── layouts/BaseLayout.tsx
```

路由：`/`、`/posts`、`/posts/:slug`、`/gallery`、`/landing`（旧落地页，懒加载）、`*`。

内容分类只靠时间与标题——没有标签、门类、栏目、系列。

## 写文章

`content/posts/*.md`：

```markdown
---
title: 标题
date: 2026-10-24
description: 摘要    # 可选，只用于 SEO / 搜索
order: 1             # 可选，同一天内的先后
draft: true          # 可选
---
```

支持 GFM、`$...$` / `$$...$$`、代码高亮、`.filmstrip` 图组、`.callout` 引用块。

图片写在 Markdown 里用原图路径，渲染时按 `image-manifest.json` 换成 WebP 变体：

```markdown
![图注](/images/original/a.jpg)              # 全宽
![图注|60%](/images/original/a.jpg)          # 60% 宽居中；也支持 320px / s|m|l
![图注|38%|right](/images/original/a.jpg)    # 右浮动绕排
```

```html
<div class="filmstrip">
  <img src="/images/original/IMG_7502.JPG" alt="">
</div>
```

新图放进 `public/images/original/` 后要重启 dev 或跑 `npm run images`，否则变体是旧的。
`public/images/opt/` 与 `src/data/image-manifest.json` 都是生成产物，已忽略。

私有文章（不推送、只本机预览）：

```powershell
npm run private-post -- hide poem      # 移到 content/posts/private/
npm run private-post -- list
npm run private-post -- restore poem
```

私有图片放 `public/images/private/`。生产构建不含私有内容。

## 部署

`npm run deploy` 读 `.deploy.env`，打包 `dist/` 流式上传，远端解包到 `/var/www/axolotl-king`。
构建前后会临时移出私有内容。服务器侧配置见 `deploy/README.md`。
`.github/workflows/deploy.yml` 是 GitHub Pages 的备份路径。

## 提交约定

```text
<type>: <英文简短描述>

<中文详细描述>
```

type：feat / fix / refactor / style / docs / chore。
不提交 `dist/`、`node_modules/`、`.shots/`、`work-docs/`。推送前 `npm run build` 要通过。

## 已知坑

- **`Buffer is not defined`** —— `vite-plugin-node-polyfills` 已注入。
- **新图 404** —— 变体是构建期产物，重启 dev 或 `npm run images`。
- **手机看到旧页面** —— Service Worker 缓存，等更新提示或手动刷新。
- **`image-manifest.json` 缺失导致 tsc 报错** —— 先 `npm run images`。
