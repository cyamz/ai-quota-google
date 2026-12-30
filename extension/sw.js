// AI Quota Google 浏览器桥接：在浏览器里用现成的 Google 登录态读四样东西，推给本机的 AI Quota Google 小组件。
// 只读接口，cookie 不离开浏览器；每次只把响应文本（存储只推已用字节数）POST 到 127.0.0.1 的本地服务，解析在小组件那边做。
const VER = 3; // 改了这里的读取逻辑就 +1，小组件据此提示"请在 chrome://extensions 重新加载扩展"
const SIGNATURE = '2/5lDNmBrHIZkSoin7wYb4bP/STTnKMgWgTsrorauoKeg='; // Gemini 用量页背后的 UsagePageQuery
const VARIABLES = JSON.stringify({
  g1Request: { entrypoints: ['GEMINI_USAGE_SETTINGS_UPGRADE_BANNER'] },
  workspaceRequest: { recommendationsForSurfaceRequests: [] },
  includeUsageLimits: true,
});
const ACCOUNT_PREFIXES = ['', '/u/1', '/u/2', '/u/3']; // 多账号：先试默认账号
const PORTS = [47891, 47892, 47893, 47894, 47895];
const state = { lastPush: 0, lastError: '', port: null, intervalMinutes: 1 };

// 注意：service worker 里 fetch 的 referrer 选项会被 Chrome 忽略（实测不带 Referer），
// 而 Gemini / Flow 的接口要看 Referer / Origin，所以由 rules.json 里的 declarativeNetRequest 规则补上。
async function readText(url, init) {
  const res = await fetch(url, { credentials: 'include', cache: 'no-store', ...init });
  return { status: res.status, url: res.url, body: await res.text() };
}

const failed = (err) => ({ status: 0, body: '', error: String(err && err.message ? err.message : err) });

/** Gemini App：未登录时返回 401 / 200 但带 rejectionReason，所以多账号逐个试，取第一个带 pools 的 */
async function readGemini() {
  let last = null;
  for (const prefix of ACCOUNT_PREFIXES) {
    const url = `https://gemini.google.com${prefix}/_/BardChatUi/graphql/schemas/GEMINI_WEB_GRAPHQL/executeQuery?query_signature=${encodeURIComponent(SIGNATURE)}&variables=${encodeURIComponent(VARIABLES)}`;
    try {
      const r = await readText(url, { headers: { Accept: 'application/json' } });
      last = r;
      if (r.status === 200 && /"pools"\s*:/.test(r.body)) return { ...r, account: prefix || '/u/0' };
      if (r.status === 401 || r.status === 403 || r.status === 429 || r.status >= 500) break;
    } catch (err) {
      last = failed(err);
      break;
    }
  }
  return { ...(last || { status: 0, body: '' }), account: '/u/0' };
}

/** Colab 计算单元：官方 colab CLI 读的就是这个接口 */
async function readColab() {
  try {
    return await readText('https://colab.research.google.com/tun/m/ccu-info?authuser=0', {
      headers: { Accept: 'application/json', 'X-Colab-Client-Agent': 'colab-cli' },
    });
  } catch (err) {
    return failed(err);
  }
}

/** 从 Flow 首页的 WIZ_global_data 里取 token（"SNlM0e":"..." 这类） */
const wiz = (html, key) => {
  const m = new RegExp(`"${key}":"([^"]*)"`).exec(html);
  return m ? m[1] : null;
};

/**
 * Flow 积分：页面自己用 batchexecute 的 nzlxg 读余额。先 GET 首页拿 XSRF token（at）、会话 id 和 build label，
 * 再 POST。没有 SNlM0e 就是没登录（或没开通 Flow）。线路照 gflow-cli 摸清的样子。
 */
async function readFlow() {
  let shell;
  try {
    shell = await readText('https://flow.google.com/', { headers: { Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' } });
  } catch (err) {
    return failed(err);
  }
  const at = wiz(shell.body, 'SNlM0e');
  if (!at) return { status: shell.status === 200 ? 401 : shell.status, body: '', error: 'FLOW_SIGNED_OUT' };
  const fsid = wiz(shell.body, 'FdrFJe') || '';
  const bl = wiz(shell.body, 'cfb2h') || '';
  const query = new URLSearchParams({ rpcids: 'nzlxg', 'source-path': '/', bl, 'f.sid': fsid, hl: 'en', _reqid: String(1000 + Math.floor(Math.random() * 9000)), rt: 'c' });
  const body = new URLSearchParams({ 'f.req': JSON.stringify([[['nzlxg', '[]', null, 'generic']]]), at });
  try {
    return await readText(`https://flow.google.com/_/AiSandboxAngularFrontend/data/batchexecute?${query}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', 'X-Same-Domain': '1' },
      body: body.toString(),
    });
  } catch (err) {
    return failed(err);
  }
}

/**
 * Google One 存储已用量。三个来源，谁能读出来用谁：
 *  1) Drive 网页 HTML 里内嵌的 window['_DRIVE_ivd'] = '["en","<已用字节>"]'；
 *  2) https://www.google.com/settings/storage 页面上的 "143 GB of 2 TB"；
 *  3) https://one.google.com/storage/ 页面上同样的写法。
 * 页面本身不下发，只推数字（已用字节、"X of Y" 对）。每 5 次推送读一次（页面较大）。
 */
const SIZE_PAIR_RE = /(\d+(?:[.,]\d+)?)\s*(TB|GB|MB)\s*(?:of|\/)\s*(\d+(?:[.,]\d+)?)\s*(TB|GB|MB)/gi;
const pairsOf = (html) => [...String(html || '').matchAll(SIZE_PAIR_RE)].slice(0, 3).map((m) => [m[1], m[2].toUpperCase(), m[3], m[4].toUpperCase()]);
const IVDED_RE = /_DRIVE_ivd[^\d]{0,60}(\d{8,})/;

async function readStorage() {
  const out = { status: 0, usedBytes: null, pairs: [], probe: {} };
  try {
    const d = await readText('https://drive.google.com/drive/my-drive/', { headers: { Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' } });
    out.status = d.status;
    out.signedOut = /accounts\.google\.com/.test(d.url || '');
    const ivd = IVDED_RE.exec(d.body);
    out.probe.drive = { len: d.body.length, ivd: !!ivd, host: (d.url || '').split('/')[2] || '' };
    if (ivd) out.usedBytes = Number(ivd[1]);
    out.pairs.push(...pairsOf(d.body));
  } catch (err) {
    out.probe.drive = { error: String(err && err.message ? err.message : err) };
  }
  if (out.usedBytes == null) {
    for (const [key, url] of [['settings', 'https://www.google.com/settings/storage'], ['one', 'https://one.google.com/storage/']]) {
      try {
        const r = await readText(url, { headers: { Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' } });
        const pairs = pairsOf(r.body);
        out.probe[key] = { status: r.status, len: r.body.length, host: (r.url || '').split('/')[2] || '', pairs: pairs.length };
        out.pairs.push(...pairs);
      } catch (err) {
        out.probe[key] = { error: String(err && err.message ? err.message : err) };
      }
    }
  }
  return out;
}

let pushCount = 0;
let storageCache = null;

async function push() {
  pushCount += 1;
  const [geminiApp, colab, flow] = await Promise.all([readGemini(), readColab(), readFlow()]);
  if (!storageCache || pushCount % 5 === 1) storageCache = await readStorage();
  const payload = { source: 'extension', ver: VER, at: new Date().toISOString(), geminiApp, colab, flow, storage: storageCache };
  const ports = state.port ? [state.port, ...PORTS.filter((p) => p !== state.port)] : PORTS;
  for (const port of ports) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/bridge`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!res.ok) continue;
      const json = await res.json().catch(() => ({}));
      state.port = port;
      state.lastPush = Date.now();
      state.lastError = '';
      if (Number.isFinite(json.intervalSeconds)) {
        const minutes = Math.min(30, Math.max(0.5, json.intervalSeconds / 60));
        if (minutes !== state.intervalMinutes) {
          state.intervalMinutes = minutes;
          await chrome.alarms.create('poll', { periodInMinutes: minutes });
        }
      }
      return;
    } catch {
      /* 这个端口没有小组件在听，换下一个 */
    }
  }
  state.lastError = chrome.i18n.getMessage('notConnected');
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create('poll', { periodInMinutes: state.intervalMinutes, delayInMinutes: 0 });
  push();
});
chrome.runtime.onStartup.addListener(push);
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'poll') push();
});
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg === 'status') {
    sendResponse({ lastPush: state.lastPush, lastError: state.lastError, port: state.port });
  } else if (msg === 'poll-now') {
    push().then(() => sendResponse({ lastPush: state.lastPush, lastError: state.lastError, port: state.port }));
    return true;
  }
});
