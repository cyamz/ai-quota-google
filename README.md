<div align="center">

# AI Quota Google

**Google AI Pro / Ultra 套餐额度的 Windows 磨砂玻璃桌面挂件**

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows%2010%20%2F%2011-0078D6)](https://github.com/cyamz/ai-quota-hub)
[![Node](https://img.shields.io/badge/node-%E2%89%A5%2020-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![UI](https://img.shields.io/badge/UI-%E4%B8%AD%E6%96%87%20%2F%20English-8A2BE2)](#english)

<img src="docs/preview.png" alt="完整模式" width="270">&nbsp;&nbsp;<img src="docs/preview-compact.png" alt="紧凑模式" width="270">&nbsp;&nbsp;<img src="docs/guide-zh.png" alt="连接浏览器向导" width="230">

</div>

Gemini App 用量 · Antigravity 代码模型池 · Colab 计算单元 · Flow 积分 · Google One 存储，一张卡片全看完。
总览摘要条 → 各池分组 → 5 小时 / 周 / 日进度条与倒计时；玻璃模糊的是挂件**正后方真实的桌面内容**，真正的 30px 圆角。
界面中英双语，默认中文。

> **路线图**：本仓库正在演化为 **AI Quota** 多厂商额度框架——核心 + 各厂商的「包」（`google` 是第一个，后续 `glm`、`openai`……），既能合在一个挂件里展示，也能按 profile 独立打开。目前仓库里只有 Google 这一个包，就是下面的 AI Quota Google。

## 目录

- [功能一览](#功能一览)
- [能看哪些额度](#能看哪些额度)
- [快速开始](#快速开始)
- [浏览器桥接扩展](#浏览器桥接扩展)（AI Quota Bridge：按需同步、两种装法、商店上架资料）
- [挂件操作](#挂件操作)
- [玻璃是怎么做的](#玻璃是怎么做的)
- [安全](#安全)
- [目录结构](#目录结构)
- [常见问题](#常见问题)
- [许可证](#许可证)
- [致谢](#致谢)
- [English](#english)

## 功能一览

| | |
|---|---|
| 🧊 **真·磨砂玻璃** | 模糊的是挂件正后方真实的桌面内容，30px 圆角；不靠 DWM 亚克力，截图 / 录屏 / 屏幕共享里挂件照常可见 |
| 📊 **五类额度** | Gemini App（5h / 周 / 每日功能池）、Antigravity（Gemini 组 / Claude & GPT 组）、Colab 计算单元、Flow 积分、Google One 存储 |
| 🔌 **不重新登录** | 一个 Chrome 桥接扩展用浏览器里**现成的** Google 登录态读数据，cookie 不离开浏览器，挂件不向 Google 发任何请求 |
| 🌐 **中英双语** | 默认中文，设置里一键切换；右键菜单、托盘菜单、扩展弹窗一起切 |
| 📎 **紧凑模式** | 底栏一个按钮，一键收起所有面板只留摘要条；窗口高度随内容自动贴合 |
| 🔀 **摘要条可切换** | 顶部 Gemini App / Gemini / Claude 三列点一下，就在 5 小时 / 周上限之间切换主数字；各列各记各的 |
| 🗂 **可折叠分组** | 面板里的分组点标题即折叠，折叠时标题下压一行剩余量（`5h 19% · 周 73%`）；状态会记住 |
| 🚀 **快捷入口** | 每张卡片标题右侧的 ↗ 直接跳转；设置里可以加自己的网页或本机程序（比如 Netflix、本机 Antigravity） |
| 📌 **桌面挂件** | 拖动、置顶、锁定位置（鼠标穿透，纯展示）、开机自启、桌面快捷方式 + Ctrl+Alt+Q 唤出 |
| 🌙 **浏览器关着也不慌** | 继续显示最后一次成功的数据，压暗并标「N 分钟前」；重启挂件也能立刻显示 |
| 🔧 **几乎零依赖** | 零依赖的 Node 本地服务 + Electron 壳，本地服务只监听 `127.0.0.1` |

## 能看哪些额度

| | Gemini App | Antigravity | Colab 计算单元 | Flow 积分 | Google One 存储 |
|---|---|---|---|---|---|
| 来源 | `gemini.google.com/usage` 页面背后的 Relay 查询 `UsagePageQuery` | 官方 CLI `agy usage --json` | `GET colab.research.google.com/tun/m/ccu-info`（官方 `colab` CLI 读的就是它） | Flow 页面自己读积分的内部 RPC `nzlxg`（`batchexecute`） | `one.google.com/storage/` 页面源码里内嵌的字节数（总量 + 套餐名、已用量、Gmail / 云端硬盘 / 相册 各自用量；`www.google.com/settings/storage` 也跳到这页） |
| 鉴权 | Chrome 桥接扩展 | 本机 `agy login` | Chrome 桥接扩展 | Chrome 桥接扩展 | Chrome 桥接扩展 |
| 展示 | 5 小时窗口、7 天周上限、每日功能池（`BOUNDED_CAP_DAILY`，Google 的返回里不写是哪个功能）、各池剩余 credits、套餐（Pro / Free） | Gemini 组 / Claude & GPT 组：5 小时滚动窗口、7 天周上限、模型列表 | 剩余单元、每小时消耗率、在跑的机器数、按当前消耗预计用完时间 | 剩余积分、下次重置时间（Pro 按月发放，到期清零不累积） | 已用 / 总量、已用比例、Gmail / 云端硬盘 / 相册 各自用量 |

**Antigravity ≠ Gemini App**：两者是独立的池子。`agy usage` 给的是 Antigravity 代码模型池的额度，gemini.google.com 网页 / App 的用量要靠 Google 登录态另读，所以分成两张卡片、各自可开关。

**套餐里其它和额度有关的东西**

- **Nano Banana 出图**：在 Gemini App 里没有单独的池子，走 5h / 周两个池；在 Flow 里出图不扣积分、只限每日张数，`nzlxg` 不暴露这个张数。
- **Colab 计算单元的过期时间**：`ccu-info` 只有余额、消耗率和机器数，没有过期字段；Colab 页面也不显示。所以面板里不给过期时间，不编。
- **NotebookLM / Whisk / Gemini in Chrome / Workspace 里的 Gemini**：没有可读的额度接口，只在「快捷入口」里一键跳过去。
- **Google One 的 AI 积分明细**（Gemini / Flow / Antigravity 合计）：`one.google.com/ai/credits`，在「快捷入口」里。

## 快速开始

需要 Windows 10 / 11 和 Node 20+。

```bash
git clone git@github.com:cyamz/ai-quota-hub.git
cd ai-quota-google
npm install          # 若 npm 的 install-scripts 策略拦住了 Electron 的 postinstall，再执行：node node_modules/electron/install.js
npm run check        # 终端自检：各数据源是否可用
npm test             # 解析器单测
widget.bat           # 桌面挂件（= npm run widget）
npm start            # 浏览器模式（本地服务 + 自动打开面板；默认只监听 127.0.0.1）
```

- 首次运行自动生成 `config/config.json`（已 gitignore）；所有可选项见 [`config.example.json`](config.example.json)。
- Antigravity 面板需要本机先 `agy login`（官方 CLI）；其它四项需要装一次桥接扩展（见下）。
- 桌面快捷方式：`npm run shortcut` 在桌面生成「AI Quota Google」，快捷键 Ctrl+Alt+Q；不要快捷键用 `npm run shortcut -- -NoHotkey`。快捷方式指向 `node_modules\electron\dist\electron.exe` + 本目录，所以别把目录挪走；挪了就重跑一次。已经在运行时再双击 / 按快捷键 = 把窗口显示出来（单实例）。

## 浏览器桥接扩展

Google 不允许内嵌浏览器登录，Chrome 的 cookie 又只在它自己的进程里能解，所以这几项数据不在挂件里登录，而是由一个 Chrome 扩展 **AI Quota Bridge** 在你**已经登录**的浏览器里读出来、推给挂件。扩展源码在 [`extension/`](extension/)（Manifest V3，只读、不碰 cookie 文件），按 Chrome Web Store 的要求准备（隐私政策见 [`PRIVACY.md`](PRIVACY.md)，上架资料见 [`store/LISTING.md`](store/LISTING.md)）。

两种装法，挂件里点 **「连接浏览器…」** 都有分步向导：

**A. 从 Chrome 应用商店装**（上架后；一键、自动更新、不用开发者模式）——向导里点「打开商店页面」。

**B. 本机加载**（现在就能用；五步，一次就好）：

1. 挂件设置里点「连接浏览器…」（右键菜单 → 「连接浏览器…」也行），向导里点 **「复制路径」**：扩展目录进剪贴板。
2. 点 **「打开扩展页」**：Chrome 打开 `chrome://extensions`。
3. 右上角打开「开发者模式」。
4. 「加载已解压的扩展程序」→ 在文件夹框里粘贴路径 → 选择文件夹。
5. 回到挂件，几秒内显示「已连接」。Chrome 启动时若弹「停用开发者模式扩展程序」，直接关掉别点停用。

| | |
|---|---|
| 扩展做什么 | 读 Gemini 的 `UsagePageQuery`、Colab 的 `ccu-info`、Flow 的 `nzlxg` 和 Google One 存储页，把**响应文本**（存储只推解析出的字节数和套餐名）POST 到 `http://127.0.0.1:47891/api/bridge`（47891–47895 逐个试）。解析全在挂件这边。 |
| **按需同步（默认）** | 不开常驻标签页。你自己开着 Gemini / Flow 页面时扩展借用这些标签页发同源请求顺手读一次；没开就不读，挂件继续显示上次的数据（标「N 分钟前」）。Colab 和存储页由扩展后台直接请求，不需要标签页。在挂件里点 ⟳ 刷新时，服务端在推送应答里带 `refresh=true`，扩展临时开一个后台标签页（加载站点的 `robots.txt` / `favicon.ico`）读完立刻关，通常 30 秒内到。 |
| **保持后台标签页（可选）** | 扩展弹窗里勾上后，没开着的站点各保留一个固定的后台标签页，Chrome 开着就每分钟全自动同步。 |
| 为什么在站点页面里发请求 | 扩展 service worker 自己发的请求没有页面的 Referer / Origin，Gemini 和 Flow 的接口会拒。以前用 `declarativeNetRequest` 改请求头，商店审核对「改请求头」很敏感；现在改成注入到三个站点页面的内容脚本（`extension/bridge.js`）在页面里发同样的请求，头天然就是对的，**不改任何请求头，也不申请 DNR 权限**。内容脚本只响应后台的固定消息做 `fetch`，不读页面内容。 |
| 权限 | 只有 `alarms`、`storage` 和五个域的主机权限（gemini / colab / flow / one.google.com / 127.0.0.1+localhost）。没有 `tabs`、`webRequest`、`cookies`。 |
| 扩展弹窗 | 图标弹出页能看到「已连接小组件 · N 秒前同步」、「正在借用你开着的标签页」或按需模式提示，也能「立即同步一次」、切换「保持后台标签页」。 |
| 没登录时 | Google 回 401，挂件会提示「Chrome 里的 Google 账号读不到这项数据」而不是瞎显示。 |
| 浏览器关着 | 3 分钟没收到推送就当浏览器关了，挂件继续显示最后一次成功的数据，压暗并标「N 分钟前」，不清空、不报错；最后一次结果还落在 `config/bridge-cache.json`（只有解析后的数字），重启挂件也能立刻显示。装过扩展但从没成功过的，显示「等待浏览器桥接同步…」（靠 `config.json` 里的 `bridge.lastSeen` 区分），从没装过的才显示安装引导。 |
| 扩展更新 | 改了 `extension/` 下的文件后，要在 `chrome://extensions` 点扩展卡片上的 ⟳ 重新加载。推送里带着 `extension/sw.js` 的 `VER`，比挂件 `lib/server.mjs` 里的 `BRIDGE_VER` 旧时，设置里会提示「扩展有新版本」，依赖新版本的卡片直接给一个「打开 chrome://extensions」按钮。项目目录挪动后也要重新「加载已解压的扩展程序」。 |
| 多账号 | Gemini 按 `/u/0` → `/u/1` → … 的顺序试，取第一个能读到用量的账号；Colab / Flow / 存储页读默认账号。 |
| 打包上架 | `npm run pack:extension` 生成 `dist/ai-quota-bridge-<版本>.zip`（不含 Chrome 加载时生成的 `_metadata`），直接上传商店。文案、权限说明、审核备注都在 [`store/LISTING.md`](store/LISTING.md)。 |
| 浏览器模式 | `npm start` 同样走桥接：扩展装在哪个浏览器都行，只要挂件（或 `npm start`）在本机 47891 端口听着。 |

## 挂件操作

- **拖动**：直接拖卡片任意空白处；位置、宽度会记住。
- **双击空白处**：展开 / 收起（= 底栏的 ⇱ 紧凑模式按钮）；按住空白处拖动还是移动窗口。按钮、设置弹窗、输入框不算空白，双击那里不会误触。
- **摘要条切换**：顶部 Gemini App / Gemini / Claude 三列整块可点（右上角有 ⇄），在「5 小时窗口」和「周上限」之间切换主数字，副行给另一个窗口；每列各记各的，存在 `config.json` 的 `ui.summaryWindows` 里。
- **底栏按钮**：⇱ **紧凑模式**（一键收起所有面板，只留摘要条）· 📌 置顶 · 👁 切换「剩余 / 已用」· ⚙ 设置 · ⟳ 立即刷新 · ⋯ 菜单（右键也可）。
- **右键 / ⋯ 菜单**：置顶显示、锁定位置（鼠标穿透，只做展示，从托盘解锁）、宽度（迷你 300 / 紧凑 400 / 标准 470 / 宽 560）、紧凑模式、立即刷新（F5）、连接浏览器…（扩展安装向导）、浏览器桥接扩展目录…、在浏览器中打开、开机自启、退出。
- **显示开关**（设置 → 显示）：总览摘要条、Antigravity 面板、模型列表、Gemini App 面板、Colab 单元面板、Flow 积分面板、Google One 存储面板。关掉某个面板的同时停止对应取数；窗口高度随内容自动贴合，超过屏幕高度时卡片内滚动。
- **折叠分组**：点面板里的分组标题可以折叠 / 展开，折叠时标题下压一行剩余量（`5h 19% · 周 73%`）；状态存在 `config.json` 的 `ui.collapsed` 里。
- **快捷入口**：每张卡片标题右边的 ↗ 直接跳转（Antigravity 卡片启动本机应用，其它打开对应网页）；设置 → 快捷入口里还有一份列表，可以加自己的（`https://…` 或本机 `.exe` 的完整路径），默认带 Gemini、Gemini 用量、Flow、Colab、AI 积分明细、Google One 存储、NotebookLM、Whisk、AI Studio、Google One 套餐。
- **语言**：设置 → 语言，中文 / English，默认中文；右键菜单和托盘菜单跟着切。
- 关闭卡片 = 退出；托盘图标可隐藏 / 显示。

## 玻璃是怎么做的

最终方案：**PrintWindow 合成**。在 worker 线程里按 z 序枚举挂件下方的窗口（桌面 Progman、图标、其它应用），用 `PrintWindow(PW_RENDERFULLCONTENT)` 各自画进位图再叠起来，得到「挂件正后方那一小块画面」，交给渲染层裁成圆角并做 `blur(26px) saturate(165%)`，再压上玻璃底色、磨砂颗粒、边缘高光。不走屏幕抓取，所以截图、录屏、屏幕共享完全不受影响；桌面整窗渲染较贵（三联屏 ~87ms），按区域缓存 20 秒。

<details>
<summary>试过但不行的三条路（Windows 11 build 26300）</summary>

1. **DWM 区域模糊**（`DwmExtendFrameIntoClientArea(-1)` + `DwmEnableBlurBehindWindow(HRGN)`）：对 Electron 透明窗口（`NOREDIRECTIONBITMAP`）和经典 Win32 窗口都返回 S_OK 但没有任何模糊。
2. **系统亚克力**（`SetWindowCompositionAttribute(ACCENT_ENABLE_ACRYLICBLURBEHIND)` / Electron `backgroundMaterial`）：模糊是真的，但永远是整窗直角矩形，`SetWindowRgn` 被 DWM 忽略，只有 8px 系统圆角。
3. **抓屏 + 排除自己**（`desktopCapturer` + `setContentProtection`）：圆角对了，但抓屏的那 ~370ms 里挂件会从用户的截图 / 录屏中消失。rf-glass 用的 WGC `SetWindowExclusionList` 要求 `graphicsCaptureWithoutBorder` 权限——只有 MSIX 打包应用才有。

</details>

已知限制：个别用独占方式渲染的窗口（全屏游戏、受保护内容）PrintWindow 会得到空白；窗口投影、半透明叠层不在合成里（反正要模糊）。修改源码后用 `npx electron . --devtools` 可开 DevTools。

## 安全

- 本地服务只监听 `127.0.0.1`，并校验 `Host` 必须是回环地址（防 DNS rebinding 改配置）。
- `/api/config` 只接受白名单字段；`config/config.json` 已 gitignore。
- Google 登录态只存在于你自己的 Chrome 里：桥接扩展带着 cookie 请求四个只读接口，cookie 不离开浏览器，推给挂件的只是响应文本 / 字节数。`/api/bridge` 只接受 `application/json`（网页跨站发这个 Content-Type 会先被预检拦下），挂件不主动向 Google 发任何请求。
- Colab 的机器列表接口 `/tun/m/assignments` 里带 VM 访问 token，**不去碰**，在跑的机器数从 `ccu-info` 的 `assignmentsCount` 来。Flow 只读 `nzlxg`，不碰任何生成类 RPC。
- 快捷入口只能打开 http(s) 地址、`app:antigravity` 或本机 `.exe` 的绝对路径；面板上的 ↗ 走同一个白名单。
- 扩展只申请 `gemini.google.com`、`colab.research.google.com`、`flow.google.com`、`one.google.com` 和 `127.0.0.1` / `localhost` 的主机权限，以及 `alarms`、`storage`。没有 `tabs` / `webRequest` / `declarativeNetRequest` / `cookies`：不改请求头，不读标签页网址。同源请求由注入到三个站点页面的内容脚本发出，只响应用户自己的挂件。隐私政策见 [`PRIVACY.md`](PRIVACY.md)。
- 渲染进程 `contextIsolation + sandbox`，通过 preload 暴露的少量 IPC 与主进程通信。

## 目录结构

```
server.mjs              浏览器模式入口
lib/server.mjs          本地服务（两种模式共用）：/api/quota、/api/bridge（扩展推送）等
lib/config.mjs          配置读写（白名单）、默认快捷入口
lib/providers/*.mjs     Antigravity / Gemini App / Colab / Flow / 存储 适配与归一化
extension/              Chrome 桥接扩展 AI Quota Bridge（manifest.json、sw.js 模块型 service worker、bridge.js 站点内同源请求的内容脚本、storage-page.js 存储页解析、icons、popup、_locales 中英）
store/                   Chrome Web Store 上架资料（文案、权限说明、审核备注、检查清单）
scripts/pack-extension.mjs  把 extension/ 打成可上传商店的 zip（npm run pack:extension → dist/）
PRIVACY.md               扩展隐私政策（中英）
desktop/main.mjs        Electron 主进程：窗口、托盘、菜单（中英）、快捷入口启动
desktop/behind*.mjs     玻璃背后的画面合成（worker）
desktop/icon*.mjs       图标像素画（纯 Node，可离线生成 .ico）与托盘图标
desktop/preload.cjs     渲染进程桥
public/                 界面（index.html / app.css / app.js，文案在 app.js 的 I18N 表里）
scripts/                make-icon.mjs 生成 .ico；create-shortcut.ps1 创建桌面快捷方式
test/                   解析器单测
```

## 常见问题

**浏览器必须一直开着吗？**
桥接扩展跑在 Chrome 里，Chrome 关了它就停了。挂件不会因此报错：继续显示最后一次成功的数据并标「N 分钟前」，Chrome 一开就自动恢复同步。Antigravity 面板不依赖浏览器。

**为什么不在挂件里直接登录 Google？**
Google 拦截内嵌浏览器登录；Chrome 的 cookie 做了应用绑定加密，136+ 又禁止对默认配置文件开远程调试。唯一能复用现成登录态、又不要求你重新登录的位置就是浏览器内部，也就是扩展。

**为什么 Colab / Flow 的积分没有过期时间？**
Colab 的 `ccu-info` 没有过期字段，所以不显示；Flow 的 `nzlxg` 有重置时间，面板里显示的就是它（Pro 实测按月重置）。

**Nano Banana 出图到底有没有额度？**
Gemini App 里没有单独的池子：出图走 5 小时 / 周两个池（Google 的说法是按算力计，官方不公布固定张数），所以面板上那两条就是它的额度。Flow 里出图不扣积分（积分只用于 Veo 视频），但有按模型的滚动 24 小时张数上限，`nzlxg` 不暴露这个数，所以查不到。

**Chrome 每次启动都提示「停用开发者模式扩展程序」？**
未打包扩展都会提示，直接关掉提示框，别点「停用」。

## 许可证

[Apache License 2.0](LICENSE) © 2026 cyamz。

第三方项目的致谢见 [NOTICE](NOTICE)：本项目不包含它们的源代码，但它们摸清的接口线路与设计思路是实现的基础，特此署名。

## 致谢

| 用到的线路 / 思路 | 原作者 | 项目 | 许可证 |
|---|---|---|---|
| Gemini App `UsagePageQuery`（签名、变量、各池含义） | Peter Steinberger ([@steipete](https://github.com/steipete)) | [steipete/CodexBar](https://github.com/steipete/CodexBar) 的 `gemini-web` 插件 | MIT |
| 浏览器桥接扩展的做法（Chrome MV3 扩展读现成登录态、推给本地小组件） | [@JoshuaWang2211](https://github.com/JoshuaWang2211) | [JoshuaWang2211/ai-quota-deck](https://github.com/JoshuaWang2211/ai-quota-deck) 的 `browser-bridge` | MIT |
| Colab `/tun/m/ccu-info` | Google LLC | [googlecolab/google-colab-cli](https://github.com/googlecolab/google-colab-cli) | Apache-2.0 |
| Colab 计算单元监控 | [@hohieuai](https://github.com/hohieuai) | [hohieuai/colab-monitor](https://github.com/hohieuai/colab-monitor) | Apache-2.0 |
| Flow 读积分的内部 RPC `nzlxg` | [@ffroliva](https://github.com/ffroliva) | [ffroliva/gflow-cli](https://github.com/ffroliva/gflow-cli) | MIT |
| Flow `batchexecute` 线路记录 | [@tranzmatt](https://github.com/tranzmatt) | [tranzmatt/gflow-cli-unofficial](https://github.com/tranzmatt/gflow-cli-unofficial) | MIT |
| Antigravity 额度（官方 `agy usage --json`） | [@NyboTV](https://github.com/NyboTV) | [NyboTV/antigravity-quota](https://github.com/nybotv/antigravity-quota) | MIT |
| 玻璃方案取舍（DWM 模糊 / 亚克力 / 抓屏的实测记录） | rf-glass（PATCHES 笔记，见 `tessera-source/thirdparty/rf-glass`） | — | — |

## English

*Roadmap: this repository is growing into **AI Quota**, a multi-vendor quota framework (core + one pack per vendor); Google is the first pack, GLM / OpenAI are planned. Packs can be shown together in one widget or opened alone per profile.*

**AI Quota Google** is a frosted-glass Windows desktop widget for the quotas that come with a Google AI Pro / Ultra plan: Gemini App usage (5-hour / weekly / daily pools), Antigravity code-model pool (via the official `agy` CLI), Colab compute units, Flow credits (with the next reset time) and Google One storage. The UI is bilingual (Chinese by default, English in Settings → Language). Licensed under the Apache License 2.0.

Gemini App / Colab / Flow / Storage are read by a tiny Chrome extension, **AI Quota Bridge** ([`extension/`](extension/)), using the Google login already in your browser — no new login, cookies never leave the browser, and nothing is sent anywhere except `127.0.0.1` on your machine. Two ways to install, both walked through in the widget's **"Connect browser…"** guide: from the Chrome Web Store once it is listed, or locally (the guide's **Copy path** / **Open extensions page** buttons; then Developer mode → Load unpacked → paste the path → Select folder). **On demand by default**: the extension reads in passing while you have Gemini / Flow open, keeps the last data otherwise (marked "N min ago"), and only opens a short-lived tab when you hit ⟳ in the widget; tick "Keep background tabs" in its popup for fully automatic sync every minute. Permissions are just `alarms`, `storage` and five host permissions — no `tabs`, no header rewriting.

Other features: compact mode (summary strip only, one button in the footer), click a summary column (Gemini App / Gemini / Claude) to switch it between the 5-hour and the weekly limit, collapsible groups, per-panel on/off switches, a visible scrollbar when the card is taller than the screen, shortcuts on every card header and in Settings (launch the local Antigravity app, open Gemini / Flow / Colab / AI credits / Google One pages, or add your own URLs and local executables), always-on-top, lock position, start at login, a desktop shortcut with Ctrl+Alt+Q.

What cannot be read: Colab compute-unit expiry (the API does not expose it), Nano Banana daily image counts in Flow, NotebookLM / Whisk / Chrome / Workspace limits — those get shortcuts instead.

Run: `npm install`, then `widget.bat` (desktop widget) or `npm start` (browser mode). `npm test` runs the parser tests. Requires Node 20+ and, for Antigravity, `agy login` on the same machine.

Credits: the undocumented endpoints were identified by [CodexBar](https://github.com/steipete/CodexBar) (Peter Steinberger), [ai-quota-deck](https://github.com/JoshuaWang2211/ai-quota-deck), [google-colab-cli](https://github.com/googlecolab/google-colab-cli), [colab-monitor](https://github.com/hohieuai/colab-monitor), [gflow-cli](https://github.com/ffroliva/gflow-cli), [gflow-cli-unofficial](https://github.com/tranzmatt/gflow-cli-unofficial) and [antigravity-quota](https://github.com/NyboTV/antigravity-quota) — see [NOTICE](NOTICE).
