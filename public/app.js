/* AI Quota Google 前端：拉 /api/quota，渲染玻璃面板；倒计时在本地每秒走，不打接口。界面文案中英双语，默认中文。 */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);

  const ICON = {
    sparkle:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.4c.3 0 .57.19.65.48l1.6 4.98c.3.92 1.02 1.64 1.94 1.94l4.98 1.6a.68.68 0 0 1 0 1.3l-4.98 1.6a3.06 3.06 0 0 0-1.94 1.94l-1.6 4.98a.68.68 0 0 1-1.3 0l-1.6-4.98a3.06 3.06 0 0 0-1.94-1.94l-4.98-1.6a.68.68 0 0 1 0-1.3l4.98-1.6c.92-.3 1.64-1.02 1.94-1.94l1.6-4.98A.68.68 0 0 1 12 2.4Z"/></svg>',
    clock:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    refresh:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg>',
    settings:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h3M13 17h7"/><circle cx="16" cy="7" r="2.4"/><circle cx="10" cy="17" r="2.4"/></svg>',
    close:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    alert:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2.5 19.5h19L12 3Z"/><path d="M12 10v4M12 17h.01"/></svg>',
    eye:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
    pin:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14.5 2.6a1.3 1.3 0 0 1 1.8 0l5.1 5.1a1.3 1.3 0 0 1-1.8 1.8l-.4-.4-4.2 4.2.4 2.9a1.3 1.3 0 0 1-2.2 1.1l-3.4-3.4-4.9 4.9a1 1 0 0 1-1.4-1.4l4.9-4.9-3.4-3.4a1.3 1.3 0 0 1 1.1-2.2l2.9.4 4.2-4.2-.4-.4a1.3 1.3 0 0 1 0-1.8Z"/></svg>',
    unpin:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4.5 19.5 9"/><path d="M14.5 2.6a1.3 1.3 0 0 1 1.8 0l5.1 5.1a1.3 1.3 0 0 1-1.8 1.8l-.4-.4-4.2 4.2.4 2.9a1.3 1.3 0 0 1-2.2 1.1l-3.4-3.4-4.9 4.9a1 1 0 0 1-1.4-1.4l4.9-4.9-3.4-3.4a1.3 1.3 0 0 1 1.1-2.2l2.9.4 4.2-4.2-.4-.4a1.3 1.3 0 0 1 0-1.8Z"/><path d="M3 3l18 18"/></svg>',
    menu:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
    bolt:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.2 2 4.6 13.4a.6.6 0 0 0 .5 1h5.6L9.8 22l8.6-11.4a.6.6 0 0 0-.5-1h-5.6l.9-7.6Z"/></svg>',
    flask:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2v6.3L4.6 17.9A2.6 2.6 0 0 0 7 21.7h10a2.6 2.6 0 0 0 2.4-3.8L14 8.3V2"/><path d="M8.5 2h7"/><path d="M7.3 15h9.4"/></svg>',
    film:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M10 9.5v5l4.2-2.5L10 9.5Z"/></svg>',
    drive:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 3.5 22 16.5l-3.5 4h-13L2 16.5 9.5 3.5Z"/><path d="M9.5 3.5 16 15.5M8 12.5h11.5"/></svg>',
    chevron:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
    external:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/></svg>',
    compress:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14h6v6"/><path d="M20 10h-6V4"/><path d="M14 10l7-7"/><path d="M3 21l7-7"/></svg>',
    expand:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/></svg>',
  };

  /** 极简 DOM 构造器：文本一律走 textContent，只有 ICON 这种常量允许 innerHTML；on* 的函数值走 addEventListener */
  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'html') node.innerHTML = v;
      else if (typeof v === 'function' && k.startsWith('on')) node.addEventListener(k.slice(2).toLowerCase(), v);
      else if (v === true) node.setAttribute(k, '');
      else node.setAttribute(k, v);
    }
    for (const c of children.flat(Infinity)) {
      if (c == null || c === false) continue;
      node.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return node;
  }

  const icon = (name) => el('span', { html: ICON[name], style: 'display:inline-flex;line-height:0' });

  /* ---------------- 文案（中 / 英，默认中） ---------------- */

  const I18N = {
    zh: {
      appName: 'AI Quota Google',
      htmlLang: 'zh-CN',
      compactBtn: '紧凑模式（只显示摘要条）',
      compactOn: '紧凑模式已开 · 点击展开面板',
      compactOff: '紧凑模式 · 点击只留摘要条',
      pinOn: '已置顶 · 点击取消置顶',
      pinOff: '未置顶 · 点击置顶显示',
      modeTitle: '当前显示「{mode}」，点击切换',
      modeRemaining: '显示剩余',
      modeUsed: '显示已用',
      remaining: '剩余',
      used: '已用',
      settingsBtn: '设置',
      refreshBtn: '立即刷新',
      menuBtn: '小组件菜单（右键也可）',
      close: '关闭',
      fetching: '正在获取额度…',
      updated: '更新于 {t}',
      updatedShort: '更新于 {t}',
      refreshEvery: '更新于 {t} · {s}s 刷新',
      localServiceDown: '连不上本地服务：{m}',
      unknownError: '未知错误',
      retry: '重试',
      reinstall: '重新安装扩展',
      openExtensions: '打开 chrome://extensions',
      staleTip: '浏览器没开，这是最后一次同步的数据；开着 Chrome 就会每分钟更新',
      staleTipAgy: 'Antigravity 暂时读不到（没开、没登录或网络问题），这是最后一次拿到的数据；恢复后自动更新',
      agoSec: '{n} 秒前',
      agoMin: '{n} 分钟前',
      agoHour: '{n} 小时前',
      agoDay: '{n} 天前',
      loading: '加载中…',
      noData: '暂无数据',
      sourceOffline: '数据源离线',
      bridgeNotInstalled: '未装桥接扩展',
      waitingSync: '等待同步',
      off: '已关闭',
      idle: '不消耗',
      burnRunway: '{burn}/时 · 约 {t}用完',
      resetIn: '刷新',
      weeklyPart: ' · 周 {p}',
      fiveHourPart: ' · 5h {p}',
      creditsReset: '积分重置 · {abs}',
      storageUsed: '{p} 已用',
      storageSub: '{used} / {total}',
      storageParts: '{gmail} Gmail · {drive} 云端硬盘 · {photos} 相册',
      sumGeminiApp: 'Gemini App 5h',
      sumGeminiAppWk: 'Gemini App 周',
      sumGeminiAppHint: 'gemini.google.com · 5 小时窗口',
      sumGemini: 'Gemini 5h',
      sumGeminiWk: 'Gemini 周',
      sumGeminiHint: 'Antigravity · Gemini 模型组',
      sumClaude: 'Claude 5h',
      sumClaudeWk: 'Claude 周',
      sumClaudeHint: 'Antigravity · Claude & GPT 组',
      sumToggleTip: '点击切换 5 小时 / 周上限',
      sumColab: 'Colab 单元',
      sumColabHint: 'Colab 计算单元余额',
      sumFlow: 'Flow 积分',
      sumFlowHint: 'Flow 积分余额（Veo 视频生成用；Nano Banana 出图不扣积分、只限每日张数）',
      sumStorage: '存储',
      sumStorageHint: 'Google One 存储（Gmail / Drive / Photos 共用）',
      chipGeminiApp: 'Gemini App（gemini.google.com 网页 / App 端额度，和 Antigravity 代码模型池是两个池子）',
      chipColab: 'Google Colab 计算单元余额',
      chipFlow: 'Google Flow 积分余额（Veo 视频生成用；Nano Banana 出图不扣积分、只限每日张数）',
      chipAntigravity: 'Google Antigravity（代码模型池，和 Gemini App 的额度是两个池子）',
      chipStorage: 'Google One 存储用量',
      panelAntigravity: 'Antigravity 代码模型池',
      tagAntigravity: '官方 CLI · 5h/7d',
      panelGeminiApp: 'Gemini App',
      tagGeminiApp: '网页 / App 端额度',
      panelColab: 'Colab 计算单元',
      tagColab: '余额 {n}',
      tagColabOff: 'Google 账号 · 按量计费',
      panelFlow: 'Flow 视频生成',
      tagFlow: '积分 {n}',
      tagFlowOff: 'Veo 视频 · 按条扣积分',
      panelStorage: 'Google One 存储',
      tagStorage: '已用 {p}',
      tagStorageOff: 'Gmail / Drive / Photos',
      group: { gemini: 'Gemini 模型组', '3p': 'Claude & GPT 组', 'gemini-app': 'Gemini App', colab: 'Colab 计算单元', flow: 'Flow 积分', storage: 'Google One 存储' },
      window: { '5h': '5 小时滚动窗口', weekly: '7 天周上限', daily: '每日功能池', monthly: '本月', units: '剩余计算单元', credits: '剩余积分', storage: '存储空间' },
      short: { '5h': '5h', weekly: '周', daily: '日', monthly: '月', units: '', credits: '', storage: '' },
      weeklyExhausted: '周限额已用尽 · 5 小时窗口暂不适用',
      dailyCredits: '每日刷新 · 剩余 {n} credits',
      unitsPerHour: '{burn} 单元/时',
      machines: '{n} 台机器运行中',
      noMachines: '没有机器在跑，不消耗',
      runway: '按当前消耗约 {t}用完',
      unitUnits: '单元',
      unitCredits: '积分',
      veoPerClip: 'Veo 视频按条扣',
      storageRow: '已用 {used} / {total}',
      storageRowNoTotal: '已用 {used}',
      resetsNow: '即将刷新',
      cdDays: '{d}天 {h}时',
      cdHours: '{h}时 {m}分',
      cdMins: '{m}分 {s}秒',
      today: '今天 {hm}',
      tomorrow: '明天 {hm}',
      collapseTip: '点击折叠 / 展开',
      openX: '打开 {name}',
      pendingTitle: '还没装浏览器桥接扩展',
      pendingHintDesktop: '点右边按钮，按向导装一次「AI Quota Bridge」扩展就好',
      pendingHintWeb: '需要桌面小组件 + Chrome 桥接扩展',
      installBridge: '安装桥接扩展',
      pendingBrief: '同样等待浏览器桥接',
      waitTitle: '等待浏览器桥接同步…',
      waitBrief: '同样等待浏览器桥接同步…',
      updateTitle: '扩展还是旧版本',
      updateHint: '在 chrome://extensions 点一下扩展卡片上的 ⟳ 重新加载',
      errBridgeUnauth: 'Chrome 里的 Google 账号读不到这项数据',
      errBridgeUnauthHint: '在装了桥接扩展的那个 Chrome 里打开 {url} 看能不能显示',
      errBridgeNetwork: '浏览器里请求失败：{detail}',
      errGoogleRate: 'Gemini 限流了，稍等再刷新',
      errGoogleHttp: 'Google 暂时不可用（HTTP {code}）',
      errGoogleParse: '响应结构变了',
      errColabLogin: 'Colab 读不到计算单元：浏览器里没登录，或这个账号没开通 Colab',
      errColabLoginHint: '在装了桥接扩展的 Chrome 里打开 colab.research.google.com 确认能登录',
      errColabParse: 'Colab 响应结构变了',
      errFlowLogin: 'Chrome 里的 Google 账号读不到 Flow 积分',
      errFlowLoginHint: '在装了桥接扩展的 Chrome 里打开一次 flow.google.com，确认右上角能看到积分',
      errFlowHttp: '读不到 Flow 积分（HTTP {code}）',
      errFlowParse: 'Flow 响应结构变了',
      errStorageLogin: 'Chrome 里的 Google 账号读不到 Google One 存储用量',
      errStorageLoginHint: '在装了桥接扩展的 Chrome 里打开一次 one.google.com/storage 确认能登录',
      errStorageParse: 'Google One 存储页里没找到存储用量（页面结构可能变了）',
      errInternal: '内部错误',
      settingsTitle: '设置',
      language: '语言',
      interval: '自动刷新（秒）',
      agyPath: 'agy CLI 路径',
      agyFound: '已找到：{p}。',
      agyMissing: '还没有找到 agy。',
      agyHint: ' Antigravity 额度来自官方 agy usage --json，需要本机已 agy login。它和 Gemini App（gemini.google.com）的用量是两个独立的池子。',
      wallpaper: '壁纸',
      wallpaperReset: '恢复默认',
      wallpaperHint: '换成自己的图后，玻璃会实时模糊它。图片只存在本机。',
      bridge: '浏览器桥接（Gemini App / Colab / Flow / 存储）',
      bridgeInstall: '连接浏览器…',
      bridgeHint: '用你 Chrome 里现成的登录态读 Gemini App 用量、Colab 计算单元、Flow 积分和 Google One 存储，不用再登录，cookie 不离开浏览器。点「连接浏览器」看两种安装方式；默认按需同步，开着 Gemini / Flow 时自动同步，没开就显示上次的数据。',
      display: '显示',
      optSummary: '总览摘要条',
      optAntigravity: 'Antigravity 面板',
      optModels: '模型列表',
      optGeminiApp: 'Gemini App 面板',
      optColab: 'Colab 单元面板',
      optFlow: 'Flow 积分面板',
      optStorage: 'Google One 存储面板',
      displayHint: '关掉某个面板的同时停止对应取数。Gemini App / Colab / Flow / 存储的数据来自上面的浏览器桥接扩展。点面板里的分组标题可以折叠，会记住。',
      compactLegend: '紧凑模式',
      optCompact: '只显示顶部的百分比摘要条（收起所有面板）',
      compactHint: '底栏最左边的按钮也能一键切换；配合上面的面板开关可以只留 Gemini App / Colab 两列，宽度在右键菜单里选。',
      links: '快捷入口',
      linkAdd: '添加',
      linksHint: '点「打开」直接跳转。地址填 https://… 或本机程序的完整路径（.exe）；「Antigravity」那一项是启动本机应用。每张卡片标题右边的 ↗ 也是同样的入口。',
      linkOpen: '打开',
      linkRemove: '移除',
      linkNamePlaceholder: '名称',
      linkInvalid: '请输入名称和地址（https://… 或本机 .exe 的完整路径）',
      cancel: '取消',
      save: '保存',
      readStatusFailed: '读取状态失败：{m}',
      intervalTooShort: '自动刷新间隔至少 10 秒',
      saveFailed: '保存失败：{m}',
      savingWallpaper: '正在保存壁纸…',
      wallpaperUpdated: '壁纸已更新',
      wallpaperUploadFailed: '壁纸上传失败：{m}',
      wallpaperResetDone: '已恢复默认壁纸',
      opFailed: '操作失败：{m}',
      bridgeChecking: '检查中…',
      bridgeOutdated: '扩展有新版本 · 在 chrome://extensions 点扩展卡片上的 ⟳ 重新加载',
      bridgeConnected: '已连接 · {ago}同步',
      bridgeClosed: '浏览器没开 · 上次同步 {ago}（显示的是那次的数据）',
      bridgeMissing: '未安装扩展',
      refreshPending: '等待浏览器同步…',
      refreshPendingTip: '已经请浏览器读一次新数据，通常 30 秒内到；Chrome 没开的话，开了就会同步',
      guideTitle: '连接浏览器',
      guideIntro: 'Gemini App / Colab / Flow / 存储的额度要用你浏览器里已登录的账号读取。装一次「AI Quota Bridge」扩展就好，之后 Chrome 开着就会同步。',
      guideStoreTitle: '从 Chrome 应用商店安装',
      guideRecommended: '推荐',
      guideStoreDesc: '一键安装、自动更新，不用开发者模式。',
      guideStoreBtn: '打开商店页面',
      guideCopy: '复制路径',
      guideOpen: '打开扩展页',
      guideLocalTitle: '本机安装（开发者模式）',
      guideLocalDesc: '不用账号、离线也行。五步，一次就好：',
      guideStep1: '复制扩展所在的文件夹',
      guideStep2: '打开 Chrome 的扩展管理页',
      guideStep3: '打开右上角的「开发者模式」',
      guideStep4: '点「加载已解压的扩展程序」，粘贴路径，选择文件夹：',
      guideStep5: '回到这里，几秒内会显示「已连接」',
      guideNote: 'Chrome 启动时若弹「停用开发者模式扩展程序」，直接关掉，别点停用。',
      guideNoteDev: '默认按需同步：你开着 Gemini / Flow 时自动同步，没开就显示上次的数据；点挂件的 ⟳ 会临时开一个标签页读完即关。想每分钟全自动，点扩展图标勾上「保持后台标签页」。',
      guideCopied: '已复制：{dir}',
      close2: '关闭',
      linkNames: { antigravity: 'Antigravity', gemini: 'Gemini', 'gemini-usage': 'Gemini 用量', flow: 'Flow', colab: 'Colab', credits: 'AI 积分明细', storage: 'Google One 存储', notebooklm: 'NotebookLM', whisk: 'Whisk', aistudio: 'AI Studio', one: 'Google One 套餐' },
    },
    en: {
      appName: 'AI Quota Google',
      htmlLang: 'en',
      compactBtn: 'Compact mode (summary only)',
      compactOn: 'Compact mode on · click to show panels',
      compactOff: 'Compact mode · click to keep only the summary',
      pinOn: 'Pinned · click to unpin',
      pinOff: 'Not pinned · click to pin',
      modeTitle: 'Showing {mode} · click to switch',
      modeRemaining: 'Remaining',
      modeUsed: 'Used',
      remaining: 'remaining',
      used: 'used',
      settingsBtn: 'Settings',
      refreshBtn: 'Refresh now',
      menuBtn: 'Widget menu (right-click works too)',
      close: 'Close',
      fetching: 'Fetching quotas…',
      updated: 'Updated {t}',
      updatedShort: 'Updated {t}',
      refreshEvery: 'Updated {t} · refreshes every {s}s',
      localServiceDown: 'Cannot reach the local service: {m}',
      unknownError: 'Unknown error',
      retry: 'Retry',
      reinstall: 'Reinstall extension',
      openExtensions: 'Open chrome://extensions',
      staleTip: 'Browser is closed; this is the last synced data. It updates every minute while Chrome is open.',
      staleTipAgy: 'Antigravity could not be read just now (closed, signed out or a network issue); this is the last data. It updates by itself once it responds again',
      agoSec: '{n} s ago',
      agoMin: '{n} min ago',
      agoHour: '{n} h ago',
      agoDay: '{n} d ago',
      loading: 'Loading…',
      noData: 'No data',
      sourceOffline: 'Source offline',
      bridgeNotInstalled: 'Bridge not installed',
      waitingSync: 'Waiting for sync',
      off: 'Off',
      idle: 'Idle',
      burnRunway: '{burn}/h · ~{t} left',
      resetIn: 'reset',
      weeklyPart: ' · wk {p}',
      fiveHourPart: ' · 5h {p}',
      creditsReset: 'Credits reset · {abs}',
      storageUsed: '{p} used',
      storageSub: '{used} / {total}',
      storageParts: '{gmail} Gmail · {drive} Drive · {photos} Photos',
      sumGeminiApp: 'Gemini App 5h',
      sumGeminiAppWk: 'Gemini App wk',
      sumGeminiAppHint: 'gemini.google.com · 5-hour window',
      sumGemini: 'Gemini 5h',
      sumGeminiWk: 'Gemini wk',
      sumGeminiHint: 'Antigravity · Gemini models',
      sumClaude: 'Claude 5h',
      sumClaudeWk: 'Claude wk',
      sumClaudeHint: 'Antigravity · Claude & GPT models',
      sumToggleTip: 'Click to switch between the 5-hour and the weekly limit',
      sumColab: 'Colab units',
      sumColabHint: 'Colab compute unit balance',
      sumFlow: 'Flow credits',
      sumFlowHint: 'Flow credit balance (Veo video generation; Nano Banana images cost no credits, only a daily count limit)',
      sumStorage: 'Storage',
      sumStorageHint: 'Google One storage (shared by Gmail / Drive / Photos)',
      chipGeminiApp: 'Gemini App (gemini.google.com web / app usage; separate pool from Antigravity)',
      chipColab: 'Google Colab compute unit balance',
      chipFlow: 'Google Flow credit balance (Veo video generation; Nano Banana images cost no credits, only a daily count limit)',
      chipAntigravity: 'Google Antigravity (code model pool; separate from Gemini App)',
      chipStorage: 'Google One storage usage',
      panelAntigravity: 'Antigravity code model pool',
      tagAntigravity: 'CLI · 5h/7d',
      panelGeminiApp: 'Gemini App',
      tagGeminiApp: 'Web / app usage',
      panelColab: 'Colab compute units',
      tagColab: 'Balance {n}',
      tagColabOff: 'Google account · pay per use',
      panelFlow: 'Flow video',
      tagFlow: 'Credits {n}',
      tagFlowOff: 'Veo video · credits per clip',
      panelStorage: 'Google One storage',
      tagStorage: '{p} used',
      tagStorageOff: 'Gmail / Drive / Photos',
      group: { gemini: 'Gemini models', '3p': 'Claude & GPT', 'gemini-app': 'Gemini App', colab: 'Colab compute units', flow: 'Flow credits', storage: 'Google One storage' },
      window: { '5h': '5-hour window', weekly: 'Weekly limit', daily: 'Daily feature pool', monthly: 'This month', units: 'Remaining units', credits: 'Remaining credits', storage: 'Storage' },
      short: { '5h': '5h', weekly: 'wk', daily: 'd', monthly: 'mo', units: '', credits: '', storage: '' },
      weeklyExhausted: 'Weekly limit used up · 5-hour window n/a',
      dailyCredits: 'Daily reset · {n} credits left',
      unitsPerHour: '{burn} units/h',
      machines: '{n} machine(s) running',
      noMachines: 'No machines running, nothing consumed',
      runway: '~{t} left at this rate',
      unitUnits: 'units',
      unitCredits: 'credits',
      veoPerClip: 'Veo video: credits per clip',
      storageRow: '{used} used / {total}',
      storageRowNoTotal: '{used} used',
      resetsNow: 'Resets now',
      cdDays: '{d}d {h}h',
      cdHours: '{h}h {m}m',
      cdMins: '{m}m {s}s',
      today: 'Today {hm}',
      tomorrow: 'Tomorrow {hm}',
      collapseTip: 'Click to collapse / expand',
      openX: 'Open {name}',
      pendingTitle: 'Browser bridge extension not installed yet',
      pendingHintDesktop: 'Click the button and follow the guide to install the "AI Quota Bridge" extension once',
      pendingHintWeb: 'Needs the desktop widget + the Chrome bridge extension',
      installBridge: 'Install bridge',
      pendingBrief: 'Also waiting for the bridge',
      waitTitle: 'Waiting for the browser bridge…',
      waitBrief: 'Also waiting for the browser bridge…',
      updateTitle: 'Extension is out of date',
      updateHint: 'Click ⟳ on the extension card in chrome://extensions to reload it',
      errBridgeUnauth: 'The Google account in Chrome cannot read this',
      errBridgeUnauthHint: 'Open {url} in the Chrome that has the bridge extension and check it loads',
      errBridgeNetwork: 'Request failed in the browser: {detail}',
      errGoogleRate: 'Gemini is rate-limiting; try again later',
      errGoogleHttp: 'Google temporarily unavailable (HTTP {code})',
      errGoogleParse: 'Response format changed',
      errColabLogin: 'Cannot read Colab units: not signed in, or Colab not enabled for this account',
      errColabLoginHint: 'Open colab.research.google.com in the bridged Chrome and make sure you are signed in',
      errColabParse: 'Colab response format changed',
      errFlowLogin: 'The Google account in Chrome cannot read Flow credits',
      errFlowLoginHint: 'Open flow.google.com once in the bridged Chrome and check the credits show',
      errFlowHttp: 'Cannot read Flow credits (HTTP {code})',
      errFlowParse: 'Flow response format changed',
      errStorageLogin: 'The Google account in Chrome cannot read Google One storage',
      errStorageLoginHint: 'Open one.google.com/storage once in the bridged Chrome and make sure you are signed in',
      errStorageParse: 'Storage usage not found on the Google One storage page (layout may have changed)',
      errInternal: 'Internal error',
      settingsTitle: 'Settings',
      language: 'Language',
      interval: 'Refresh interval (s)',
      agyPath: 'agy CLI path',
      agyFound: 'Found: {p}.',
      agyMissing: 'agy not found yet.',
      agyHint: ' Antigravity quotas come from the official agy usage --json and need agy login on this machine. Separate pool from Gemini App (gemini.google.com).',
      wallpaper: 'Wallpaper',
      wallpaperReset: 'Reset',
      wallpaperHint: 'Pick your own picture and the glass blurs it live. Stored on this machine only.',
      bridge: 'Browser bridge (Gemini App / Colab / Flow / Storage)',
      bridgeInstall: 'Connect browser…',
      bridgeHint: 'Reads Gemini App usage, Colab compute units, Flow credits and Google One storage with the login already in your Chrome — no new login, cookies never leave the browser. Click "Connect browser" for the two ways to install it. On demand by default: syncs while Gemini / Flow are open, keeps the last data otherwise.',
      display: 'Display',
      optSummary: 'Summary strip',
      optAntigravity: 'Antigravity panel',
      optModels: 'Model list',
      optGeminiApp: 'Gemini App panel',
      optColab: 'Colab units panel',
      optFlow: 'Flow credits panel',
      optStorage: 'Google One storage panel',
      displayHint: 'Turning a panel off also stops fetching it. Gemini App / Colab / Flow / Storage come from the browser bridge above. Click a group header to collapse it; it is remembered.',
      compactLegend: 'Compact mode',
      optCompact: 'Show only the summary strip (hide all panels)',
      compactHint: 'The leftmost footer button toggles it too. Combine with the panel switches to keep only Gemini App / Colab; pick a width in the right-click menu.',
      links: 'Shortcuts',
      linkAdd: 'Add',
      linksHint: 'Click Open to launch. Targets are https://… URLs or full paths to local programs (.exe); the "Antigravity" item launches the local app. The ↗ on each card header is the same shortcut.',
      linkOpen: 'Open',
      linkRemove: 'Remove',
      linkNamePlaceholder: 'Name',
      linkInvalid: 'Enter a name and a target (https://… or the full path of a local .exe)',
      cancel: 'Cancel',
      save: 'Save',
      readStatusFailed: 'Failed to read status: {m}',
      intervalTooShort: 'Refresh interval must be at least 10 s',
      saveFailed: 'Save failed: {m}',
      savingWallpaper: 'Saving wallpaper…',
      wallpaperUpdated: 'Wallpaper updated',
      wallpaperUploadFailed: 'Wallpaper upload failed: {m}',
      wallpaperResetDone: 'Default wallpaper restored',
      opFailed: 'Operation failed: {m}',
      bridgeChecking: 'Checking…',
      bridgeOutdated: 'Extension update available · click ⟳ on its card in chrome://extensions to reload',
      bridgeConnected: 'Connected · synced {ago}',
      bridgeClosed: 'Browser closed · last sync {ago} (showing that data)',
      bridgeMissing: 'Extension not installed',
      refreshPending: 'Waiting for the browser…',
      refreshPendingTip: 'The browser was asked for fresh data; it usually arrives within 30 s. If Chrome is closed, it syncs once you open it',
      guideTitle: 'Connect your browser',
      guideIntro: 'Gemini App / Colab / Flow / storage quotas are read with the account already signed in inside your browser. Install the "AI Quota Bridge" extension once; after that it syncs whenever Chrome is open.',
      guideStoreTitle: 'Install from the Chrome Web Store',
      guideRecommended: 'Recommended',
      guideStoreDesc: 'One click, updates itself, no developer mode.',
      guideStoreBtn: 'Open the store page',
      guideCopy: 'Copy path',
      guideOpen: 'Open extensions page',
      guideLocalTitle: 'Install locally (developer mode)',
      guideLocalDesc: 'No account needed, works offline. Five steps, once:',
      guideStep1: 'Copy the extension folder',
      guideStep2: 'Open the Chrome extensions page',
      guideStep3: 'Turn on "Developer mode" (top right)',
      guideStep4: 'Click "Load unpacked", paste the path, select the folder:',
      guideStep5: 'Back here: "Connected" appears within seconds',
      guideNote: 'If Chrome asks to "Disable developer mode extensions" at startup, just close the dialog.',
      guideNoteDev: 'On demand by default: it syncs while you have Gemini / Flow open and keeps the last data otherwise; clicking ⟳ in the widget opens a short-lived tab, reads, and closes it. For fully automatic sync every minute, open the extension popup and tick "Keep background tabs".',
      guideCopied: 'Copied: {dir}',
      close2: 'Close',
      linkNames: { antigravity: 'Antigravity', gemini: 'Gemini', 'gemini-usage': 'Gemini usage', flow: 'Flow', colab: 'Colab', credits: 'AI credits activity', storage: 'Google One storage', notebooklm: 'NotebookLM', whisk: 'Whisk', aistudio: 'AI Studio', one: 'Google One plans' },
    },
  };

  let lang = 'zh';
  /** 取当前语言的文案；{x} 用 params 填 */
  function t(key, params = null) {
    const table = I18N[lang] || I18N.zh;
    // 先按平铺键找（settingsTitle），找不到再按点分路径找（group.gemini）
    const resolve = (tb) => (tb[key] != null ? tb[key] : key.split('.').reduce((o, k) => (o && o[k] != null ? o[k] : null), tb));
    let s = resolve(table);
    if (s == null) s = resolve(I18N.zh);
    if (typeof s !== 'string') return key;
    if (!params) return s;
    return s.replace(/\{(\w+)\}/g, (m, k) => (params[k] != null ? String(params[k]) : m));
  }

  /** 静态节点（index.html 里带 data-i18n 的）跟着语言走 */
  function applyStaticI18n() {
    document.documentElement.lang = t('htmlLang');
    for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
    for (const node of document.querySelectorAll('[data-i18n-title]')) node.title = t(node.dataset.i18nTitle);
    for (const node of document.querySelectorAll('[data-i18n-aria]')) node.setAttribute('aria-label', t(node.dataset.i18nAria));
    els.linkName.placeholder = t('linkNamePlaceholder');
    els.linkTarget.placeholder = 'https://';
    fitDialog(); // 文案换了长短，撑开的卡片高度也要跟着变
  }

  /* ---------------- 状态 ---------------- */

  const UI_DEFAULTS = { summary: true, antigravity: true, models: true, geminiApp: true, colab: true, flow: true, storage: true, compact: false, collapsed: {}, summaryWindows: {}, lang: 'zh' };
  const state = {
    data: null,
    mode: localStorage.getItem('qg:mode') === 'used' ? 'used' : 'remaining',
    loading: false,
    timer: null,
    error: null,
    ui: { ...UI_DEFAULTS },
    links: [],
  };

  const els = {
    card: $('#card'),
    behind: $('.behind'),
    behindImg: $('#behindImg'),
    wallpaper: $('#wallpaper'),
    wallpaperImg: $('#wallpaperImg'),
    appIcon: $('#appIcon'),
    chips: $('#chips'),
    summary: $('#summary'),
    panelAntigravity: $('#panelAntigravity'),
    panelGeminiApp: $('#panelGeminiApp'),
    panelColab: $('#panelColab'),
    panelFlow: $('#panelFlow'),
    panelStorage: $('#panelStorage'),
    updatedAt: $('#updatedAt'),
    compactBtn: $('#compactBtn'),
    modeBtn: $('#modeBtn'),
    pinBtn: $('#pinBtn'),
    settingsBtn: $('#settingsBtn'),
    refreshBtn: $('#refreshBtn'),
    menuBtn: $('#menuBtn'),
    modal: $('#modal'),
    settingsForm: $('#settingsForm'),
    formMsg: $('#formMsg'),
    fLang: $('#fLang'),
    fInterval: $('#fInterval'),
    fAgy: $('#fAgy'),
    fAgyHint: $('#fAgyHint'),
    fWallpaper: $('#fWallpaper'),
    resetWallpaperBtn: $('#resetWallpaperBtn'),
    bridgeStatus: $('#bridgeStatus'),
    bridgeDirBtn: $('#bridgeDirBtn'),
    bridgeModal: $('#bridgeModal'),
    guideStore: $('#guideStore'),
    guideLocalNum: $('#guideLocalNum'),
    guideStoreBtn: $('#guideStoreBtn'),
    guideCopyBtn: $('#guideCopyBtn'),
    guideOpenBtn: $('#guideOpenBtn'),
    guideExtDir: $('#guideExtDir'),
    guideMsg: $('#guideMsg'),
    linksList: $('#linksList'),
    linkName: $('#linkName'),
    linkTarget: $('#linkTarget'),
    linkAddBtn: $('#linkAddBtn'),
    closeBtn: $('#closeBtn'),
    checks: {
      summary: $('#uSummary'),
      antigravity: $('#uAntigravity'),
      models: $('#uModels'),
      geminiApp: $('#uGeminiApp'),
      colab: $('#uColab'),
      flow: $('#uFlow'),
      storage: $('#uStorage'),
      compact: $('#uCompact'),
    },
  };

  /* ---------------- 格式化 ---------------- */

  const fmtInt = (n) => (typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('en-US') : '—');
  const fmtCompact = (n) => {
    if (typeof n !== 'number' || !Number.isFinite(n)) return '—';
    if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
    if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
    return String(n);
  };
  const pct = (v) => `${(v * 100).toFixed(1)}%`;
  const pctInt = (v) => `${Math.round(v * 100)}%`;
  /** 字节数 → 人类可读（Google 按 1024 进位显示，所以 TB / GB 和它一致） */
  const fmtBytes = (n) => {
    if (typeof n !== 'number' || !Number.isFinite(n)) return '—';
    if (n >= 1024 ** 4) return `${(n / 1024 ** 4).toFixed(n >= 10 * 1024 ** 4 ? 0 : 2)} TB`;
    if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(n >= 100 * 1024 ** 3 ? 0 : 1)} GB`;
    if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(0)} MB`;
    return `${Math.round(n)} B`;
  };

  /** 按剩余量分级 */
  function levelOf(remaining) {
    if (remaining == null) return 'off';
    if (remaining >= 0.5) return 'ok';
    if (remaining >= 0.2) return 'warn';
    return 'crit';
  }

  /** 当前视图下要显示的数值（0~1） */
  function displayValue(bucket) {
    if (!bucket || bucket.remaining == null) return null;
    return state.mode === 'remaining' ? bucket.remaining : 1 - bucket.remaining;
  }

  function splitDur(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
  }

  function fmtCountdown(ms) {
    if (ms <= 0) return t('resetsNow');
    const { d, h, m, s } = splitDur(ms);
    if (d > 0) return t('cdDays', { d, h });
    if (h > 0) return t('cdHours', { h, m });
    return t('cdMins', { m, s });
  }

  function fmtShort(ms) {
    if (ms <= 0) return lang === 'en' ? 'now' : '即将';
    const { d, h, m } = splitDur(ms);
    if (d > 0) return lang === 'en' ? `${d}d${h}h` : `${d}天${h}h`;
    if (h > 0) return `${h}h${String(m).padStart(2, '0')}m`;
    return `${m}m`;
  }

  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  function fmtAbs(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const now = new Date();
    const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    if (sameDay(d, now)) return t('today', { hm });
    if (sameDay(d, tomorrow)) return t('tomorrow', { hm });
    return `${String(d.getMonth() + 1).padStart(2, '0')}–${String(d.getDate()).padStart(2, '0')} ${hm}`;
  }

  function fmtClock(date) {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`;
  }

  /** "N 分钟前 / N 小时前"：浏览器关着、数据是最后一次推送时用 */
  /** 过期数据的提示：桥接项是"浏览器没开"；本机的 agy（带 staleError）把这次没读到的原因也放进去 */
  function staleTip(provider) {
    const e = provider?.staleError;
    if (!e) return t('staleTip');
    const why = e.hint || e.message || '';
    return why ? `${t('staleTipAgy')}\n${why}` : t('staleTipAgy');
  }

  function fmtAgo(minutes) {
    if (minutes < 60) return t('agoMin', { n: minutes });
    if (minutes < 24 * 60) return t('agoHour', { n: Math.round(minutes / 60) });
    return t('agoDay', { n: Math.round(minutes / 1440) });
  }

  /* ---------------- 取数 ---------------- */

  async function load(force = false) {
    if (state.loading) return;
    state.loading = true;
    state.error = null;
    els.refreshBtn.classList.add('spinning');
    renderFooter();
    try {
      const res = await fetch(`/api/quota${force ? '?force=1' : ''}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.data = data;
      applyUi({ ...UI_DEFAULTS, ...(data.ui || {}) });
      if (!isDesktop) applyWallpaper(data.wallpaper);
      render();
      // 设置面板开着时顺带刷新桥接状态，装完扩展不用关了再开就能看到"已连接"
      if (!els.modal.hidden) renderBridgeStatus(data.bridge);
    } catch (err) {
      state.error = t('localServiceDown', { m: err.message });
      renderFooter();
    } finally {
      state.loading = false;
      els.refreshBtn.classList.remove('spinning');
      schedule();
    }
  }

  function applyUi(ui) {
    const nextLang = ui.lang === 'en' ? 'en' : 'zh';
    const langChanged = nextLang !== lang;
    lang = nextLang;
    state.ui = { ...ui, lang };
    if (langChanged) {
      applyStaticI18n();
      renderModeBtn();
      if (!els.modal.hidden) {
        // 设置面板开着时切语言：列表里的文字也要跟着换
        renderLinks();
        els.fAgyHint.replaceChildren(document.createTextNode(t('agyHint')));
      }
    }
  }

  function schedule() {
    clearTimeout(state.timer);
    const seconds = state.data?.intervalSeconds || 60;
    state.timer = setTimeout(() => {
      if (document.visibilityState === 'visible') load();
      else schedule();
    }, seconds * 1000);
  }

  /* ---------------- 渲染 ---------------- */

  function findBucket(provider, groupId, window) {
    return provider?.ok ? (provider.data.groups.find((g) => g.id === groupId)?.buckets.find((b) => b.window === window) ?? null) : null;
  }

  function allBuckets() {
    if (!state.data) return [];
    return enabledProviders()
      .filter((p) => p?.ok)
      .flatMap((p) => p.data.groups.flatMap((g) => g.buckets));
  }

  /** 当前启用的数据源（显示开关关掉的算作未启用） */
  function enabledProviders() {
    const p = state.data?.providers || {};
    return [state.ui.antigravity ? p.antigravity : null, state.ui.geminiApp ? p.geminiApp : null, state.ui.colab ? p.colab : null, state.ui.flow ? p.flow : null, state.ui.storage ? p.storage : null].filter(Boolean);
  }

  /** 每张卡片的标题链接（↗）：Antigravity 启动本机应用，其它跳到对应网页 */
  const PANEL_LINKS = { antigravity: 'app:antigravity', geminiApp: 'https://gemini.google.com/usage', colab: 'https://colab.research.google.com/', flow: 'https://flow.google.com/', storage: 'https://one.google.com/storage' };

  function openTarget(target) {
    if (!target) return;
    if (isDesktop && bridge.openTarget) return bridge.openTarget(target);
    if (/^https?:/i.test(target)) window.open(target, '_blank', 'noopener');
  }

  function render() {
    const ui = state.ui;
    // 紧凑模式：只留顶上的摘要条，面板全部收起，标题栏和数字都缩小一号
    document.body.classList.toggle('compact', !!ui.compact);
    els.summary.hidden = !ui.summary;
    for (const [key, section] of Object.entries({ antigravity: els.panelAntigravity, geminiApp: els.panelGeminiApp, colab: els.panelColab, flow: els.panelFlow, storage: els.panelStorage })) {
      section.hidden = !ui[key] || !!ui.compact;
    }
    renderCompactBtn();
    renderChips();
    if (ui.summary) renderSummary();
    const P = state.data?.providers || {};
    const waiting = (p) => p?.error?.code === 'BRIDGE_PENDING' || p?.error?.code === 'BRIDGE_WAIT';
    const briefBefore = (...keys) => keys.some((k) => ui[k] && waiting(P[k]));
    if (ui.antigravity && !ui.compact) {
      renderPanel(els.panelAntigravity, 'antigravity', P.antigravity, { title: t('panelAntigravity'), tag: () => t('tagAntigravity') });
    }
    if (ui.geminiApp && !ui.compact) {
      const g = P.geminiApp;
      renderPanel(els.panelGeminiApp, 'geminiApp', g, { title: t('panelGeminiApp'), tag: () => (g?.ok ? `gemini.google.com · ${g.data.planName || ''}` : t('tagGeminiApp')) });
    }
    if (ui.colab && !ui.compact) {
      const c = P.colab;
      renderPanel(els.panelColab, 'colab', c, { title: t('panelColab'), tag: () => (c?.ok ? t('tagColab', { n: fmtInt(c.data.groups[0]?.buckets[0]?.remainingCount) }) : t('tagColabOff')), briefError: briefBefore('geminiApp') });
    }
    if (ui.flow && !ui.compact) {
      const f = P.flow;
      renderPanel(els.panelFlow, 'flow', f, { title: t('panelFlow'), tag: () => (f?.ok ? t('tagFlow', { n: fmtInt(f.data.groups[0]?.buckets[0]?.remainingCount) }) : t('tagFlowOff')), briefError: briefBefore('geminiApp', 'colab') });
    }
    if (ui.storage && !ui.compact) {
      const s = P.storage;
      const b = s?.ok ? s.data.groups[0]?.buckets[0] : null;
      renderPanel(els.panelStorage, 'storage', s, { title: t('panelStorage'), tag: () => (b?.usedBytes != null ? t('tagStorage', { p: b.totalBytes ? pct(b.usedBytes / b.totalBytes) : fmtBytes(b.usedBytes) }) : t('tagStorageOff')), briefError: briefBefore('geminiApp', 'colab', 'flow') });
    }
    renderFooter();
    tick();
  }

  function renderCompactBtn() {
    const on = !!state.ui.compact;
    els.compactBtn.innerHTML = on ? ICON.expand : ICON.compress;
    els.compactBtn.classList.toggle('active', on);
    els.compactBtn.title = on ? t('compactOn') : t('compactOff');
    els.compactBtn.setAttribute('aria-label', els.compactBtn.title);
  }

  function renderChips() {
    const P = state.data?.providers || {};
    const off = (p) => (p && p.ok === false ? ' off' : '');
    const chips = [];
    if (state.ui.geminiApp) chips.push(el('span', { class: `chip chip-gapp${off(P.geminiApp)}`, title: t('chipGeminiApp') }, icon('bolt'), 'Gemini App'));
    if (state.ui.colab) chips.push(el('span', { class: `chip chip-colab${off(P.colab)}`, title: t('chipColab') }, icon('flask'), 'Colab'));
    if (state.ui.flow) chips.push(el('span', { class: `chip chip-flow${off(P.flow)}`, title: t('chipFlow') }, icon('film'), 'Flow'));
    if (state.ui.storage) chips.push(el('span', { class: `chip chip-storage${off(P.storage)}`, title: t('chipStorage') }, icon('drive'), t('sumStorage')));
    if (state.ui.antigravity) chips.push(el('span', { class: `chip chip-gemini${off(P.antigravity)}`, title: t('chipAntigravity') }, icon('sparkle'), 'Antigravity'));
    els.chips.replaceChildren(...chips);
    // 芯片超过 2 个时单独占一行，别挤在标题右边
    els.chips.parentElement.classList.toggle('multi', chips.length > 2);
  }

  function renderSummary() {
    const P = state.data?.providers || {};
    const cols = [];
    if (state.ui.geminiApp) {
      cols.push({ key: 'gemini-app', label: t('sumGeminiApp'), labelWk: t('sumGeminiAppWk'), hint: t('sumGeminiAppHint'), provider: P.geminiApp, bucket: findBucket(P.geminiApp, 'gemini-app', '5h'), weekly: findBucket(P.geminiApp, 'gemini-app', 'weekly') });
    }
    if (state.ui.antigravity) {
      cols.push({ key: 'gemini', label: t('sumGemini'), labelWk: t('sumGeminiWk'), hint: t('sumGeminiHint'), provider: P.antigravity, bucket: findBucket(P.antigravity, 'gemini', '5h'), weekly: findBucket(P.antigravity, 'gemini', 'weekly') });
      cols.push({ key: '3p', label: t('sumClaude'), labelWk: t('sumClaudeWk'), hint: t('sumClaudeHint'), provider: P.antigravity, bucket: findBucket(P.antigravity, '3p', '5h'), weekly: findBucket(P.antigravity, '3p', 'weekly') });
    }
    if (state.ui.colab) cols.push({ label: t('sumColab'), hint: t('sumColabHint'), provider: P.colab, units: P.colab?.ok ? P.colab.data.groups[0]?.buckets[0] ?? null : null });
    if (state.ui.flow) cols.push({ label: t('sumFlow'), hint: t('sumFlowHint'), provider: P.flow, credits: P.flow?.ok ? P.flow.data.groups[0]?.buckets[0] ?? null : null });
    if (state.ui.storage) cols.push({ label: t('sumStorage'), hint: t('sumStorageHint'), provider: P.storage, storage: P.storage?.ok ? P.storage.data.groups[0]?.buckets[0] ?? null : null });
    // 超过 3 列就每行 3 列自动换行（dense 样式），别挤成一条
    const perRow = Math.min(cols.length, 3);
    els.summary.classList.toggle('dense', cols.length > 3);
    els.summary.style.gridTemplateColumns = cols.length ? `repeat(${perRow}, minmax(0, 1fr))` : '';

    els.summary.replaceChildren(
      ...cols.map((c) => {
        const stat = summaryStat(c);
        // 浏览器关着：数字是最后一次推送的，压暗并标"N 分钟前"
        if (c.provider?.ok && c.provider.staleMinutes != null) {
          stat.classList.add('stale');
          $('.stat-sub', stat).append(` · ${fmtAgo(c.provider.staleMinutes)}`);
          stat.title = staleTip(c.provider);
        }
        return stat;
      }),
    );
  }

  /** 摘要条某一列主数字看哪个窗口：'5h'（默认）或 'weekly'；每列各记各的 */
  function summaryWindow(key) {
    return (state.ui.summaryWindows || {})[key] === 'weekly' ? 'weekly' : '5h';
  }

  function toggleSummaryWindow(key) {
    const summaryWindows = { ...(state.ui.summaryWindows || {}) };
    summaryWindows[key] = summaryWindow(key) === 'weekly' ? '5h' : 'weekly';
    state.ui = { ...state.ui, summaryWindows };
    render();
    fetch('/api/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ui: { summaryWindows } }) }).catch(() => {});
  }

  function summaryStat(c) {
    // 有 5h 和周两个窗口的列整块可点：切换主数字看哪个窗口
    const mode = c.weekly ? summaryWindow(c.key) : '5h';
    const stat = el(c.weekly ? 'button' : 'div', c.weekly ? { class: 'stat toggle', type: 'button', title: t('sumToggleTip'), 'aria-label': `${c.label} / ${c.labelWk}: ${t('sumToggleTip')}`, onclick: () => toggleSummaryWindow(c.key) } : { class: 'stat' });
    const top = el('div', { class: 'stat-top', title: c.hint || '' }, el('span', {}, mode === 'weekly' ? c.labelWk : c.label), c.weekly ? el('span', { class: 'stat-switch', 'aria-hidden': '' }, '⇄') : null, el('i', { class: 'dot' }));
    const value = el('div', { class: 'stat-value' }, '--');
    const sub = el('div', { class: 'stat-sub' }, t('loading'));
    stat.append(top, value, sub);
    if (!state.data || !c.provider) return stat;

    const dot = $('.dot', stat);
    if (c.provider.ok === false) {
      dot.className = 'dot crit';
      value.classList.add('dim');
      value.textContent = '--';
      sub.textContent = c.provider.error?.code === 'DISABLED' ? t('off') : c.provider.error?.code === 'BRIDGE_PENDING' ? t('bridgeNotInstalled') : c.provider.error?.code === 'BRIDGE_WAIT' ? t('waitingSync') : t('sourceOffline');
      return stat;
    }
    if (!c.provider.ok) return stat;

    // Colab：数量而不是百分比；有机器在跑时按"余额 ÷ 消耗率"给个预计用完时间
    if (c.units) {
      const u = c.units;
      const burn = u.burnRatePerHour || 0;
      if (u.remainingCount == null) return emptyStat(stat, dot, value, sub);
      const lvl = burn > 0 ? (u.remainingCount / burn < 12 ? 'crit' : u.remainingCount / burn < 48 ? 'warn' : 'ok') : 'ok';
      dot.className = `dot ${lvl}`;
      value.textContent = fmtInt(u.remainingCount);
      const runway = burn > 0 ? u.remainingCount / burn : 0;
      sub.textContent = burn > 0 ? t('burnRunway', { burn: burn.toFixed(2), t: fmtShort(runway * 3600_000) }) : t('idle');
      sub.title = burn > 0 ? t('machines', { n: u.machines ?? '—' }) : '';
      return stat;
    }

    // Flow：积分数量；积分在某个时间点重置（Pro 是按月），把那个时间放在下面
    if (c.credits) {
      const u = c.credits;
      if (u.remainingCount == null) return emptyStat(stat, dot, value, sub);
      dot.className = `dot ${u.remainingCount <= 0 ? 'crit' : u.remainingCount < 100 ? 'warn' : 'ok'}`;
      value.textContent = fmtInt(u.remainingCount);
      sub.textContent = u.resetTime ? t('creditsReset', { abs: fmtAbs(u.resetTime) }) : '';
      sub.title = u.resetTime ? fmtCountdown(new Date(u.resetTime).getTime() - Date.now()) : '';
      return stat;
    }

    // 存储：按已用比例画点，数字显示已用百分比
    if (c.storage) {
      const u = c.storage;
      if (u.usedBytes == null) return emptyStat(stat, dot, value, sub);
      const usedPct = u.totalBytes ? u.usedBytes / u.totalBytes : null;
      dot.className = `dot ${usedPct == null ? '' : usedPct >= 0.95 ? 'crit' : usedPct >= 0.85 ? 'warn' : 'ok'}`;
      value.textContent = usedPct == null ? fmtBytes(u.usedBytes) : pct(usedPct);
      sub.textContent = usedPct == null ? t('storageRowNoTotal', { used: fmtBytes(u.usedBytes) }) : t('storageSub', { used: fmtBytes(u.usedBytes), total: fmtBytes(u.totalBytes) });
      sub.title = t('storageUsed', { p: usedPct == null ? '—' : pct(usedPct) });
      return stat;
    }

    // 5h / 周：主数字跟当前选的窗口走，副行给另一个窗口；当前窗口没数据时退回另一个窗口
    const main = mode === 'weekly' ? c.weekly : c.bucket;
    const alt = mode === 'weekly' ? c.bucket : c.weekly;
    if (!main || main.disabled || main.remaining == null) {
      if (alt && alt.remaining != null) {
        dot.className = `dot ${levelOf(alt.remaining)}`;
        value.classList.add('dim');
        value.textContent = '—';
        sub.replaceChildren(el('span', { 'data-short': '', 'data-reset': alt.resetTime || '' }), t(mode === 'weekly' ? 'fiveHourPart' : 'weeklyPart', { p: pctInt(state.mode === 'remaining' ? alt.remaining : 1 - alt.remaining) }));
      } else {
        return emptyStat(stat, dot, value, sub);
      }
      return stat;
    }

    const v = displayValue(main);
    dot.className = `dot ${levelOf(main.remaining)}`;
    value.textContent = pct(v);
    const parts = [];
    // 周窗口的重置时间动辄"4天18h"，加上"刷新"两个字会把后面的 5h 挤出省略号，所以只在 5h 模式写"刷新"
    if (main.resetTime) parts.push(el('span', { 'data-short': '', 'data-reset': main.resetTime }), mode === 'weekly' ? '' : t('resetIn'));
    if (alt && alt.remaining != null) parts.push(t(mode === 'weekly' ? 'fiveHourPart' : 'weeklyPart', { p: pctInt(state.mode === 'remaining' ? alt.remaining : 1 - alt.remaining) }));
    sub.replaceChildren(...parts);
    return stat;
  }

  function emptyStat(stat, dot, value, sub) {
    dot.className = 'dot';
    value.classList.add('dim');
    value.textContent = '—';
    sub.textContent = t('noData');
    return stat;
  }

  /** Colab 计算单元 / Flow 积分：数量而不是百分比，没有总量概念所以不画进度条 */
  function unitsRow(bucket) {
    const n = bucket.remainingCount;
    const credits = bucket.window === 'credits';
    const burn = bucket.burnRatePerHour || 0;
    const runwayH = n != null && burn > 0 ? n / burn : null;
    const lvl = n == null ? 'off' : credits ? (n <= 0 ? 'crit' : n < 100 ? 'warn' : 'ok') : runwayH == null ? 'ok' : runwayH < 12 ? 'crit' : runwayH < 48 ? 'warn' : 'ok';
    const meta = el(
      'div',
      { class: 'units-meta' },
      credits
        ? [
            el('span', { class: 'pill' }, t('veoPerClip')),
            ...(bucket.resetTime
              ? [el('span', { 'data-countdown': '', 'data-reset': bucket.resetTime }), ' · ', el('span', { 'data-abs': '', 'data-reset': bucket.resetTime }, fmtAbs(bucket.resetTime))]
              : [el('span', {}, n != null && n > 0 ? t('idle') : '')]),
          ]
        : [
            el('span', { class: `pill${burn > 0 ? ' burning' : ''}` }, t('unitsPerHour', { burn: burn.toFixed(2) })),
            el('span', {}, bucket.machines ? t('machines', { n: bucket.machines }) : t('noMachines')),
            runwayH != null && el('span', { class: runwayH < 12 ? 'crit' : runwayH < 48 ? 'warn' : '' }, t('runway', { t: fmtShort(runwayH * 3600_000) })),
          ],
    );
    const value = el('span', { class: `units-val ${lvl}` }, fmtInt(n), el('small', {}, credits ? t('unitCredits') : t('unitUnits')));
    return el('div', { class: 'qrow units' }, el('div', { class: 'qrow-head' }, el('span', { class: 'qrow-label' }, credits ? t('window.credits') : t('window.units')), value), meta);
  }

  /** 存储行：和别的桶相反，条子画的是"已用"；页面给了 Gmail / 云端硬盘 / 相册 明细时在条子下面压一行 */
  function storageRow(bucket) {
    const used = bucket.usedBytes;
    const total = bucket.totalBytes;
    const ratio = used != null && total ? Math.min(1, used / total) : null;
    const lvl = ratio == null ? 'off' : ratio >= 0.95 ? 'crit' : ratio >= 0.85 ? 'warn' : 'ok';
    const meta = el('span', { class: 'qrow-meta' }, used != null ? t(total ? 'storageRow' : 'storageRowNoTotal', { used: fmtBytes(used), total: fmtBytes(total) }) : '—');
    const value = el('span', { class: `qrow-val ${lvl}` }, ratio == null ? '—' : pct(ratio));
    const width = ratio == null ? 0 : Math.max(ratio * 100, 2.5);
    const bar = el('div', { class: `bar ${lvl}` }, el('i', { style: `width:${width}%` }));
    const node = el('div', { class: 'qrow storage' }, el('div', { class: 'qrow-head' }, el('span', { class: 'qrow-label' }, t('window.storage')), el('span', { class: 'qrow-right' }, meta, value)), bar);
    const parts = Array.isArray(bucket.parts) ? bucket.parts : [];
    if (parts.length) {
      const size = (id) => { const p = parts.find((x) => x.id === id); return p ? fmtBytes(p.usedBytes) : '—'; };
      node.append(el('div', { class: 'qrow-parts' }, t('storageParts', { gmail: size('gmail'), drive: size('drive'), photos: size('photos') })));
    }
    return node;
  }

  function bucketRow(bucket) {
    if (bucket.window === 'units' || bucket.window === 'credits') return unitsRow(bucket);
    if (bucket.window === 'storage') return storageRow(bucket);
    const lvl = levelOf(bucket.remaining);
    const val = displayValue(bucket);
    const daily = bucket.window === 'daily';
    const label = t(`window.${bucket.window}`) === `window.${bucket.window}` ? bucket.label : t(`window.${bucket.window}`);

    const meta = el('span', { class: 'qrow-meta' });
    if (bucket.remaining == null) {
      meta.append(t('weeklyExhausted'));
    } else if (bucket.resetTime) {
      meta.append(icon('clock'), el('span', { 'data-countdown': '', 'data-reset': bucket.resetTime }), ' · ', el('span', { 'data-abs': bucket.resetTime }, fmtAbs(bucket.resetTime)));
    } else {
      // 每日功能池没有刷新时间戳，只能给出剩余 credits
      meta.append(daily && bucket.credits != null ? t('dailyCredits', { n: fmtInt(bucket.credits) }) : '—');
    }

    const labelEl = el('span', { class: 'qrow-label' }, label);
    if (bucket.details?.length) {
      labelEl.title = bucket.details.map((d) => `${d.label} ${fmtInt(d.usage)}`).join(' · ');
    }
    if (bucket.description && bucket.remaining != null) meta.title = bucket.description;

    const valueEl = el('span', { class: `qrow-val ${lvl}` }, val == null ? '—' : pct(val));
    const width = val == null || val <= 0 ? 0 : Math.max(val * 100, 2.5);
    const bar = el('div', { class: `bar ${lvl}` }, el('i', { style: `width:${width}%` }));
    return el('div', { class: 'qrow' }, el('div', { class: 'qrow-head' }, labelEl, el('span', { class: 'qrow-right' }, meta, valueEl)), bar);
  }

  /** 折叠 / 展开面板里的某个分组，状态存到配置里，重启也记得 */
  function toggleGroup(groupId) {
    const collapsed = { ...(state.ui.collapsed || {}) };
    collapsed[groupId] = !collapsed[groupId];
    state.ui = { ...state.ui, collapsed };
    render();
    fetch('/api/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ui: { collapsed } }) }).catch(() => {});
  }

  function groupNode(group) {
    const headClass = group.id === '3p' ? 'g3p' : group.id === 'gemini-app' ? 'gapp' : group.id === 'colab' ? 'gcolab' : group.id === 'flow' ? 'gflow' : group.id === 'storage' ? 'gstorage' : '';
    const subText = state.ui.models ? (group.description || '').replace(/^Models within this group:\s*/i, '') : '';
    const collapsed = !!(state.ui.collapsed || {})[group.id];
    const name = t(`group.${group.id}`) === `group.${group.id}` ? group.name : t(`group.${group.id}`);
    const head = el(
      'button',
      { class: `group-head ${headClass}${collapsed ? ' collapsed' : ''}`, type: 'button', title: t('collapseTip') + (subText && subText !== group.description ? `\n${subText}` : ''), 'aria-expanded': String(!collapsed), onclick: () => toggleGroup(group.id) },
      el('i', { class: 'dot' }),
      el('span', { class: 'name' }, name),
      subText && subText !== group.description && !collapsed ? el('span', { class: 'sub' }, subText) : null,
      el('span', { class: 'chevron' }, icon('chevron')),
    );
    // 折叠时把各桶的剩余量压在名字后面，不展开也能看到数（5h 19% · 周 73% 这样）
    const brief = collapsed
      ? group.buckets
          .map((b) => {
            if (b.usedBytes != null) return b.totalBytes ? `${fmtBytes(b.usedBytes)} / ${fmtBytes(b.totalBytes)}` : fmtBytes(b.usedBytes);
            const v = b.remainingCount != null ? fmtInt(b.remainingCount) : b.remaining != null ? pctInt(b.remaining) : null;
            return v == null ? null : `${t(`short.${b.window}`)} ${v}`.trim();
          })
          .filter(Boolean)
          .join(' · ')
      : '';
    return el('div', { class: `group${collapsed ? ' collapsed' : ''}` }, head, brief ? el('span', { class: 'group-brief' }, brief) : null, ...(collapsed ? [] : group.buckets.map(bucketRow)));
  }

  /** 服务端的错误 → 当前语言的标题 / 提示（按错误码；没有的就用服务端原文） */
  function localizeError(err, provider) {
    if (!err) return { title: t('unknownError'), hint: null, code: '' };
    const code = err.code || '';
    const http = (err.message || '').match(/HTTP\s+(\d+)/)?.[1] || '?';
    const detail = (err.message || '').split(/[:：]/).slice(1).join(':').trim();
    const map = {
      BRIDGE_UNAUTH: { title: t('errBridgeUnauth'), hint: t('errBridgeUnauthHint', { url: { geminiApp: 'gemini.google.com/usage', colab: 'colab.research.google.com', flow: 'flow.google.com', storage: 'one.google.com/storage' }[provider] || '' }) },
      BRIDGE_NETWORK: { title: t('errBridgeNetwork', { detail }), hint: err.hint },
      GOOGLE_RATE: { title: t('errGoogleRate'), hint: null },
      GOOGLE_HTTP: { title: t('errGoogleHttp', { code: http }), hint: err.hint },
      GOOGLE_PARSE: { title: t('errGoogleParse'), hint: err.hint },
      COLAB_LOGIN: { title: t('errColabLogin'), hint: t('errColabLoginHint') },
      COLAB_PARSE: { title: t('errColabParse'), hint: err.hint },
      FLOW_LOGIN: { title: t('errFlowLogin'), hint: t('errFlowLoginHint') },
      FLOW_HTTP: { title: t('errFlowHttp', { code: http }), hint: err.hint },
      FLOW_PARSE: { title: t('errFlowParse'), hint: err.hint },
      STORAGE_LOGIN: { title: t('errStorageLogin'), hint: t('errStorageLoginHint') },
      STORAGE_PARSE: { title: t('errStorageParse'), hint: err.hint },
      INTERNAL: { title: t('errInternal'), hint: err.message },
      DISABLED: { title: t('off'), hint: null },
    };
    const hit = map[code];
    return hit ? { ...hit, code } : { title: err.message || t('unknownError'), hint: err.hint || null, code };
  }

  function errorBlock(err, { brief = false, provider = null } = {}) {
    // 装过扩展、只是还没轮到下一次同步：一行灰字，不催
    if (err?.code === 'BRIDGE_WAIT') {
      return el(
        'div',
        { class: 'error compact wait' },
        icon('clock'),
        el('div', { class: 'error-text' }, el('div', { class: 'error-title' }, brief ? t('waitBrief') : t('waitTitle'), !brief && err.hint ? el('div', { class: 'error-hint' }, err.hint) : null)),
      );
    }
    // 扩展还是旧版本：一行提示 + 按钮（按钮会复制扩展目录并打开 chrome://extensions，点 ⟳ 即可）
    if (err?.code === 'BRIDGE_UPDATE') {
      return el(
        'div',
        { class: 'error compact update' },
        icon('refresh'),
        el('div', { class: 'error-text' }, el('div', { class: 'error-title' }, t('updateTitle')), el('div', { class: 'error-hint' }, t('updateHint'))),
        isDesktop ? el('button', { class: 'btn primary', type: 'button', onclick: openBridgeGuide }, t('openExtensions')) : null,
      );
    }
    // 等浏览器桥接：压成一行（标题 + 一句提示 + 安装按钮）；几张卡片同时等时后面几张只留一行
    if (err?.code === 'BRIDGE_PENDING') {
      if (brief) {
        return el('div', { class: 'error compact brief' }, icon('alert'), el('div', { class: 'error-text' }, el('div', { class: 'error-title' }, t('pendingBrief'))));
      }
      return el(
        'div',
        { class: 'error compact' },
        icon('alert'),
        el('div', { class: 'error-text' }, el('div', { class: 'error-title' }, t('pendingTitle')), el('div', { class: 'error-hint' }, isDesktop ? t('pendingHintDesktop') : t('pendingHintWeb'))),
        isDesktop ? el('button', { class: 'btn primary', type: 'button', onclick: openBridgeGuide }, t('installBridge')) : null,
      );
    }
    const L = localizeError(err, provider);
    return el(
      'div',
      { class: 'error' },
      icon('alert'),
      el(
        'div',
        {},
        el('div', { class: 'error-title', title: L.code }, L.title),
        L.hint && el('div', { class: 'error-hint' }, L.hint),
        L.code !== 'DISABLED' && L.code.startsWith('BRIDGE_') && isDesktop ? el('button', { class: 'btn', type: 'button', onclick: openBridgeGuide }, t('reinstall')) : null,
        L.code !== 'DISABLED' && el('button', { class: 'btn', type: 'button', onclick: () => load(true) }, icon('refresh'), t('retry')),
      ),
    );
  }

  function skeleton() {
    return el('div', { class: 'skeleton' }, el('div', { class: 'line w35' }), el('div', { class: 'line' }), el('div', { class: 'line' }), el('div', { class: 'line w60' }));
  }

  function renderPanel(section, key, provider, { title, tag, briefError = false }) {
    const groups = provider?.ok ? provider.data.groups : [];
    const worst = groups.length ? groups.flatMap((g) => g.buckets).reduce((acc, b) => (b.remaining == null ? acc : acc == null || b.remaining < acc ? b.remaining : acc), null) : null;
    const stale = provider?.ok && provider.staleMinutes != null;
    const tagText = tag();
    const tagClass = !provider ? '' : stale ? 'stale' : provider.ok === false ? 'crit' : worst == null ? '' : levelOf(worst) === 'ok' ? '' : levelOf(worst);
    const head = el(
      'div',
      { class: 'panel-head' },
      el('div', { class: 'panel-title' }, el('i', { class: `dot ${provider ? provider.ok ? 'ok' : 'crit' : ''}` }), el('span', {}, title)),
      el(
        'span',
        { class: 'panel-right' },
        el('span', { class: `tag ${tagClass}`, title: stale ? staleTip(provider) : '' }, stale ? `${tagText} · ${fmtAgo(provider.staleMinutes)}` : tagText),
        // 卡片上的快捷入口：↗ 打开对应网页 / 本机应用
        el('button', { class: 'btn icon panel-link', type: 'button', title: t('openX', { name: title }), 'aria-label': t('openX', { name: title }), onclick: () => openTarget(PANEL_LINKS[key]) }, icon('external')),
      ),
    );
    section.replaceChildren(head);
    section.classList.toggle('stale', stale);
    if (!provider) return section.append(skeleton());
    if (!provider.ok) return section.append(errorBlock(provider.error, { brief: briefError, provider: key }));
    section.append(el('div', {}, ...groups.map(groupNode)));
  }

  function renderFooter() {
    if (state.error) {
      els.updatedAt.className = 'foot-meta err';
      els.updatedAt.textContent = state.error;
      return;
    }
    els.updatedAt.className = 'foot-meta';
    if (!state.data) {
      els.updatedAt.textContent = t('fetching');
      return;
    }
    const d = new Date(state.data.fetchedAt);
    // 紧凑模式下窗口很窄，只留时刻，别让右边的按钮把它挤成省略号
    // 紧凑模式下底栏挤着六个按钮，只留时刻；完整信息放 tooltip
    // 用户点了刷新、还没等到浏览器推来新数据：底栏提示一句，推送一到就恢复成时刻
    if (state.data.bridge?.refreshPending) {
      els.updatedAt.textContent = t('refreshPending');
      els.updatedAt.title = t('refreshPendingTip');
      return;
    }
    els.updatedAt.textContent = fmtClock(d).slice(0, 5);
    els.updatedAt.title = t('refreshEvery', { t: fmtClock(d), s: state.data.intervalSeconds });
  }

  function renderModeBtn() {
    els.modeBtn.replaceChildren(icon('eye'), t(state.mode === 'remaining' ? 'modeRemaining' : 'modeUsed'));
    els.modeBtn.title = t('modeTitle', { mode: t(state.mode === 'remaining' ? 'remaining' : 'used') });
  }

  /** 每秒走一次：所有带 data-countdown / data-short 的节点按 data-reset 重算 */
  function tick() {
    const now = Date.now();
    for (const node of document.querySelectorAll('[data-countdown],[data-short]')) {
      const iso = node.getAttribute('data-reset');
      if (!iso) {
        node.textContent = '';
        continue;
      }
      const ms = new Date(iso).getTime() - now;
      node.textContent = node.hasAttribute('data-short') ? fmtShort(ms) : fmtCountdown(ms);
    }
    // 绝对时间里的"今天/明天"跨天会变，一并刷新
    for (const node of document.querySelectorAll('.qrow-meta [data-abs], .units-meta [data-abs]')) node.textContent = fmtAbs(node.getAttribute('data-reset') || node.getAttribute('data-abs'));
  }

  /* ---------------- 壁纸 ---------------- */

  function applyWallpaper(name) {
    if (!name) {
      els.wallpaper.classList.remove('custom');
      els.wallpaperImg.removeAttribute('src');
      return;
    }
    els.wallpaperImg.src = `/wallpaper?t=${Date.now()}`;
    els.wallpaperImg.hidden = false;
    els.wallpaper.classList.add('custom');
  }

  /* ---------------- 设置 ---------------- */

  function renderBridgeStatus(info) {
    const on = !!info?.connected;
    const age = info?.ageSeconds;
    const ago = age == null ? '' : age < 60 ? t('agoSec', { n: age }) : fmtAgo(Math.round(age / 60));
    let text;
    if (!info) text = t('bridgeChecking');
    else if (info.outdated) text = t('bridgeOutdated');
    else if (on) text = t('bridgeConnected', { ago });
    else if (info.ageSeconds != null) text = t('bridgeClosed', { ago });
    else text = t('bridgeMissing');
    els.bridgeStatus.textContent = text;
    els.bridgeStatus.className = `account-status${on && !info?.outdated ? ' on' : info?.outdated ? ' warn' : ''}`;
  }

  let draftLinks = [];

  const linkName = (l) => (t(`linkNames.${l.id}`) === `linkNames.${l.id}` ? l.name : t(`linkNames.${l.id}`));

  function renderLinks() {
    els.linksList.replaceChildren(
      ...draftLinks.map((l, i) =>
        el(
          'div',
          { class: 'link-row' },
          el('span', { class: 'link-name', title: l.target }, linkName(l)),
          el(
            'span',
            { class: 'link-actions' },
            el('button', { class: 'btn', type: 'button', onclick: () => openTarget(l.target) }, t('linkOpen')),
            el('button', { class: 'btn icon', type: 'button', title: t('linkRemove'), 'aria-label': t('linkRemove'), onclick: () => { draftLinks = draftLinks.filter((_, j) => j !== i); renderLinks(); } }, icon('close')),
          ),
        ),
      ),
    );
  }

  async function openSettings() {
    els.formMsg.hidden = true;
    renderBridgeStatus(state.data?.bridge);
    try {
      const s = await (await fetch('/api/status', { cache: 'no-store' })).json();
      renderBridgeStatus(s.bridge);
      els.bridgeDirBtn.hidden = !isDesktop;
      els.fLang.value = lang;
      els.fInterval.value = s.config?.intervalSeconds || 60;
      els.fAgy.value = s.config?.antigravity?.agyPath || '';
      els.fAgyHint.replaceChildren(
        document.createTextNode(s.agy?.path ? t('agyFound', { p: s.agy.path }) : t('agyMissing')),
        document.createTextNode(t('agyHint')),
      );
      els.resetWallpaperBtn.disabled = !s.config?.wallpaper;
      els.resetWallpaperBtn.style.opacity = s.config?.wallpaper ? '' : '0.45';
      const ui = { ...UI_DEFAULTS, ...(s.config?.ui || {}) };
      for (const [k, node] of Object.entries(els.checks)) node.checked = !!ui[k];
      draftLinks = Array.isArray(s.config?.links) ? s.config.links.map((l) => ({ ...l })) : [];
      renderLinks();
    } catch (err) {
      showMsg(t('readStatusFailed', { m: err.message }));
    }
    els.modal.hidden = false;
    fitDialog();
    els.fLang.focus();
  }

  function closeSettings() {
    els.modal.hidden = true;
    els.bridgeModal.hidden = true;
    fitDialog();
  }

  /**
   * 桌面模式下窗口是贴着卡片大小的：弹窗打开时把卡片临时撑到弹窗需要的高度（不超过屏幕），
   * 关掉再缩回去，不然紧凑模式（不到 300px 高）里向导只能在一小块里滚。
   */
  function fitDialog() {
    if (!isDesktop) return;
    const open = !els.modal.hidden || !els.bridgeModal.hidden;
    const dialog = open ? (els.bridgeModal.hidden ? document.querySelector('#modal .dialog') : document.querySelector('#bridgeModal .dialog')) : null;
    if (!dialog) {
      document.documentElement.style.removeProperty('--dialog-min-h');
      return;
    }
    // 弹窗自己最多长到 100vh - 40：要的是它把内容全展开时的高度（scrollHeight + 上下边距）
    const need = Math.ceil(dialog.scrollHeight + 40 + 16);
    const work = window.screen.availHeight - 80;
    document.documentElement.style.setProperty('--dialog-min-h', `${Math.min(need, work)}px`);
  }

  /** 连接浏览器向导：商店安装（有地址才显示）/ 本机安装两条路，本机那条分步给按钮 */
  async function openBridgeGuide() {
    els.guideMsg.hidden = true;
    const storeUrl = state.data?.bridge?.storeUrl || '';
    els.guideStore.hidden = !storeUrl;
    els.guideLocalNum.textContent = storeUrl ? '2' : '1';
    els.guideStoreBtn.onclick = () => openTarget(storeUrl);
    els.guideExtDir.textContent = isDesktop ? (await bridge.state().catch(() => ({})))?.extensionDir || '' : 'extension/';
    els.bridgeModal.hidden = false;
    fitDialog();
  }

  function guideFeedback(text, ok = true) {
    els.guideMsg.hidden = false;
    els.guideMsg.className = `form-msg${ok ? ' ok' : ''}`;
    els.guideMsg.textContent = text;
  }

  function showMsg(text, ok = false) {
    els.formMsg.hidden = false;
    els.formMsg.className = `form-msg${ok ? ' ok' : ''}`;
    els.formMsg.textContent = text;
  }

  async function saveSettings(ev) {
    ev.preventDefault();
    const interval = Number(els.fInterval.value);
    if (!Number.isFinite(interval) || interval < 10) return showMsg(t('intervalTooShort'));
    const ui = {};
    for (const [k, node] of Object.entries(els.checks)) ui[k] = node.checked;
    ui.collapsed = state.ui.collapsed || {}; // 面板里折叠的分组跟着一起保存，别被这次保存冲掉
    ui.lang = els.fLang.value === 'en' ? 'en' : 'zh';
    try {
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ intervalSeconds: interval, antigravity: { agyPath: els.fAgy.value.trim() }, ui, links: draftLinks }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);
      closeSettings();
      await load(true);
    } catch (err) {
      showMsg(t('saveFailed', { m: err.message }));
    }
  }

  function addLink() {
    const name = els.linkName.value.trim();
    const target = els.linkTarget.value.trim();
    if (!name || !target || !(/^https?:\/\/\S+$/i.test(target) || /^[a-z]:\\.+\.exe$/i.test(target) || target === 'app:antigravity')) return showMsg(t('linkInvalid'));
    draftLinks.push({ id: `custom-${Date.now().toString(36)}`, name, target });
    els.linkName.value = '';
    els.linkTarget.value = '';
    els.formMsg.hidden = true;
    renderLinks();
  }

  async function uploadWallpaper(file) {
    if (!file) return;
    showMsg(t('savingWallpaper'));
    try {
      const res = await fetch('/api/wallpaper', { method: 'POST', body: file });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);
      applyWallpaper(json.wallpaper);
      if (state.data) state.data.wallpaper = json.wallpaper;
      els.resetWallpaperBtn.disabled = false;
      els.resetWallpaperBtn.style.opacity = '';
      els.fWallpaper.value = '';
      showMsg(t('wallpaperUpdated'), true);
    } catch (err) {
      showMsg(t('wallpaperUploadFailed', { m: err.message }));
    }
  }

  async function resetWallpaper() {
    try {
      const res = await fetch('/api/wallpaper', { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);
      applyWallpaper('');
      if (state.data) state.data.wallpaper = '';
      els.resetWallpaperBtn.disabled = true;
      els.resetWallpaperBtn.style.opacity = '0.45';
      showMsg(t('wallpaperResetDone'), true);
    } catch (err) {
      showMsg(t('opFailed', { m: err.message }));
    }
  }

  /** 紧凑模式一键切换（底栏最左边的按钮）：存到配置再刷新 */
  async function toggleCompact() {
    const compact = !state.ui.compact;
    state.ui = { ...state.ui, compact };
    render();
    try {
      await fetch('/api/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ui: { compact } }) });
    } catch {
      /* 存不下就只在本次生效 */
    }
  }

  /* ---------------- 事件 ---------------- */

  els.refreshBtn.addEventListener('click', () => load(true));
  els.compactBtn.addEventListener('click', toggleCompact);
  els.modeBtn.addEventListener('click', () => {
    state.mode = state.mode === 'remaining' ? 'used' : 'remaining';
    localStorage.setItem('qg:mode', state.mode);
    renderModeBtn();
    render();
  });
  els.settingsBtn.addEventListener('click', openSettings);
  els.settingsForm.addEventListener('submit', saveSettings);
  els.linkAddBtn.addEventListener('click', addLink);
  els.fWallpaper.addEventListener('change', () => uploadWallpaper(els.fWallpaper.files?.[0]));
  els.resetWallpaperBtn.addEventListener('click', resetWallpaper);
  for (const node of document.querySelectorAll('[data-close]')) node.addEventListener('click', closeSettings);
  els.guideCopyBtn.addEventListener('click', async () => {
    const dir = await bridge.copyExtensionDir().catch(() => null);
    if (dir) guideFeedback(t('guideCopied', { dir }));
  });
  els.guideOpenBtn.addEventListener('click', () => bridge.openExtensions());
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && (!els.modal.hidden || !els.bridgeModal.hidden)) closeSettings();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !state.data) return;
    const age = Date.now() - new Date(state.data.fetchedAt).getTime();
    if (age > (state.data.intervalSeconds || 60) * 1000) load();
  });

  /* ---------------- 桌面小组件模式（Electron） ---------------- */

  const bridge = window.quota || {};
  const isDesktop = !!bridge.desktop;

  function renderPin(pinned) {
    els.pinBtn.innerHTML = pinned ? ICON.pin : ICON.unpin;
    els.pinBtn.title = pinned ? t('pinOn') : t('pinOff');
    els.pinBtn.setAttribute('aria-label', els.pinBtn.title);
  }

  function applyMaxHeight(px) {
    if (Number.isFinite(px) && px > 0) document.documentElement.style.setProperty('--widget-max-height', `${Math.floor(px)}px`);
  }

  function initDesktop() {
    document.body.classList.add('desktop');
    const params = new URLSearchParams(location.search);
    document.documentElement.style.setProperty('--widget-width', `${Number(params.get('w')) || 470}px`);

    // 卡片多大，窗口就多大：主进程收到尺寸后会把窗口贴合卡片（外加投影边距）并重贴 DWM 模糊区域
    const report = () => {
      const r = els.card.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) bridge.resize(r.width, r.height);
    };
    new ResizeObserver(report).observe(els.card);
    window.addEventListener('load', report);

    bridge.onWidth((px) => document.documentElement.style.setProperty('--widget-width', `${px}px`));
    bridge.onRefresh((why) => load(why !== 'soft')); // 带 soft 的是配置变化 / 桥接来了新数据：只重新取数，不请浏览器再读一遍
    bridge.onState((s) => {
      renderPin(!!s.alwaysOnTop);
      applyMaxHeight(s.maxHeight);
    });
    bridge.state().then((s) => {
      renderPin(!!s.alwaysOnTop);
      applyMaxHeight(s.maxHeight);
    });
    els.pinBtn.addEventListener('click', () => bridge.togglePin());
    els.menuBtn.addEventListener('click', () => bridge.menu());
    els.menuBtn.innerHTML = ICON.menu;
    els.bridgeDirBtn.addEventListener('click', openBridgeGuide);
    bridge.onShowBridge(() => openBridgeGuide());

    /* 空白处：双击 = 展开 / 收起（紧凑模式），按住拖动 = 移动窗口。
       交互元素和设置弹窗不算空白；卡片主体上的按点只把滚动条让出来（拖动跳过，双击仍有效）；
       真拖动过（累计位移 >6px）的那一下不当双击。拖动本体在主进程（widget:drag-start）。 */
    const cardBody = $('#cardBody');
    const isBlank = (e) => !e.target.closest('button,input,select,textarea,label,a,.modal,.modal *');
    let dragOn = false, dragMoved = false, downX = 0, downY = 0;
    document.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || !isBlank(e) || e.target === cardBody) return;
      dragOn = true;
      dragMoved = false;
      downX = e.screenX;
      downY = e.screenY;
      bridge.dragStart();
    });
    document.addEventListener('mousemove', (e) => {
      if (dragOn && Math.abs(e.screenX - downX) + Math.abs(e.screenY - downY) > 6) dragMoved = true;
    });
    const endDrag = () => {
      if (!dragOn) return;
      dragOn = false;
      bridge.dragEnd();
    };
    document.addEventListener('mouseup', endDrag);
    window.addEventListener('blur', endDrag);
    document.addEventListener('dblclick', (e) => {
      if (e.button !== 0 || !isBlank(e)) return;
      if (dragMoved) {
        dragMoved = false; // 刚拖完窗口的松手不算双击
        return;
      }
      toggleCompact();
    });

    // 玻璃：主进程送来"窗口后方那一小块真实屏幕"（JPEG），对齐到卡片坐标后裁成圆角并模糊
    let behindUrl = null;
    bridge.onBehind(({ image, offsetX, offsetY, width, height }) => {
      const card = els.card.getBoundingClientRect();
      els.behind.style.left = `${offsetX - card.left}px`;
      els.behind.style.top = `${offsetY - card.top}px`;
      els.behind.style.width = `${width}px`;
      els.behind.style.height = `${height}px`;
      const next = URL.createObjectURL(new Blob([image], { type: 'image/jpeg' }));
      const prev = behindUrl;
      behindUrl = next;
      els.behindImg.addEventListener('load', () => prev && URL.revokeObjectURL(prev), { once: true });
      els.behindImg.src = next;
    });
  }

  /* ---------------- 启动 ---------------- */

  els.appIcon.innerHTML = ICON.sparkle;
  els.settingsBtn.innerHTML = ICON.settings;
  els.refreshBtn.innerHTML = ICON.refresh;
  els.closeBtn.innerHTML = ICON.close;
  document.querySelector('#bridgeModal .dialog-head .btn').innerHTML = ICON.close; // 向导的关闭按钮
  applyStaticI18n();
  renderModeBtn();
  renderCompactBtn();
  renderFooter();
  if (isDesktop) initDesktop();
  setInterval(tick, 1000);
  // 显示开关先于数据到位，避免隐藏的面板闪一下
  fetch('/api/status', { cache: 'no-store' })
    .then((r) => r.json())
    .then((s) => {
      applyUi({ ...UI_DEFAULTS, ...(s.config?.ui || {}) });
      state.links = Array.isArray(s.config?.links) ? s.config.links : [];
      if (!state.data) render();
    })
    .catch(() => {});
  load();
})();
