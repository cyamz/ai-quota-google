# AI Quota Bridge 隐私政策 / Privacy Policy

**适用扩展 / Extension:** AI Quota Bridge（Chrome 扩展，Manifest V3）
**生效日期 / Effective date:** 2027-01-02

本扩展是开源项目 [ai-quota-hub](https://github.com/cyamz/ai-quota-hub)（Apache-2.0）的一部分。全部源码公开，本文所述行为都可以在源码里核对：`extension/sw.js`（后台）、`extension/bridge.js`（注入到三个站点页面的内容脚本）。

This extension is part of the open-source project [ai-quota-hub](https://github.com/cyamz/ai-quota-hub) (Apache-2.0). Everything described here can be verified in the source: `extension/sw.js` (background service worker) and `extension/bridge.js` (content script injected into three sites).

---

## 中文

### 扩展做什么

读取你在浏览器里**已经登录**的几个 Google AI 服务的额度信息，推送给**本机**运行的 AI Quota 桌面小组件（`http://127.0.0.1:47891`）显示。只读，不修改任何账号数据。

### 读哪些数据、怎么读

| 数据 | 来源 | 方式 |
| --- | --- | --- |
| Gemini App 用量（5 小时 / 周上限） | `gemini.google.com` 的用量接口 | 在 gemini.google.com 自己的页面里发同源请求（页面里的内容脚本执行） |
| Colab 计算单元余额 | `colab.research.google.com/tun/m/ccu-info` | 扩展后台直接请求；被拒时借 colab 自己的页面发同源请求 |
| Flow 积分 | `flow.google.com` 的 batchexecute 接口 | 在 flow.google.com 自己的页面里发同源请求 |
| Google One 存储用量 | `one.google.com/storage` 页面 | 扩展后台直接请求页面，只从源码里解析出已用 / 总量字节数和套餐名 |

**不读取的内容：** 不读 cookie 文件、不读浏览历史、不读密码、不读任何页面上的个人内容、不读邮件 / 云盘文件、不访问任何与上述四个额度接口无关的地址。

### 数据去向

- 额度数据只 POST 到本机 `127.0.0.1`（端口 47891–47895），由本机的 AI Quota 小组件接收和解析。
- **不向开发者或任何第三方服务器发送任何数据。** 扩展里没有任何分析 / 统计 / 崩溃上报 SDK，没有远程配置，不加载远程代码。
- 推给小组件的内容：接口响应文本（Gemini / Colab / Flow），以及存储页解析出的数字和套餐名。响应文本里只有额度 / 套餐信息，不含个人身份信息。

### 存储在浏览器里的设置

`chrome.storage.local` 里只有两个布尔值：「保持后台标签页」模式和「Colab 需要走标签页」的提示。没有任何账号 / 个人数据。

### 权限用途

| 权限 | 用途 |
| --- | --- |
| `storage` | 记住上面两个开关 |
| `alarms` | 每 30 秒（按需模式）或按小组件给的间隔检查一次是否该同步 |
| 主机权限 `gemini.google.com` / `colab.research.google.com` / `flow.google.com` | 在这些站点自己的页面里发同源请求读额度（接口要求请求来自站点页面） |
| 主机权限 `one.google.com` | 读 Google One 存储页 |
| 主机权限 `127.0.0.1` / `localhost` | 把数据推给本机小组件 |

**不使用**：`tabs`（不读标签页网址 / 标题）、`webRequest` / `declarativeNetRequest`（不改任何请求头 / 响应）、`cookies`、`history`、`identity`、`scripting` 等敏感权限。扩展申请的全部权限就上面这些，可以在 `chrome://extensions` 的「详情」里核对。

### 关于标签页

扩展**可能**在以下情况打开标签页：

- 你在小组件里点了 ⟳ 刷新，而 Gemini / Flow 当时没有打开：扩展会临时各开一个后台标签页（加载站点的 `robots.txt` / `favicon.ico` 这种几 KB 的轻量地址），读完立刻关闭（通常 5–10 秒）。
- 你在扩展弹窗里勾选了「保持后台标签页」：扩展会为没开着的站点各保留一个固定（pinned）的后台标签页，取消勾选后不再创建（已开的可以自己关掉）。

除此之外不会打开 / 关闭 / 切换任何标签页。按需模式下只是借用你已经打开的这些站点的标签页，不改动页面内容。

### 变更

本文有变动会随源码一起更新并在仓库里留痕。重大变更会在扩展版本说明里提示。

### 联系

GitHub Issues: <https://github.com/cyamz/ai-quota-hub/issues>

---

## English

### What the extension does

It reads quota / usage information for a few Google AI services from the Google account **already signed in** in your browser, and sends it to the AI Quota desktop widget running on **your own machine** (`http://127.0.0.1:47891`) for display. Read-only; it never changes anything in your account.

### What is read and how

| Data | Source | How |
| --- | --- | --- |
| Gemini App usage (5-hour / weekly limits) | usage endpoint on `gemini.google.com` | Same-origin request made from a gemini.google.com page (by the content script running in that page) |
| Colab compute-unit balance | `colab.research.google.com/tun/m/ccu-info` | Request from the extension's background worker; if refused, same-origin request from a colab page |
| Flow credits | batchexecute endpoint on `flow.google.com` | Same-origin request made from a flow.google.com page |
| Google One storage usage | the `one.google.com/storage` page | The background worker fetches the page and extracts only used / total bytes and the plan name |

**Never read:** cookie files, browsing history, passwords, any personal content on pages, mail / Drive files, or any address not related to the four quota endpoints above.

### Where data goes

- Quota data is POSTed only to `127.0.0.1` on your machine (ports 47891–47895) and consumed by the local AI Quota widget.
- **Nothing is ever sent to the developer or any third-party server.** The extension contains no analytics, telemetry or crash-reporting SDKs, no remote configuration and no remotely hosted code.
- What is sent to the widget: endpoint response text (Gemini / Colab / Flow) and the numbers / plan name parsed from the storage page. Those responses contain only quota / plan information, no personally identifiable information.

### Settings stored in the browser

`chrome.storage.local` holds two booleans: the "Keep background tabs" mode and a hint that Colab needs the tab path. No account or personal data.

### Permission justifications

| Permission | Why |
| --- | --- |
| `storage` | Remember the two switches above |
| `alarms` | Check every 30 s (on-demand mode) or at the interval the widget asks for whether to sync |
| Host: `gemini.google.com` / `colab.research.google.com` / `flow.google.com` | Make same-origin requests from those sites' own pages to read quotas (the endpoints require requests to come from the site) |
| Host: `one.google.com` | Read the Google One storage page |
| Host: `127.0.0.1` / `localhost` | Push data to the local widget |

**Not used:** `tabs` (it does not read tab URLs / titles), `webRequest` / `declarativeNetRequest` (it never modifies request or response headers), `cookies`, `history`, `identity`, `scripting`, or any other sensitive permission. The list above is the complete permission set — check it under `chrome://extensions` → Details.

### About tabs

The extension **may** open tabs in exactly these cases:

- You clicked ⟳ (refresh) in the widget while Gemini / Flow were not open: it temporarily opens one background tab per site (loading a tiny URL such as the site's `robots.txt` / `favicon.ico`), reads, and closes it immediately (usually 5–10 s).
- You ticked "Keep background tabs" in the extension popup: it keeps one pinned background tab per site that isn't open; unticking stops creating them (you can close existing ones yourself).

It never opens, closes or switches tabs otherwise. In on-demand mode it only borrows tabs you already have open on those sites and does not touch page content.

### Changes

Updates to this policy are committed with the source and tracked in the repository. Material changes are called out in the extension's release notes.

### Contact

GitHub Issues: <https://github.com/cyamz/ai-quota-hub/issues>
