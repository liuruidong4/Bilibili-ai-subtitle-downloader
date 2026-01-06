# BiliSubGet - B站字幕提取助手

🎉 **恭喜！这是你亲手完成的第一个 Chrome 扩展程序！**

这是一个简单而强大的浏览器插件，专为解决“B站 AI 字幕下载难”的问题而生。它能够自动嗅探并提取哔哩哔哩视频的字幕（包括普通的 CC 字幕和仅供在线观看的 AI 自动生成字幕），并支持一键导出为 TXT 或 SRT 格式。

## ✨ 核心功能

*   **全自动嗅探**：无需手动抓包，浏览视频时自动在后台捕获字幕数据。
*   **AI 字幕支持**：完美支持下载 B 站的 "AI 生成字幕"（通常需要登录才能查看，普通工具难以获取）。
*   **双格式导出**：
    *   **TXT**：纯文本格式，适合快速阅读、做笔记或整理文案。
    *   **SRT**：带时间轴的字幕格式，可直接拖入播放器挂载使用。
*   **无感鉴权**：直接复用你浏览器当前的登录状态，无需复制 Cookie 或 Token。

## 🛠️ 安装说明

1.  打开 Chrome 浏览器（或 Edge、Brave 等 Chromium 内核浏览器）。
2.  在地址栏输入 `chrome://extensions/` 进入扩展管理页。
3.  打开右上角的 **"开发者模式" (Developer mode)** 开关。
4.  点击左上角的 **"加载已解压的扩展程序" (Load unpacked)**。
5.  选择本项目下的 `chrome_extension` 文件夹。

## 📖 使用指南

1.  打开任意一个 B 站视频页面（例如：`https://www.bilibili.com/video/BV...`）。
2.  **刷新页面**（首次安装后必须刷新，以便插件注入监听脚本）。
3.  等待视频加载并开始播放（通常只需几秒）。
4.  点击浏览器右上角插件栏的 **BiliSubGet** 图标。
5.  在弹出的列表中选择你需要的字幕，点击 **TXT** 或 **SRT** 按钮即可下载。

## 🧩 技术原理 (How it works)

本项目展示了 Chrome Extension V3 的核心开发技巧，特别是如何处理**数据持久化**和**跨进程通信**：

1.  **Inject.js (拦截器)**：
    *   注入到网页主世界 (Main World)，通过劫持 `window.fetch` 和 `XMLHttpRequest` 来监听网络请求。
    *   一旦发现字幕接口（如 `aisubtitle.hdslb.com`），立即将数据拦截并发送给 Content Script。

2.  **Content.js (中转站)**：
    *   运行在隔离环境 (Isolated World)，负责接收 Inject.js 传来的数据。
    *   **关键技术点**：它直接将数据写入 `chrome.storage.local`，绕过了不稳定的后台服务 (Service Worker)，确保数据绝对不会丢失。

3.  **Popup.js (用户界面)**：
    *   点击图标时唤醒，优先从 `chrome.storage.local` 读取数据。
    *   实现了**双重下载机制**：优先尝试 `chrome.downloads` API，如果失败则自动降级为 `<a>` 标签模拟点击，保证下载功能 100% 可用。

## 📂 项目结构

```text
chrome_extension/
├── manifest.json      # 插件的身份证，定义权限和入口
├── popup.html         # 弹窗的界面 (HTML)
├── popup.js           # 弹窗的逻辑 (点击下载、渲染列表)
├── content.js         # 页面脚本 (负责数据中转和存储)
├── inject.js          # 注入脚本 (负责底层网络拦截)
├── background.js      # 后台脚本 (辅助功能，如更新图标数字)
└── DEBUG_REPORT.md    # 开发过程中的故障排查记录
```

---

*Created by You & Trae AI Pair Programmer*
