// AI Quota Bridge：用浏览器里现成的登录态读 AI 服务的额度，推给本机的 AI Quota 小组件（127.0.0.1）。
// 只读接口，cookie 不离开浏览器；推给小组件的只是响应文本（存储只推解析出的字节数），其余解析在小组件那边做。
//
// 为什么要站点标签页：扩展自己的 service worker 发出的请求没有页面的 Referer / Origin，Gemini 和 Flow 的接口会拒。
// 以前用 declarativeNetRequest 改请求头，商店审核对"改请求头"很敏感；现在改成在站点自己的页面里（bridge.js，
// 注入到 gemini.google.com / flow.google.com / colab.research.google.com）发同样的请求，头天然就是对的，不改任何请求头。
//
// 标签页怎么来（两种模式，弹窗里切换）：
// - 按需（默认）：不开常驻标签页。用户自己开着这些网站就借用他的标签页读；没开就不读，小组件继续显示上次的数据；
//   用户点小组件的 ⟳ 时，服务端在推送应答里带 refresh=true，扩展临时开一个标签页读完立刻关掉。
// - 常驻（keepTabs）：没开着的站点就建一个固定的后台标签页（只加载很轻的 robots.txt），Chrome 开着就每分钟自动同步。
const VER = 5; // 改了这里的读取逻辑就 +1，小组件据此提示"请在 chrome://extensions 重新加载扩展"
import { parseStoragePage } from './storage-page.js'; // 模块型 service worker（manifest 里 type: module）才能 import
const SIGNATURE = '2/5lDNmBrHIZkSoin7wYb4bP/STTnKMgWgTsrorauoKeg='; // Gemini 用量页背后的 UsagePageQuery
const VARIABLES = JSON.stringify({
  g1Request: { entrypoints: ['GEMINI_USAGE_SETTINGS_UPGRADE_BANNER'] },
  workspaceRequest: { recommendationsForSurfaceRequests: [] },
  includeUsageLimits: true,
});
const ACCOUNT_PREFIXES = ['', '/u/1', '/u/2', '/u/3']; // 多账号：先试默认账号
const PORTS = [47891, 47892, 47893, 47894, 47895];
const state = { lastPush: 0, lastError: '', port: null, intervalMinutes: 1, keepTabs: false, colabNeedsTab: false };

/** 需要页面同源请求的站点：origin 用来找/建标签页，bridgeUrl 是后台 / 临时标签页加载的轻量页面 */
const SITES = {
  gemini: { origin: 'https://gemini.google.com', bridgeUrl: 'https://gemini.google.com/robots.txt' },
  flow: { origin: 'https://flow.google.com', bridgeUrl: 'https://flow.google.com/robots.txt' },
  // colab 的 robots.txt 回 403（文档仍是 colab 同源，脚本照常注入），用 favicon 代替：也是同源文档，不会显示报错页
  colab: { origin: 'https://colab.research.google.com', bridgeUrl: 'https://colab.research.google.com/favicon.ico' },
};
const COLAB_URL = 'https://colab.research.google.com/tun/m/ccu-info?authuser=0';
const DEMAND_PERIOD_MIN = 0.5; // 按需模式每 30 秒看一眼服务端有没有"请刷新"的请求（Chrome 允许的最小值）

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const failed = (err) => ({ status: 0, body: '', error: String(err && err.message ? err.message : err) });

/** service worker 直接请求（不需要页面的那些：Colab 先试这条，Google One 存储页） */
async function readText(url, init) {
  const res = await fetch(url, { credentials: 'include', cache: 'no-store', ...init });
  return { status: res.status, url: res.url, body: await res.text() };
}

/* ---------------- 设置 ---------------- */

async function loadPrefs() {
  try {
    const p = await chrome.storage.local.get({ keepTabs: false, colabNeedsTab: false });
    state.keepTabs = !!p.keepTabs;
    state.colabNeedsTab = !!p.colabNeedsTab;
  } catch {
    /* 读不到就用默认 */
  }
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.keepTabs) state.keepTabs = !!changes.keepTabs.newValue;
  if (changes.colabNeedsTab) state.colabNeedsTab = !!changes.colabNeedsTab.newValue;
});

/** 按当前模式和服务端给的刷新间隔定闹钟：常驻模式跟着服务端走，按需模式固定 30 秒 */
async function scheduleAlarm(intervalSeconds) {
  const minutes = state.keepTabs ? Math.min(30, Math.max(DEMAND_PERIOD_MIN, (intervalSeconds || 60) / 60)) : DEMAND_PERIOD_MIN;
  if (minutes === state.intervalMinutes && state.lastPush) return;
  state.intervalMinutes = minutes;
  await chrome.alarms.create('poll', { periodInMinutes: minutes });
}

/* ---------------- 标签页 ---------------- */

const tempTabs = new Set(); // 本次推送临时开的标签页，读完就关
const lastCreated = new Set(); // 本次推送临时开了哪些站点的标签页（排错用）

/** 等标签页加载完（最多 timeoutMs），不切到前台 */
function tabReady(tabId, timeoutMs = 20000) {
  return new Promise((resolve) => {
    const done = () => {
      chrome.tabs.onUpdated.removeListener(listener);
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(done, timeoutMs);
    const listener = (id, info) => {
      if (id === tabId && info.status === 'complete') done();
    };
    chrome.tabs.onUpdated.addListener(listener);
    chrome.tabs.get(tabId).then((t) => t.status === 'complete' && done()).catch(done);
  });
}

const siteTabs = (kind) => chrome.tabs.query({ url: `${SITES[kind].origin}/*` }).catch(() => []);

/**
 * 拿到站点的一个标签页。优先用用户自己开着的；没有时：
 *  - 常驻模式，或 allowCreate（用户点了小组件的刷新）：开一个（常驻=固定后台；按需=临时，读完由 closeTempTabs 关掉）
 *  - 否则返回 null：这次跳过，小组件继续显示上次的数据
 */
async function ensureTab(kind, { allowCreate = false } = {}) {
  const site = SITES[kind];
  const tabs = await siteTabs(kind);
  let tab = tabs.find((t) => t.id >= 0 && !t.discarded) || tabs[0];
  let created = false;
  if (!tab) {
    if (!state.keepTabs && !allowCreate) return null;
    const windows = await chrome.windows.getAll();
    const host = windows.find((w) => w.type === 'normal' && w.state !== 'minimized') || windows.find((w) => w.type === 'normal');
    const keep = state.keepTabs;
    if (host) {
      tab = await chrome.tabs.create({ windowId: host.id, url: site.bridgeUrl, active: false, pinned: keep });
    } else {
      // Chrome 在后台跑着、一个窗口都没有：开一个最小化的窗口放标签页，别弹到用户面前
      const win = await chrome.windows.create({ url: site.bridgeUrl, focused: false, state: 'minimized' });
      tab = win.tabs[0];
      if (keep) await chrome.tabs.update(tab.id, { pinned: true }).catch(() => {});
    }
    created = true;
    if (!keep) {
      tempTabs.add(tab.id);
      lastCreated.add(kind); // 排错用：这一轮推送里哪些站点临时开了标签页
    }
  } else if (tab.discarded) {
    // 被内存节省器休眠了：唤醒后台标签页（不会切到前台）
    await chrome.tabs.reload(tab.id).catch(() => {});
  }
  if (created) {
    await tabReady(tab.id);
    // 没加载完（断网 / 被墙）：别往一个错误页发消息，直接报"标签页没加载出来"
    const t = await chrome.tabs.get(tab.id).catch(() => null);
    if (!t || t.status !== 'complete') return failed(new Error('TAB_TIMEOUT'));
  }
  chrome.tabs.update(tab.id, { autoDiscardable: false }).catch(() => {}); // 用到的标签页别被内存节省器休眠
  return tab;
}

async function closeTempTabs() {
  const ids = [...tempTabs];
  tempTabs.clear();
  await Promise.all(ids.map((id) => chrome.tabs.remove(id).catch(() => {})));
}

/** 在站点页面里发同源请求：把请求交给那个标签页里的 bridge.js，拿回 { status, url, body }；没有可用标签页返回 null */
async function viaTab(kind, payload, { allowCreate = false } = {}) {
  const tab = await ensureTab(kind, { allowCreate });
  if (!tab) return null;
  if (tab.error) return tab; // 标签页没加载出来
  let lastErr = null;
  for (let i = 0; i < 4; i++) {
    try {
      const r = await chrome.tabs.sendMessage(tab.id, { type: 'aq:read', kind, ...payload });
      if (r === undefined) throw new Error('no response from page'); // 页面脚本还没注入时 Chrome 会给 undefined 而不是报错
      return r;
    } catch (err) {
      lastErr = err; // "Receiving end does not exist"：页面刚加载完，脚本还没注入，稍等重试
      await sleep(600);
    }
  }
  return failed(new Error(`TAB:${lastErr && lastErr.message ? lastErr.message : lastErr}`));
}

async function tabsSnapshot() {
  const out = {};
  await Promise.all(Object.entries(SITES).map(async ([kind]) => (out[kind] = (await siteTabs(kind)).length)));
  return out;
}

/* ---------------- 各项读取 ---------------- */

/** Gemini App：未登录时返回 401 / 200 但带 rejectionReason，所以多账号逐个试，取第一个带 pools 的 */
async function readGemini(opts) {
  let last = null;
  for (const prefix of ACCOUNT_PREFIXES) {
    const url = `https://gemini.google.com${prefix}/_/BardChatUi/graphql/schemas/GEMINI_WEB_GRAPHQL/executeQuery?query_signature=${encodeURIComponent(SIGNATURE)}&variables=${encodeURIComponent(VARIABLES)}`;
    try {
      const r = await viaTab('gemini', { url }, opts);
      if (!r) return null;
      last = r;
      if (r.status === 200 && /"pools"\s*:/.test(r.body)) return { ...r, account: prefix || '/u/0' };
      if (r.status === 0 || r.status === 401 || r.status === 403 || r.status === 429 || r.status >= 500) break;
    } catch (err) {
      last = failed(err);
      break;
    }
  }
  return last ? { ...last, account: '/u/0' } : null;
}

/** Colab 计算单元：官方 colab CLI 读的就是这个接口。先从 service worker 直接请求（快，不用开标签页）；被拒再借 colab 的标签页发同源请求 */
let lastColabDirect = null; // 最近一次直接请求为什么不行（排错用）
async function readColab(opts) {
  const init = { headers: { Accept: 'application/json', 'X-Colab-Client-Agent': 'colab-cli' } };
  // Google 的批量接口前面有 XSSI 防护前缀 ")]}'\n"，后面才是 JSON
  const isJson = (r) => r && r.status === 200 && /^\s*(\)\]\}'\s*)?\{/.test(r.body || '');
  const direct = await readText(COLAB_URL, init).catch((err) => failed(err));
  if (isJson(direct)) {
    if (state.colabNeedsTab) {
      state.colabNeedsTab = false; // 直接请求又行了
      chrome.storage.local.set({ colabNeedsTab: false }).catch(() => {});
    }
    return { ...direct, via: 'direct' };
  }
  // 直接请求不行：记一下为什么（状态码 / 错误名），排错用；然后借标签页。直接请求时好时坏，所以每次都先试它
  lastColabDirect = { directStatus: direct.status, directError: direct.error || null, directLen: (direct.body || '').length };
  const via = await viaTab('colab', { url: COLAB_URL }, opts);
  if (!via) return null; // 按需模式没开着的 colab 标签页：这次跳过，服务端保留上次的值
  if (!state.colabNeedsTab && isJson(via)) {
    state.colabNeedsTab = true; // 只是给弹窗 / 排错看的提示，不代表以后不再试直接请求
    chrome.storage.local.set({ colabNeedsTab: true }).catch(() => {});
  }
  return { ...via, via: 'tab' };
}

/** Flow 积分：页面脚本里做（先 GET 首页拿 token 再 POST nzlxg，见 bridge.js） */
async function readFlow(opts) {
  return viaTab('flow', {}, opts).catch((err) => failed(err));
}

/**
 * Google One 存储用量：读 one.google.com/storage/（www.google.com/settings/storage 也会跳到这里）。
 * 这一页是服务端渲染的，总量、各产品用量、已用量都在源码里（解析见 storage-page.js），只推数字；页面本身不下发。
 * service worker 直接请求就行，不需要标签页。每 5 次推送读一次（页面较大）。
 */
async function readStorage() {
  const out = { status: 0, usedBytes: null, totalBytes: null, plan: '', parts: [], probe: {} };
  try {
    const r = await readText('https://one.google.com/storage/', { headers: { Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' } });
    out.status = r.status;
    out.signedOut = /accounts\.google\.com/.test(r.url || '');
    Object.assign(out, parseStoragePage(r.body));
    out.probe = { status: r.status, len: r.body.length, host: (r.url || '').split('/')[2] || '', total: out.totalBytes != null, used: out.usedBytes != null, parts: out.parts.length };
  } catch (err) {
    out.error = String(err && err.message ? err.message : err);
  }
  return out;
}

/* ---------------- 推送 ---------------- */

let pushCount = 0;
let storageCache = null;
let pushing = null;
const lastReads = {}; // 每一项最近一次读到的 { status, error, ms, via }，弹窗 / 排错用；不含响应内容
const noteRead = (kind, r, via, t0) => {
  lastReads[kind] = r === null ? { skipped: true, via: via || '', ms: Date.now() - t0 } : { status: r ? Number(r.status) || 0 : null, error: (r && r.error) || null, skipped: false, via: via || '', ms: Date.now() - t0 };
  return r;
};

/**
 * 读一轮并推给小组件。manual = 用户点了小组件的刷新：允许临时开标签页。
 * 某一项因为没有可用标签页读不到时为 null：推过去是 null，服务端会保留上一次的结果（不当作错误）。
 */
async function push({ manual = false } = {}) {
  if (pushing) return pushing;
  pushing = (async () => {
    pushCount += 1;
    const opts = { allowCreate: manual };
    const t0 = Date.now();
    lastCreated.clear();
    let geminiApp, colab, flow;
    try {
      // 每一项单独兜底：一项读崩了（API 报错等）只让它变成错误结果，别让整轮推送（含其它项）都发不出去
      const safe = (kind, fn) =>
        fn().catch((err) => {
          console.error(`read ${kind} failed`, err);
          return failed(err);
        });
      [geminiApp, colab, flow] = await Promise.all([
        safe('geminiApp', () => readGemini(opts)).then((r) => noteRead('geminiApp', r, 'tab', t0)),
        safe('colab', () => readColab(opts)).then((r) => noteRead('colab', r, r && r.via ? r.via : lastColabDirect ? 'direct-fail' : 'direct', t0)),
        safe('flow', () => readFlow(opts)).then((r) => noteRead('flow', r, 'tab', t0)),
      ]);
      // readColab 的结果上带的 via 只是给 noteRead 用的，别推进 payload
      if (colab && colab.via) {
        const { via, ...rest } = colab;
        colab = rest;
      }
    } finally {
      await closeTempTabs();
    }
    if (!storageCache || pushCount % 5 === 1) storageCache = await readStorage();
    noteRead('storage', storageCache, 'direct', t0);
    if (lastColabDirect) lastReads.colab = { ...(lastReads.colab || {}), ...lastColabDirect }; // 直接请求为什么不行：只要状态码 / 错误名 / 长度，不要响应内容
    lastColabDirect = null;
    state.lastManual = manual;
    state.lastCreated = [...lastCreated];
    const payload = { source: 'extension', ver: VER, at: new Date().toISOString(), manual, reads: lastReads, created: [...lastCreated], geminiApp, colab, flow, storage: storageCache };
    const ports = state.port ? [state.port, ...PORTS.filter((p) => p !== state.port)] : PORTS;
    for (const port of ports) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/bridge`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        if (!res.ok) continue;
        const json = await res.json().catch(() => ({}));
        state.port = port;
        state.lastPush = Date.now();
        state.lastError = '';
        scheduleAlarm(json.intervalSeconds);
        // 用户点了小组件的刷新：这轮可能跳过了没开标签页的项目，等这一轮收尾后临时开标签页再读一轮
        if (json.refresh && !manual) setTimeout(() => push({ manual: true }), 1500);
        return;
      } catch {
        /* 这个端口没有小组件在听，换下一个 */
      }
    }
    state.lastError = chrome.i18n.getMessage('notConnected');
  })();
  const result = pushing;
  pushing.finally(() => (pushing = null));
  return result;
}

const status = async () => ({ lastPush: state.lastPush, lastError: state.lastError, port: state.port, keepTabs: state.keepTabs, lastManual: !!state.lastManual, created: state.lastCreated || [], reads: lastReads, colabDirect: lastColabDirect, colabNeedsTab: state.colabNeedsTab, tabs: await tabsSnapshot() });

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create('poll', { periodInMinutes: state.intervalMinutes, delayInMinutes: 0 });
  loadPrefs().then(() => push());
});
chrome.runtime.onStartup.addListener(() => loadPrefs().then(() => push()));
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'poll') push();
});
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg === 'status') {
    status().then(sendResponse);
    return true;
  }
  if (msg === 'poll-now') {
    push({ manual: true })
      .then(status)
      .then(sendResponse, async (err) => {
        // 同步过程抛了异常：原始报错只记在 service worker 控制台，弹窗里显示一句人话
        console.error('[AI Quota Bridge] push failed', err);
        sendResponse({ ...(await status()), lastError: chrome.i18n.getMessage('syncFailed') });
      });
    return true;
  }
  if (msg && msg.type === 'set-keep-tabs') {
    state.keepTabs = !!msg.value;
    chrome.storage.local.set({ keepTabs: !!msg.value }).catch(() => {});
    scheduleAlarm().then(() => sendResponse({ keepTabs: state.keepTabs }));
    return true;
  }
});
loadPrefs();
