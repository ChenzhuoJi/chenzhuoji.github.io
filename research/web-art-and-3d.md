# 网页矢量艺术与 3D 能力调研

> 目标：为个人博客（React + Vite + PWA，平涂 + 黑描边 + 手绘风）评估三条路线：
> **LLM 生成 SVG**、**2D 角色动画**、**网页 3D**。
>
> 调研日期：2026-11-08。体积数据来自 Bundlephobia 的 min+gzip 估算，实际打包会因 tree-shaking、代码分割和资源而异。

---

## 0. 结论先行

1. **头像（104–148px）不适合 3D。** 正确工具是 SVG + 轻量动效；3D 在这个尺寸上既贵又看不出好处。
2. **3D 可以做成独立 lab 或首页彩蛋，但不要直接上首页。** 必须低多边形 / toon shading，懒加载，并提供静态回退。
3. **最值得投资的能力不是“某个模型”，而是“渲染 → 批注 → 迭代”的 SVG 工作流。** 模型负责构图和改稿，人负责审美判断。
4. **3D 的真实成本在资产、性能、回退和风格统一，不在写几行 Three.js。**
5. 现阶段推荐路线：**SVG（手写 + 代码生成 + CSS/Rive 动效）→ 稳定后再做 3D spike。**

---

## 1. 三条技术线，不要混为一谈

| 线 | 本质 | 典型工具 | 对博客的意义 |
| --- | --- | --- | --- |
| LLM 生成 SVG | 让模型写矢量代码 | ChatGPT / Claude / Gemini / DeepSeek，StarVector 等 | 快速产出插画、图标、图表 |
| 2D 角色动画 | 让矢量角色动起来 | CSS、SVG、GSAP、Lottie、Rive | 头像、加载态、空状态 |
| 网页 3D | 在浏览器里实时渲染三维 | Three.js、R3F、Spline、model-viewer、Babylon | 首页 hero、交互装置、产品展示 |

你看到的“炫酷 demo”大多是第三条；头像属于第一条 + 第二条。

---

## 2. LLM 生成 SVG

### 2.1 研究现状

- **StarVector**（CVPR 2025）：把 SVG 生成当成代码生成任务，用 VLM 做 image-to-SVG / text-to-SVG，配套 **SVG-Stack**（约 210 万样本）和 **SVG-Bench**。
  - 重要限制：官方明确说它**不适用于自然图像和插画**，强项是图标、logo、技术图表。
- **SVGEval**（ECCV 2026）：一个“以渲染结果为准”的评估框架。结论很关键：模型在**语义对齐和美观度**上表现较好，但在**几何与版式判断**上明显偏弱。
- **LLM4SVG**、**OmniSVG**：让 LLM 理解和生成复杂 SVG 的框架/模型，偏研究。
- **实践基准**：Tom Gally 在 2025 年 11 月用 30 个创意 prompt 跑了 9 个前沿模型；Simon Willison 也有著名的“鹈鹕骑自行车”SVG 基准。
  - 观察：Claude Sonnet/Opus、Gemini 3 Pro 领先；DeepSeek、GLM 是开源里最强的梯队。
  - 但这类基准测的是“能不能认出画的是什么”，不是“有没有设计感”。

### 2.2 能力边界

| 模型擅长 | 模型不擅长 |
| --- | --- |
| 扁平图标、几何构图、图表、版式 | 有机曲线、比例、透视 |
| 按明确反馈逐轮修改 | 没有渲染就“看不见”自己的问题 |
| 用代码生成重复结构（羽丝、鳞片、波纹） | 多视角一致性、复杂光影 |
| 输出可读、可维护的 SVG | 一次成型；通常要 3–8 轮 |

**关键结论**：模型不是“画师”，更像“一个需要看稿子的执行者”。你不给它渲染结果，它就会在代码层面自洽、在视觉层面翻车。

### 2.3 值得建设的工作流

```
参考图 / 情绪板
      ↓
生成 SVG（模型）
      ↓
真实渲染（148 / 320 / 1024 三个尺寸）
      ↓
截图 + 并排对比 + 指出问题
      ↓
修改（模型或人手）
      ↓
SVGO 压缩 → 视觉回归 → 入库
```

几个提高成功率的技巧：

1. **先分解再画**：头、鳃、身体、水、气泡分开生成，最后组合。一次性画整张图最容易崩。
2. **重复结构用代码生成**：鳃丝、鳞片、波纹这类东西，用脚本算坐标比让模型手写 100 条 path 更稳。
3. **给参考图**：image-to-SVG 或“照着这张图的解剖结构画”比纯文字描述强很多。
4. **固定画布和配色**：`viewBox`、色板、描边宽度先定死，模型只负责形状。
5. **多尺寸验收**：148px 看不清的细节就是无效细节。
6. **SVGO + 视觉回归**：压缩后重新截图，防止优化破坏形状。

### 2.4 工具

| 工具 | 作用 | 体积 |
| --- | --- | --- |
| Rough.js | 手绘抖动线条，SVG/Canvas | 约 9KB gzip |
| SVGO | 压缩、清理 SVG | 构建期工具 |
| GSAP / Motion | 时间轴、缓动、交互 | 按需 |
| Playwright | 批量渲染、截图、视觉对比 | 开发期工具 |
| Lottie / Rive | 角色动画（见下一节） | 77 / 86KB gzip |

### 2.5 案例复盘：美西螈头像

| 版本 | 做法 | 结果 |
| --- | --- | --- |
| v1 | 平涂色块，无描边、无场景 | “太简单” |
| v2 | 粗主枝 + 少量分叉的鳃 | “像树枝” |
| v3 | 细主轴 + 7 组弯曲羽丝（脚本生成）+ 水填满 + 蹼状手脚 | 接近参考图 |

**教训**：

- 鳃的问题不是“画得不够多”，而是**建模方式错了**：用粗 stroke 当鳃，天然像树枝。
- 换成“细轴 + 大量短羽丝”之后，同样的配色立刻像鳃。
- 水填满整个圆，是**气质问题**，不是细节问题。
- 每一轮都必须渲染出来看；只看代码会自我感觉良好。

### 2.6 成本与风险

- **时间**：一张中等复杂度的插画，3–8 轮，约 0.5–2 小时（含渲染和调整）。
- **风险**：模型会“自信地画错”；复杂透视和多视角一致性仍然弱；版权/训练数据不透明。
- **适合**：图标、插画、图表、装饰、角色三视图。
- **不适合**：写实人像、复杂机械、需要严格品牌规范的系统。

---

## 3. 2D 角色动画

### 3.1 方案对比

| 方案 | 交互能力 | 制作方式 | 运行时 | 适合 |
| --- | --- | --- | --- | --- |
| CSS / SVG 动画 | 中 | 手写 | 0 | 简单循环、眨眼、漂浮 |
| GSAP / Motion | 强 | 手写时间轴 | 小 | 复杂编排、滚动触发 |
| Lottie | 弱 | After Effects / Bodymovin | 约 77KB gzip | 线性动画、图标、加载态 |
| Rive | 强（状态机） | Rive 编辑器 | 约 86KB gzip | 交互角色、游戏化 UI |

### 3.2 性能数据

Callstack 在 2023 年用同一段动画做过 React Native 对比（Sony Xperia Z3）：

- Rive 约 **60 FPS**，Lottie 约 **17 FPS**
- 同一个动画文件：Rive 约 **2KB**，Lottie 约 **24KB**（Rive CEO 的对比数据）

注意：这是 2023 年的移动端 RN 数据，Web 端会不同；但“Rive 更适合交互、Lottie 更适合线性播放”这个结论仍然成立。

### 3.3 建议

- **头像**：CSS/SVG 动画足够（眨眼、鳃摆、漂浮、气泡），零运行时。
- **需要状态机**（点一下换表情、跟随鼠标）：Rive。
- **有 AE 动画师 / 现成 Lottie 资源**：Lottie。
- 不建议为了一个头像引入 Rive；运行时和编辑成本不划算。

---

## 4. 网页 3D

### 4.1 技术栈地图

| 方案 | 定位 | 体积（min+gzip） | 适合 | 风险 |
| --- | --- | --- | --- | --- |
| Three.js | 底层 3D 库 | 约 186KB | 完全自定义 | 需要自己搭 |
| React Three Fiber | Three.js 的 React 渲染器 | 约 58KB（+ Three.js） | React 项目、组件化场景 | 需要理解 React 渲染 |
| Spline | 浏览器 3D 设计工具 + 运行时 | 约 281KB JS，另加可选 WASM | 快速做营销场景 | 运行时重、控制粒度粗 |
| model-viewer | Google 的 GLB/AR 组件 | 约 73KB（+ Three.js） | 展示现成模型 | 需要模型资产 |
| Babylon.js | 完整 3D 引擎 | 更重 | 游戏、大场景 | 对博客偏重 |
| WebGPU | 新一代图形 API | 取决于实现 | 高性能场景 | 兼容性、复杂度 |

补充：

- **WebGPU**：Three.js r165+ 有实验性 WebGPU renderer；截至 2026 年初，R3F 还没有完全支持。WebGL2 覆盖绝大多数浏览器，短期不是必选项。
- **Gaussian Splatting**：适合写实场景/扫描，但资产大、管线复杂，不建议博客起步就用。
- **text-to-3D**：Meshy、Tripo、Rodin、Hunyuan3D、TRELLIS.2 等，几十秒生成 GLB；适合道具和场景，拓扑、绑定、风格一致性通常要人工修。

### 4.2 体积与性能的真实影响

- Three.js + R3F 合计约 **243KB gzip**；对一个已经 1.2MB 的 SPA 来说不算致命，但**不能放进首屏同步包**。
- Spline 的 281KB 只是 JS 主包，物理、布尔、倒角等 WASM 还会额外加载，实际可能超过 1MB。
- 3D 的主要成本还有：模型/贴图体积、移动端 GPU 发热、首帧时间、没有 WebGL 时的回退。
- 正确做法：`React.lazy` + 独立 chunk + 进入视口再加载 + 静态海报图回退。

### 4.3 资产生产

| 方式 | 优点 | 缺点 |
| --- | --- | --- |
| 手工建模（Blender） | 可控、拓扑干净 | 学习成本高 |
| text-to-3D（Meshy/Tripo） | 快、适合道具 | 拓扑/绑定/风格不稳定 |
| 低多边形 + toon shading | 和手绘风最搭、性能好 | 需要美术判断 |
| Gaussian Splatting | 写实 | 资产大、管线复杂 |

### 4.4 和博客风格的匹配

站点是**平涂、黑描边、硬阴影、手绘笔触**。写实 3D 会直接打架。可行的方向：

1. **低多边形 + toon shading**：保留块面感，和插画同一套配色。
2. **黏土/纸片质感**：柔和但仍有手作感。
3. **2.5D**：多层 SVG/图片做视差，成本最低，效果接近“伪 3D”。
4. **3D 只做局部**：比如头像框里的一小缸水，而不是整页。

### 4.5 风险清单

- 移动端帧率和发热
- 首屏体积与 PWA 缓存
- 无 WebGL / 低端设备的回退
- 暗色模式与 `prefers-reduced-motion`
- 可访问性（键盘、屏幕阅读器、焦点）
- SEO（3D 内容对爬虫不可见）
- 维护成本（模型、材质、光照、相机）

---

## 5. 决策矩阵

以“博客头像 + 首页 hero”为目标，按 1–5 分主观评估：

| 方案 | 视觉上限 | 体积成本 | 移动端 | 风格匹配 | 交互性 | 维护成本 | 综合 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SVG + CSS | 4 | 5 | 5 | 5 | 3 | 5 | **4.5** |
| SVG + Rive | 5 | 4 | 4 | 4 | 5 | 3 | 4.2 |
| Lottie | 4 | 4 | 4 | 4 | 2 | 4 | 3.7 |
| R3F 低多边形 | 5 | 2 | 3 | 3 | 5 | 2 | 3.3 |
| Spline | 4 | 1 | 2 | 2 | 4 | 3 | 2.7 |
| model-viewer | 3 | 3 | 4 | 2 | 2 | 4 | 3.0 |

> 分数不是绝对结论，只是把“体积/性能/风格”放回决策里。头像场景下 SVG 明显最优；首页 hero 可以单独评估 3D。

---

## 6. 实验计划

| # | 实验 | 时间 | 产出 | 成功标准 |
| --- | --- | --- | --- | --- |
| 1 | SVG 渲染回环 | 0.5 天 | 批量渲染 + 截图 + 并排对比的小工具 | 3 个 prompt，5 轮内达到可发布 |
| 2 | 手绘 SVG + 动效 | 1 天 | Rough.js + 生成式羽丝 + 时间轴 | 148px 可读，< 20KB |
| 3 | Rive vs Lottie | 1 天 | 5 秒眨眼/游动循环 | 手机 60fps，< 150KB |
| 4 | R3F 低多边形水缸 | 1–2 天 | 可旋转/漂浮的 axolotl | 中端手机 30fps+，有静态回退 |
| 5 | text-to-3D 试水 | 0.5 天 | Meshy/Tripo → GLB → model-viewer | 判断资产质量是否够用 |

每个实验都记录：**视觉上限、体积、移动端表现、制作时间、和站点风格的匹配度**。

---

## 7. 推荐路线

**头像**

- 继续用 SVG，不上 3D。
- 用“细轴 + 代码生成羽丝”的方式重做鳃；手脚用填充路径而不是 stroke。
- 动效用 CSS/SVG；需要交互再考虑 Rive。
- 目标：< 20KB，148px 可读，暗色不违和。

**首页**

- 先不做 3D。
- 如果要做，单独开 `/lab` 路由，低多边形 + toon shading，`React.lazy` 加载，静态海报回退。
- 通过移动端帧率和体积验收后，再考虑放进首页。

**能力建设**

- 先建“渲染回环”，再谈模型选择。
- 把重复结构交给代码，把审美判断留给人。
- 每次改动都做 148 / 320 / 1024 三个尺寸的截图对比。

---

## 8. 参考资料

**SVG 生成**

- StarVector（CVPR 2025）：<https://starvector.github.io/starvector/>
- SVG-Bench：<https://huggingface.co/collections/starvector/starvector-svg-datasets-svg-bench-67811204a76475be4dd66d09>
- SVGEval（ECCV 2026）：<https://arxiv.org/abs/2608.01977>
- LLM4SVG：<https://github.com/ximinng/LLM4SVG>
- Tom Gally 的 30 prompt 对比：<https://gally.net/temp/20251107pelican-alternatives/index.html>
- Simon Willison 的 SVG 基准：<https://simonwillison.net/2025/Nov/25/llm-svg-generation-benchmark/>

**2D 动画**

- Rive vs Lottie（Callstack）：<https://www.callstack.com/blog/lottie-vs-rive-optimizing-mobile-app-animation>
- Rive 官方对比：<https://rive.app/blog/rive-as-a-lottie-alternative>
- Lottie：<https://airbnb.io/lottie/>

**3D**

- Three.js：<https://threejs.org/>
- React Three Fiber：<https://docs.pmnd.rs/react-three-fiber>
- Spline：<https://spline.design/>
- model-viewer：<https://modelviewer.dev/>
- Babylon.js：<https://www.babylonjs.com/>
- Meshy：<https://www.meshy.ai/>
- Tripo：<https://www.tripo3d.ai/>

**体积数据**

- Bundlephobia：<https://bundlephobia.com/>
- 本报告数字：three 0.187.0 / @react-three/fiber 9.8.2 / @splinetool/runtime 2.0.151 / @google/model-viewer 4.4.0 / @rive-app/canvas 2.49.4 / lottie-web 5.13.0 / roughjs 4.6.6

**手绘风**

- Rough.js：<https://roughjs.com/>
- SVGO：<https://github.com/svg/svgo>
