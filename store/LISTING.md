# Chrome Web Store 上架资料 / Store listing

提交时直接从这里复制。上架前先把 `PRIVACY.md` 发布到一个公开 URL（仓库里的文件用 `https://github.com/cyamz/ai-quota-hub/blob/main/PRIVACY.md` 即可），填进 Dashboard 的隐私政策字段。

## 名称 / Name

```
AI Quota Bridge
```

## 简短描述 / Short description（≤132 字符）

**zh-CN**
```
用你浏览器里现成的登录态读取 Gemini App 用量、Colab 计算单元、Flow 积分和 Google One 存储，推给本机的 AI Quota 桌面小组件。只读。
```

**en**
```
Reads your Gemini App usage, Colab compute units, Flow credits and Google One storage with the login already in your browser and feeds the local AI Quota desktop widget. Read-only.
```

## 详细描述 / Detailed description

**zh-CN**

```
AI Quota Bridge 是开源桌面小组件 AI Quota（github.com/cyamz/ai-quota-hub）的浏览器端伴侣。

它用你 Chrome 里已经登录的 Google 账号读取四项 AI 服务的额度，推送给本机运行的小组件显示在桌面上：
• Gemini App 用量（5 小时 / 周上限）
• Google Colab 计算单元余额
• Google Flow 积分
• Google One 存储用量

特点
• 不用重新登录：复用浏览器里现成的登录态，cookie 不离开浏览器。
• 只读：只调用查询额度的接口，不改任何账号数据。
• 按需同步（默认）：你自己开着 Gemini / Flow 时顺手读一次；没开就显示上次的数据；在小组件里点刷新才会临时开一个标签页读完即关。想完全自动可在弹窗里勾选「保持后台标签页」。
• 不收集任何数据：没有统计、没有上报、没有远程代码。数据只发到本机 127.0.0.1。

这是扩展端的全部工作；显示、解析、桌面玻璃效果都在小组件里，小组件需单独下载（见项目主页）。
```

**en**

```
AI Quota Bridge is the browser companion of the open-source desktop widget AI Quota (github.com/cyamz/ai-quota-hub).

It reads four AI-service quotas with the Google account already signed in to your Chrome and hands them to the widget running on your machine:
• Gemini App usage (5-hour / weekly limits)
• Google Colab compute-unit balance
• Google Flow credits
• Google One storage usage

Highlights
• No new login: it reuses the session already in your browser; cookies never leave the browser.
• Read-only: it only calls quota-query endpoints and never changes anything in your account.
• On demand by default: it reads in passing while you have Gemini / Flow open, keeps the last data otherwise, and only opens a short-lived tab when you hit refresh in the widget. Tick "Keep background tabs" in the popup for fully automatic sync.
• Collects nothing: no analytics, no telemetry, no remote code. Data goes only to 127.0.0.1 on your machine.

That is the whole job of the extension; display, parsing and the glass effect live in the widget, which is downloaded separately (see the project page).
```

## 类别 / Category

生产力 / Productivity

## 图形素材 / Graphic assets

| 素材 | 尺寸 | 文件 |
| --- | --- | --- |
| 小图标 | 128×128 | `../extension/icons/128.png` |
| 商店图标 | 128×128 | 同上 |
| 至少 1 张截图 | 1280×800 或 640×400 | 待做：弹窗 + 小组件合成图（见下面「截图建议」） |
| 宣传平铺图（可选） | 440×280 | 可选，用小组件预览图裁切 |

## 截图建议

1. 小组件卡片（紧凑模式，显示 Gemini App / Colab / Flow / 存储）放在桌面上。
2. 小组件的「连接浏览器」向导（`docs/guide-zh.png`）。
3. 扩展弹窗（已连接状态 + 「保持后台标签页」开关）。

## 语言 / Locales

`zh-CN`（默认）、`en`。两种文案都在上面的字段里。

## 审核备注 / Notes for review

提交时填在「为审核人员提供关于此扩展程序的任何额外信息」里：

```
This extension is the browser companion of an open-source desktop widget (Apache-2.0, github.com/cyamz/ai-quota-hub). It reads the user's own Google AI quotas (Gemini App usage, Colab compute units, Flow credits, Google One storage) using the session already signed in to the browser and sends them ONLY to 127.0.0.1 (ports 47891-47895), where the local widget listens. Nothing is sent anywhere else; there is no analytics, telemetry, remote configuration or remotely hosted code.

Single purpose: surface the user's AI-service quotas in the local desktop widget.

Permission justifications:
- storage: remembers two boolean preferences (keep background tabs, colab needs tab path). Nothing else is stored.
- alarms: periodic sync (every 30 s in on-demand mode, or at the interval requested by the widget).
- Host permissions for gemini.google.com / colab.research.google.com / flow.google.com: the quota endpoints reject requests that do not originate from the site, so a small content script (extension/bridge.js) makes the same-origin request from a page on that site. The content script does NOT read page content; it only runs fixed fetch() calls in response to a message from the background worker. It does not modify headers or responses.
- Host permission for one.google.com: fetches the Google One storage page and extracts used/total bytes and the plan name.
- Host permissions for 127.0.0.1 / localhost: pushes data to the local widget.

Tabs: the extension does not request the "tabs" permission and does not read tab URLs or titles. It queries tabs only by the specific host patterns above (chrome.tabs.query with a URL filter) to find a page it can make same-origin requests from. It may create tabs in two cases only: (1) when the user clicks refresh in the widget while a site is not open, it opens one temporary background tab per site (loading a tiny URL such as robots.txt or favicon.ico), reads, and closes it within seconds; (2) if the user opts in via the "Keep background tabs" checkbox in the popup, it keeps one pinned background tab per site. This is disclosed in the popup and in the privacy policy.

Remote code: none. All code is in the package. The extension is fully functional without any developer server.
```

## 上架前检查清单

- [ ] `extension/manifest.json` 里 `version` 与 `package.json` 一致或独立递增
- [ ] `npm run pack:extension` 生成 `dist/ai-quota-bridge-<version>.zip`，上传这个 zip
- [ ] 隐私政策 URL 可公开访问
- [ ] 在 Dashboard 的隐私实践中如实勾选：**不收集**任何数据（本扩展不向开发者发送任何信息）
- [ ] 截图至少 1 张 1280×800
- [ ] 设置 `STORE_URL`（`lib/config.mjs`），发一版小组件，让「连接浏览器」向导显示商店入口
