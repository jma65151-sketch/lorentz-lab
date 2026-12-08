# 洛伦兹工坊（Lorentz Lab）

带电粒子在电磁场中运动的可调参数仿真：回旋、E×B 漂移、直线加速、摆线等预设，
可调 Ex / Ey / Bz、初速、质量、模拟倍速，支持点击投放正/负粒子。

本仓库是这个网页应用的 Android APK 打包工程：

- `spa/` — 应用本体：最小 Vite + React 19 + Tailwind v4 单页应用，核心组件是
  `src/components/em-lab.tsx`（Boris 算法推进粒子，Canvas 绘制）。
- `shell/` — 安卓壳：单个 `MainActivity`，用 WebView 加载打包进 assets 的静态页面，
  全屏沉浸、深色背景，纯离线运行。包名 `com.majx.lorentzlab`。

## 构建 APK

1. 构建前端：`cd spa && npm install && npm run build`，产物在 `spa/dist/`。
   打包时把 dist 做成单文件内联版 `index.html`（JS/CSS 内联）放进
   `shell/assets/www/`。注意：不要用外链 `<script type="module">` 从
   `file://` 加载，Android WebView 会因 CORS 拦截导致黑屏。
2. 工具链：JDK 17 + Android SDK platform 34 / build-tools 34。
3. 手工流水线：`aapt2 compile/link`（带 `-A assets`）→ `javac -encoding UTF-8`
   → `d8` → 把 `classes.dex` 塞进 apk → `zipalign` → `apksigner sign`。
4. 当前发布版：v1.2（versionCode 3），debug 签名，可直接覆盖安装；
   正式上架需换正式签名。

## 安装

Android 8.0（API 26）以上。APK 为二进制文件，未随源码放在仓库里，
可在 Releases 中发布/下载（将 apk 作为 release 附件上传即可）。
