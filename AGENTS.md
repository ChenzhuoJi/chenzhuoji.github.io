# AGENTS.md

Axolotl King —— React + Vite + TypeScript 的极简博客。只在 Windows（PowerShell）上开发。

## 设计原则

**极简（minimal）**：黑白灰、图标优先、默认答案是"不加"。新增元素必须替换掉什么，
或服务某条已有原则；创意花在交互上，不做装饰性 UI。细节见 `design/PRINCIPLES.md`，
版式基准是 `design/minimal/index.html`。

例外：`/` 首页的正文是 90 年代个人主页，样式只写在 `src/retro.css`、只挂在 `.retro` 下；
页眉/页脚/主题与站内共用（在 BaseLayout 里），不再单独套一层白底。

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
├── data/                # site.ts（站名/社交）、projects.ts（项目）
├── hooks/               # useTheme / usePosts / useSearch
├── utils/               # posts.ts（读 content/posts/*.md）、cjkSpacing.ts
├── components/          # 14 个小部件，图标统一走 Icon.tsx
├── pages/               # Home / AllPosts / Post / Projects / NotFound / Landing
└── layouts/BaseLayout.tsx
```

路由：`/`、`/posts`、`/posts/:slug`、`/projects`、`/projects/:slug`、`/landing`（旧落地页，懒加载）、`*`。
站点只有两块内容：文章（Markdown）与项目（`src/data/projects.ts`）。没有照片栏目，
图片只出现在文章正文和项目样张里。页眉只放站名 / 搜索 / 主题，不设主导航——首页左栏是唯一入口。

文章分类只靠时间与标题——没有标签、门类、栏目、系列。

## 加一个项目

`src/data/projects.ts` 里的数组加一项即可，页面不用改：

```ts
{
  slug: 'axolotl-king',      // 唯一标识，详情页地址 /projects/axolotl-king
  name: 'Axolotl King',
  year: 2026,                // 列表里最左那列
  sample: '/images/original/x.png',  // 可省略；详情页的样张
  files: [                   // 可省略；详情页底部的下载链接
    { name: 'x.typ', href: '/files/x.typ' },
  ],
  order: 1,                  // 可省略；越小越靠前
}
```

文件放 `public/files/`（构建原样进 `dist`，不走图片优化）。样张放
`public/images/original/` 后跑 `npm run images`，渲染时会换成 WebP 变体。
样张点击跳到 `files` 的第一个文件。现有例子：`typst-note-template`——Typst
笔记模板，`.typ`/`.pdf` 在 `public/files/note-template.*`，样张由
`typst compile --root . --format png --pages 1 --ppi 192 ...` 生成。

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
  <img src="/images/original/teamwork.png" alt="">
</div>
```

新图放进 `public/images/original/` 后要重启 dev 或跑 `npm run images`，否则变体是旧的。
`public/images/opt/` 与 `src/data/image-manifest.json` 都是生成产物，已忽略。

私有文章（不推送、任何环境都不展示）：

```powershell
npm run private-post -- hide poem      # 移到 content/posts/private/
npm run private-post -- list
npm run private-post -- restore poem
```

私有文章连 `npm run dev` 也不加载——localhost 与线上是同一份公开内容，
它们只是留在磁盘上的存档（`src/utils/posts.ts` 只 glob `content/posts/*.md`）。
私有图片放 `public/images/private/`，同样不进构建。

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
