# 3D V-NAND 闪存工作原理 · 交互图解

使用 Three.js 构建的交互式单页图解，分 7 步介绍 3D V-NAND 的结构、堆叠、单元剖面、写入、读取、擦除，以及 SLC / MLC / TLC / QLC 存储。

## 运行方式

**开发环境要求：** Node.js（推荐 20+）与 npm；首次安装依赖需要联网（该仓库保留 package-lock.json，不包含 node_modules；可用 npm ci 按锁文件安装）。

```powershell
npm.cmd install
npm.cmd run build
```

生成文件：`dist/vnand_explainer.html`。可双击用浏览器打开。已在构建时内联 Three.js、应用代码、Tailwind CSS，生成的 HTML 不再引用外部 JS/CSS；因此构建后可以断网使用（浏览器仍需支持 WebGL）。

如使用 Git Bash、macOS 或 Linux，也可以运行 `./build.sh`。

```powershell
npm.cmd test
```

这个测试执行静态检查，不等同于实际浏览器交互验收。建议使用 Chrome / Edge 重点检查 7 个章节、鼠标旋转缩放、读写/擦除动画、触控交互及移动端布局。

GitHub Pages 发布后，[打开站点首页](https://youngstack.github.io/3d-vnand-explainer/)即可直接进入交互演示，无需下载或安装。也可[直接打开演示页](https://youngstack.github.io/3d-vnand-explainer/dist/vnand_explainer.html)。

## 项目结构

- `src/template.html`：原始 HTML 界面模板。
- `src/main.js`：原始 Three.js 场景和交互逻辑。
- `scripts/build.cjs`：跨平台离线 HTML 构建脚本。
- `scripts/verify.cjs`：静态检查。
- `build.sh`：Linux / macOS / Git Bash 快捷入口。
- `publish-github.ps1`：Windows PowerShell 创建公共 GitHub 仓库并推送的引导脚本。
- `dist/vnand_explainer.html`：构建产物（此文件可以单独分发）。

## GitHub 发布

现有仓库使用 **Settings → Pages → Deploy from a branch → `main` → `/(root)`**。根目录的 `index.html` 会自动打开构建后的演示页；更新演示时请同时提交源码和 `dist/vnand_explainer.html`。

首次创建仓库时：

在 Windows PowerShell 中安装并登录 GitHub CLI（`gh auth login`），确认目标仓库尚不存在，然后运行：

```powershell
.\publish-github.ps1
```

脚本只允许向 `Youngstack/3d-vnand-explainer` 新建仓库发布，发布前要求键入完整确认语句。**公共仓库意味着源代码和构建结果会被所有人看到。**
