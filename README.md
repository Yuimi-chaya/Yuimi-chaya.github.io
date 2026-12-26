<h1 align="center">Yuimi Lab</h1>

<p align="center">
  喝益胃用 Astro 搭的个人博客。写开发笔记，聊动画，偶尔把一个按钮做成一整关游戏。
</p>

<p align="center">
  <a href="https://yuimi-chaya.github.io/"><b>进站</b></a> ✦
  <a href="https://yuimi-chaya.github.io/blog/">文章</a> ✦
  <a href="https://yuimi-chaya.github.io/projects/">作品</a> ✦
  <a href="https://yuimi-chaya.github.io/games/">游戏</a> ✦
  <a href="https://yuimi-chaya.github.io/about/">关于我</a>
</p>

<p align="center">
  <a href="https://yuimi-chaya.github.io/blog/from-hexo-to-yuimi-lab/"><img src="./docs/readme/room.svg" width="832" alt="我希望它更像一个能被慢慢翻的房间。点开阅读《从 Hexo 小站到 Yuimi Lab》" /></a>
</p>

<h2 align="center">01　Kisara</h2>

<p align="center">
  点一下 <b>AUTO</b>，给木更四秒钟。想看清锁链碎掉的那一帧，试着往回滚。
</p>

<p align="center">
  <a href="https://yuimi-chaya.github.io/"><img src="./docs/readme/kisara.webp" width="832" alt="Kisara 首页实录，标题染红、锁链破碎，木更登场" /></a>
</p>

<p align="center">
  <a href="https://yuimi-chaya.github.io/about/"><img src="./docs/readme/profile.webp" width="48%" alt="个人档案从 PROFILE 翻到 TECH 和 ANIME" /></a>
  <a href="https://yuimi-chaya.github.io/games/"><img src="./docs/readme/festival.webp" width="48%" alt="游戏选幕，从心动编译中切换到许愿式编程与贝隆夜奏" /></a>
</p>

<p align="center">
  <a href="https://yuimi-chaya.github.io/about/"><b>ME</b> · 个人档案</a>　　
  <a href="https://yuimi-chaya.github.io/games/"><b>GAME</b> · 许愿式编程</a>
</p>

<p align="center">
  还有个小挑战，去 <a href="https://yuimi-chaya.github.io/projects/">WORKS</a> 看看，到底是 CI 先红，还是硬盘先满？
</p>

<h2 align="center">02　Fuyukawa Kagari</h2>

<p align="center">
  想慢慢读就来翻手账。打开 Yuimi Radio，挑首歌，再从时间线里选一天。
</p>

<p align="center">
  <a href="https://yuimi-chaya.github.io/themes/fuyukawa-kagari/"><img src="./docs/readme/kagari.webp" width="704" alt="冬川手账首页实录，从封面向下翻到文章与个人资料" /></a>
</p>

<p align="center">
  <a href="https://yuimi-chaya.github.io/themes/fuyukawa-kagari/">打开手账</a> ·
  <a href="https://yuimi-chaya.github.io/themes/fuyukawa-kagari/blog/">时间线</a> ·
  <a href="https://yuimi-chaya.github.io/themes/blank/">极简主题  Blank</a>
</p>

---

## 在本地运行

用 Node.js 24 和 npm，在仓库根目录运行以下命令。

```bash
npm ci
npm run dev
```

打开终端给出的地址。默认首页是 Kisara，另外两套主题分别位于 `/themes/fuyukawa-kagari/` 和 `/themes/blank/`。仓库的 [.npmrc](.npmrc) 默认使用 npmmirror。

<details>
<summary><b>写文章与添加封面</b></summary>

在 `src/content/blog/` 下新建 `.md` 或 `.mdx` 文件即可。最小 frontmatter 如下：

```md
---
title: "文章标题"
description: "一句话摘要"
pubDate: 2026-08-18
tags: ["Astro", "Dev"]
category: "tech"
---

正文内容。
```

可选字段包括 `seoTitle`、`seoDescription`、`seoKeywords`、`updatedDate`、`cover` 与 `draft`。其中 `category` 可使用 `tech`、`anime` 或 `life`；`draft: true` 的文章不会进入正式文章列表。

完整封面放在 `public/blog-covers/`。已有封面更新后运行 `npm run prepare:covers`。新增封面需要显式加入清单，例如下一张图叫 `cover-38.webp` 时运行

```bash
npm run prepare:covers -- --include=cover-38.webp
```

把原图、生成的 `public/blog-covers/responsive/` 文件和 [封面清单](src/core/content/responsive-covers.json) 一起提交。缩略图只保留尺寸和体积都小于原图的候选，文章分享仍用原图。构建时会自动更新清单内的图片。

</details>

<details>
<summary><b>改主题与查找源码</b></summary>

三套主题共用 [文章目录](src/content/blog/) 和 [字段定义](src/content.config.ts)，各自渲染页面。主题切换时整页跳转，避免上一套主题的样式和事件监听留在下一页。

- [Kisara](src/themes/kisara/) 负责根路由。想拆开首页演出，可以从 [HomePage.astro](src/themes/kisara/pages/HomePage.astro) 和 [镜头时长](src/themes/kisara/lib/gateAutoplay.ts) 看起。
- [Fuyukawa Kagari](src/themes/fuyukawa-kagari/) 包含手账布局、文章归档和独立播放器。
- [Blank](src/themes/blank/) 适合从最少的布局开始写自己的主题。注册和路由逻辑在 [src/core/](src/core/)，站点资料在 [site.ts](src/lib/site.ts)。

改动交互后，请检查桌面与触屏操作、减少动态效果设置，以及离开页面后音乐和动画是否按预期停止或续播。

</details>

<details>
<summary><b>测试、构建与部署</b></summary>

```bash
npm test
npm run build
npm run preview
```

构建产物位于 `dist/`。GitHub Pages 工作流位于 `.github/workflows/deploy.yml`：推送到 `main` 或手动触发后，工作流会使用 Node.js 24 执行 `npm ci`、`npm run build`，并部署 `dist/`。

站点地址和静态输出配置可在 `astro.config.mjs` 中调整。若将站点发布到普通项目页而不是 `<username>.github.io` 仓库，请同步检查 Astro 的 `base` 配置和静态资源路径。

构建会生成 Pagefind 搜索索引，按 [媒体清单](scripts/lib/media-publish-policy.mjs) 从 `dist/` 排除旧素材，并检查模块和性能预算。原件留在 `public/`，动态拼接的资源路径仍需在预览里核对。

</details>

---

## 许可证与素材

本仓库按内容类型分别授权，不能将代码许可证理解为全部素材的使用许可：

| 内容 | 许可范围 |
| --- | --- |
| 维护者有权授权的原创代码、主题样式、脚本、测试、配置和技术文档 | [MIT](LICENSE)，允许商业使用、修改和分发，须保留版权与许可声明 |
| `src/content/blog/` 中维护者有权授权的原创文章文字及其网站发布版本 | [CC BY-NC-SA 4.0](CONTENT_LICENSE.md)，署名、非商业性使用、分享改编时遵守相同方式共享条件 |
| 文章中的原创软件代码示例 | MIT，除非另有声明；第三方代码遵循原许可 |
| 图片、截图、插画、音视频、字体、角色美术及其他媒体 | 不自动适用上述许可，详见 [第三方素材说明](THIRD_PARTY_ASSETS.md) |

复用主题前，请替换未取得使用许可的素材，或独立取得相应授权。维护者不声称拥有第三方作品的版权，也不能通过本仓库许可证代其授权；素材可下载不等于可以自由转载或商用。第三方依赖与资源已有的许可和署名要求继续有效。

---

<p align="center"><a href="https://yuimi-chaya.github.io/">回到 Yuimi Lab</a>　✦　<a href="https://yuimi-chaya.github.io/friends/">去朋友家串门</a></p>
