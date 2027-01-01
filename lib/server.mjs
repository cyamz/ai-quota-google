// 可复用的本地服务：浏览器模式（server.mjs）和桌面小组件（desktop/main.mjs）共用。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { STORE_URL, saveConfig, PUBLIC_DIR, CONFIG_DIR, ROOT, DEFAULTS } from './config.mjs';
import { fetchAntigravity, findAgyPath } from './providers/antigravity.mjs';
import { parseGeminiUsage, normalizeGeminiApp, geminiAppError } from './providers/gemini-app.mjs';
import { parseCcuInfo, normalizeColab, colabError } from './providers/colab.mjs';
import { parseFlowCredits, normalizeFlow, flowError } from './providers/flow.mjs';
import { normalizeStorage, totalForTier, storageError } from './providers/storage.mjs';

const DEFAULTS_UI = DEFAULTS.ui;
const BRIDGE_FRESH_MS = 3 * 60_000; // 扩展每分钟推一次，超过这个时间没推送就当浏览器关了（继续显示最后一次的数据，标过期）

export const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
};

// 只接受本机回环 Host，挡掉 DNS rebinding 之类的把戏（接口里能改配置）
const HOST_RE = /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i;

function sendJson(res, status, body) {
  const s = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(s),
  });
  res.end(s);
}

function serveFile(res, file) {
  fs.readFile(file, (err, buf) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not Found');
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': buf.length,
      'Cache-Control': 'no-cache',
    });
    res.end(buf);
  });
}

function readBody(req, limit = 25 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(Object.assign(new Error('请求体过大'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sniffImage(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.subarray(0, 4).toString('latin1') === '\x89PNG') return 'png';
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
  if (buf.subarray(0, 4).toString('latin1') === 'GIF8') return 'gif';
  if (buf.subarray(4, 8).toString('latin1') === 'ftyp' && buf.subarray(8, 12).toString('latin1') === 'avif') return 'avif';
  return null;
}

function disabledProvider() {
  return { ok: false, fetchedAt: new Date().toISOString(), source: null, data: null, error: { code: 'DISABLED', message: '已在设置中关闭', hint: null } };
}

/**
 * 创建服务实例。config 由调用方持有，通过 setConfig 注入更新。
 * Gemini App 用量 / Colab 计算单元 / Flow 积分 / Google One 存储来自浏览器桥接扩展（extension/）的 POST /api/bridge：
 * 扩展在浏览器里用现成的 Google 登录态读接口，只把响应文本推过来，这里解析。
 * onBridge(info)：每次收到推送后回调一次，桌面小组件用它让界面立刻刷新。
 * 返回 { server, setConfig, clearCache, collectQuota, status, publicConfig }
 */
export function createServer(initialConfig, { onBridge } = {}) {
  let config = initialConfig;
  const cache = new Map(); // provider → { expiresAt, promise }；同一时刻只打一次上游
  // 浏览器桥接最近一次推送；itemAt 记每一项最后一次真正读到的时刻（按需模式下某项没有可用标签页会被跳过，保留上一次的值）
  let bridge = { at: 0, ver: 0, geminiApp: null, colab: null, flow: null, storage: null, itemAt: {}, reads: {}, created: [], manual: false };
  let refreshRequested = false; // 用户点了小组件的刷新：下一次推送的应答里带 refresh=true，扩展会临时开标签页再读一轮
  const lastGood = new Map(); // provider → 最近一次解析成功的结果；桥接断了先继续显示它（标"过期"），不清空
  // 和 extension/sw.js 里的 VER 对应：推送里的 ver 比它小就提示用户在 chrome://extensions 重新加载扩展
  const BRIDGE_VER = 5;

  function cached(name, ttlSeconds, producer) {
    const hit = cache.get(name);
    if (hit && hit.expiresAt > Date.now()) return hit.promise;
    const entry = { expiresAt: Number.POSITIVE_INFINITY, promise: null };
    entry.promise = Promise.resolve()
      .then(producer)
      .then(
        (res) => {
          entry.expiresAt = Date.now() + (res.ok ? ttlSeconds * 1000 : 10_000); // 失败结果短缓存，便于尽快重试
          return res;
        },
        (err) => {
          entry.expiresAt = Date.now() + 10_000;
          return { ok: false, fetchedAt: new Date().toISOString(), source: null, data: null, error: { code: 'INTERNAL', message: String(err?.message || err) } };
        },
      );
    cache.set(name, entry);
    return entry.promise;
  }

  function uiFlags() {
    return { ...DEFAULTS_UI, ...(config.ui || {}) };
  }

  // 从没收到过推送：从没装过扩展 → 教怎么装；装过（最近 7 天推过）→ 只是还没轮到下一次同步，别催
  const BRIDGE_PENDING = (source) => {
    const seen = Number(config.bridge?.lastSeen) || 0;
    const installed = seen > 0 && Date.now() - seen < 7 * 86_400_000;
    return {
      ok: false,
      fetchedAt: new Date().toISOString(),
      source,
      data: null,
      error: installed
        ? { code: 'BRIDGE_WAIT', message: '等待浏览器桥接同步…', hint: '开着 Chrome 就会每分钟推一次；一直没动静就右键小组件 → 「安装浏览器桥接扩展…」检查一下' }
        : {
            code: 'BRIDGE_PENDING',
            message: '等待浏览器桥接数据',
            hint: '在 Chrome 打开 chrome://extensions → 右上角开「开发者模式」→「加载已解压的扩展程序」→ 选项目的 extension 目录；浏览器开着就会每分钟同步一次',
          },
    };
  };

  const bridgeAge = () => (bridge.at ? Date.now() - bridge.at : Infinity);
  // 扩展随推送带来的"每一项是怎么读的"（跳过 / 走标签页 / 直接请求，HTTP 状态、错误、耗时）：只保留这几个元信息字段，别把任意内容存下来
  const READ_KEYS = ['status', 'error', 'skipped', 'via', 'ms', 'directStatus', 'directError', 'directLen'];
  const sanitizeReads = (reads) => {
    const out = {};
    if (!reads || typeof reads !== 'object') return out;
    for (const [key, val] of Object.entries(reads)) {
      if (!/^\w{1,20}$/.test(key) || !val || typeof val !== 'object') continue;
      const item = {};
      for (const k of READ_KEYS) {
        const v = val[k];
        if (typeof v === 'number' || typeof v === 'boolean') item[k] = v;
        else if (typeof v === 'string') item[k] = v.slice(0, 120);
      }
      out[key] = item;
    }
    return out;
  };
  // 这一轮推送里扩展临时开了哪些站点的标签页（gemini / flow / colab）
  const sanitizeKinds = (list) => (Array.isArray(list) ? list.filter((k) => typeof k === 'string' && /^(gemini|flow|colab)$/.test(k)) : []);
  // 每一项最后一次真正读到的时刻距今几秒、以及那次读到的 HTTP 状态 / 错误（按需模式下没读到的不更新时刻）。只有元信息，不含响应内容
  const bridgeItems = () =>
    Object.fromEntries(
      ['geminiApp', 'colab', 'flow', 'storage'].map((key) => {
        const item = bridge[key];
        const at = bridge.itemAt[key] || 0;
        return [key, { ageSeconds: at ? Math.round((Date.now() - at) / 1000) : null, status: item ? Number(item.status) || 0 : null, error: (item && item.error) || null, ...(bridge.reads && bridge.reads[key]) || {} }];
      }),
    );
  const bridgeInfo = () => ({
    connected: bridgeAge() < BRIDGE_FRESH_MS,
    ageSeconds: bridge.at ? Math.round(bridgeAge() / 1000) : null,
    ver: bridge.ver || null,
    outdated: !!bridge.at && (bridge.ver || 0) < BRIDGE_VER,
    refreshPending: refreshRequested && !!bridge.at,
    items: bridgeItems(),
    created: bridge.created || [],
    manual: !!bridge.manual,
  });

  /**
   * 每一项最后一次成功的结果落一份盘（config/bridge-cache.json，只有解析后的数字；桥接四项 + agy），
   * 重启小组件也不用等下一分钟，浏览器 / Antigravity 没开时也能先显示上次的。文件名沿用旧的，别让用户已有的缓存失效。
   */
  const BRIDGE_CACHE_FILE = path.join(CONFIG_DIR, 'bridge-cache.json');
  let cacheSavedAt = 0;
  let cacheWrittenAt = 0;
  try {
    const saved = JSON.parse(fs.readFileSync(BRIDGE_CACHE_FILE, 'utf8'));
    cacheSavedAt = Number(saved.savedAt) || 0;
    for (const [k, v] of Object.entries(saved.items || {})) if (v && v.ok && v.data) lastGood.set(k, v);
  } catch {
    /* 没有缓存文件 */
  }
  const saveBridgeCache = () => {
    if (!lastGood.size || Date.now() - cacheWrittenAt < 60_000) return;
    cacheWrittenAt = Date.now();
    cacheSavedAt = Date.now();
    try {
      fs.mkdirSync(CONFIG_DIR, { recursive: true });
      fs.writeFileSync(BRIDGE_CACHE_FILE, JSON.stringify({ savedAt: cacheSavedAt, items: Object.fromEntries(lastGood) }));
    } catch {
      /* 写不进去不影响显示 */
    }
  };

  /**
   * 桥接数据的统一入口：新鲜就解析（成功的结果记下来）；断了（浏览器关了）就继续给最后一次成功的结果，
   * 标上 stale / staleMinutes 让界面显示"N 分钟前"；一次都没成功过才返回等待/安装提示。
   */
  function fromBridge(name, source, parse) {
    // 新鲜度按项算：按需模式下扩展可能跳过没有可用标签页的项（推 null，保留上次的值和时刻）
    const itemAt = bridge.itemAt[name] || 0;
    if (itemAt && Date.now() - itemAt <= BRIDGE_FRESH_MS) {
      const r = parse();
      if (r.ok) lastGood.set(name, r);
      return r;
    }
    const last = lastGood.get(name);
    // "多久以前的"优先按这项自己最后一次读到的时刻算：重启后按需模式一直跳过的项，不能拿"刚收到推送"冒充新鲜
    const since = itemAt || Date.parse(last?.fetchedAt || '') || bridge.at || cacheSavedAt;
    if (last && since) return { ...last, stale: true, staleMinutes: Math.max(1, Math.round((Date.now() - since) / 60_000)) };
    return BRIDGE_PENDING(source);
  }

  /**
   * 本机数据源（agy）的同一套逻辑：读到就记进 lastGood；读不到（Antigravity 没开、没登录、接口 EOF、超时…）
   * 不拿"数据源离线"把数字顶掉，而是继续给最后一次成功的结果，标 stale / staleMinutes，
   * 原因放进 staleError 供界面提示；一次都没成功过才把错误原样返回。
   */
  async function fromLocal(name, produce) {
    const r = await produce();
    if (r.ok) {
      lastGood.set(name, r);
      return r;
    }
    const last = lastGood.get(name);
    const since = Date.parse(last?.fetchedAt || '') || 0;
    if (!last || !since) return r;
    const err = r.error || {};
    return { ...last, stale: true, staleMinutes: Math.max(1, Math.round((Date.now() - since) / 60_000)), staleError: { code: err.code || 'ERROR', message: err.message || '', hint: err.hint || null } };
  }

  /** Gemini App：解析桥接推来的 executeQuery 响应 */
  const GEMINI_UNAUTH = () => geminiAppError('BRIDGE_UNAUTH', 'Chrome 里的 Google 账号读不到 Gemini 用量', '在装了桥接扩展的那个 Chrome 里打开 gemini.google.com/usage 看能不能显示');
  function parseGeminiAppBridge() {
    const r = bridge.geminiApp || { status: 0, body: '' };
    if (r.error) return geminiAppError('BRIDGE_NETWORK', `浏览器里请求 Gemini 失败：${r.error}`);
    if (r.status === 401 || r.status === 403) return GEMINI_UNAUTH(); // 没登录时 Google 直接回 401 页面
    if (r.status === 429) return geminiAppError('GOOGLE_RATE', 'Gemini 限流了，稍等再刷新');
    if (r.status >= 500) return geminiAppError('GOOGLE_HTTP', `Gemini 暂时不可用（HTTP ${r.status}）`);
    if (r.status !== 200) return geminiAppError('GOOGLE_HTTP', `Gemini 返回 HTTP ${r.status}`);
    if (/^\s*</.test(r.body || '')) return GEMINI_UNAUTH(); // 200 但回来的是网页而不是 JSON，同样是没有登录态
    let parsed;
    try {
      parsed = parseGeminiUsage(r.body);
    } catch (err) {
      return geminiAppError('GOOGLE_PARSE', 'Gemini 用量响应的结构变了', `解析失败：${err.message}`);
    }
    if (!parsed) return GEMINI_UNAUTH();
    return { ok: true, fetchedAt: new Date().toISOString(), source: 'https://gemini.google.com/usage', data: normalizeGeminiApp(parsed, { account: r.account || '/u/0' }) };
  }

  /** Colab：解析桥接推来的 ccu-info 响应 */
  function parseColabBridge() {
    const r = bridge.colab || { status: 0, body: '' };
    if (r.error) return colabError('BRIDGE_NETWORK', `浏览器里请求 Colab 失败：${r.error}`);
    if (r.status === 401 || r.status === 403) return colabError('COLAB_LOGIN', 'Colab 读不到计算单元：浏览器里没登录，或这个账号没开通 Colab', '在装了桥接扩展的那个 Chrome 里打开 colab.research.google.com 确认能正常登录');
    if (r.status !== 200) return colabError('COLAB_LOGIN', `读不到 Colab 计算单元（HTTP ${r.status}）`, '在浏览器里打开一次 colab.research.google.com 确认能正常登录');
    try {
      return { ok: true, fetchedAt: new Date().toISOString(), source: 'colab.research.google.com/tun/m/ccu-info', data: normalizeColab(parseCcuInfo(r.body), { authuser: 0 }) };
    } catch (err) {
      return colabError('COLAB_PARSE', 'Colab 响应的结构变了', `解析失败：${err.message}`);
    }
  }

  /** Flow 积分：解析桥接推来的 batchexecute(nzlxg) 响应 */
  function parseFlowBridge() {
    if ((bridge.ver || 0) < 1) return flowError('BRIDGE_UPDATE', '扩展还是旧版本，读不到 Flow 积分', '在 chrome://extensions 点一下扩展卡片上的 ⟳ 重新加载，就会推 Flow 积分了');
    const r = bridge.flow || { status: 0, body: '' };
    if (r.error === 'FLOW_SIGNED_OUT' || r.status === 401 || r.status === 403) {
      return flowError('FLOW_LOGIN', 'Chrome 里的 Google 账号读不到 Flow 积分', '在装了桥接扩展的那个 Chrome 里打开一次 flow.google.com，确认右上角能看到积分');
    }
    if (r.error) return flowError('BRIDGE_NETWORK', `浏览器里请求 Flow 失败：${r.error}`);
    if (r.status !== 200) return flowError('FLOW_HTTP', `读不到 Flow 积分（HTTP ${r.status}）`, '在浏览器里打开一次 flow.google.com 看能不能正常进入');
    try {
      return { ok: true, fetchedAt: new Date().toISOString(), source: 'flow.google.com', data: normalizeFlow(parseFlowCredits(r.body)) };
    } catch (err) {
      return flowError('FLOW_PARSE', 'Flow 响应的结构变了', `解析失败：${err.message}`);
    }
  }

  /** Google One 存储：扩展推 one.google.com/storage 页面里解析出的已用 / 总量字节、套餐名和各产品用量 */
  function parseStorageBridge() {
    if ((bridge.ver || 0) < 2) return storageError('BRIDGE_UPDATE', '扩展还是旧版本，读不到存储用量', '在 chrome://extensions 点一下扩展卡片上的 ⟳ 重新加载');
    const r = bridge.storage || {};
    if (r.error) return storageError('BRIDGE_NETWORK', `浏览器里请求 Google One 存储页失败：${r.error}`, '多半是装了桥接扩展的 Chrome 里没登录 Google 账号，或者浏览器离线');
    if (r.status === 401 || r.status === 403 || r.signedOut) return storageError('STORAGE_LOGIN', 'Chrome 里的 Google 账号读不到 Google One 存储用量', '在装了桥接扩展的那个 Chrome 里打开一次 one.google.com/storage 确认能正常登录');
    const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
    let usedBytes = num(r.usedBytes);
    let totalBytes = num(r.totalBytes);
    // 旧版扩展（ver 2/3）没给字节数时，用它推的 "143 GB of 2 TB" 这种写法换算
    if (usedBytes == null && Array.isArray(r.pairs) && r.pairs.length) {
      const [uv, uu, tv, tu] = r.pairs[0];
      const mult = { MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 };
      if (mult[uu] && mult[tu]) {
        usedBytes = Number(String(uv).replace(',', '.')) * mult[uu];
        totalBytes = Number(String(tv).replace(',', '.')) * mult[tu];
      }
    }
    if (usedBytes == null) {
      console.log('[bridge] storage probe ' + JSON.stringify(r.probe || {}));
      return storageError('STORAGE_PARSE', 'Google One 存储页里没找到存储用量（页面结构可能变了）', '');
    }
    // 页面没给总量时才按 Gemini 账号档位兜底推算
    if (totalBytes == null) totalBytes = totalForTier(lastGood.get('geminiApp')?.data?.tier || '');
    const parts = Array.isArray(r.parts) ? r.parts : [];
    return { ok: true, fetchedAt: new Date().toISOString(), source: 'one.google.com/storage', data: normalizeStorage({ usedBytes, totalBytes, parts, plan: r.plan }) };
  }

  async function collectQuota(force = false) {
    if (force) cache.clear();
    const ui = uiFlags();
    const off = Promise.resolve(disabledProvider());
    // agy 可能要跑十几秒：缓存层管"多久试一次"（失败 10 秒后就重试），外面 fromLocal 管"失败了先显示上次的"
    const antigravity = config.antigravity.enabled === false || !ui.antigravity ? off : fromLocal('antigravity', () => cached('antigravity', config.cacheSeconds, () => fetchAntigravity(config)));
    // 桥接数据是现成的，不走缓存；开关关掉就返回"已关闭"
    const geminiApp = ui.geminiApp ? fromBridge('geminiApp', 'https://gemini.google.com/usage', parseGeminiAppBridge) : disabledProvider();
    const colab = ui.colab ? fromBridge('colab', 'colab.research.google.com/tun/m/ccu-info', parseColabBridge) : disabledProvider();
    const flow = ui.flow ? fromBridge('flow', 'flow.google.com', parseFlowBridge) : disabledProvider();
    const storage = ui.storage ? fromBridge('storage', 'one.google.com/storage', parseStorageBridge) : disabledProvider();
    saveBridgeCache(); // 桥接四项已经解析完，先落盘，别等 agy
    const providers = { antigravity: await antigravity, geminiApp, colab, flow, storage };
    saveBridgeCache(); // agy 读到了也存进去，重启小组件后 Antigravity 没开也能先显示上次的
    return {
      ok: Object.values(providers).some((p) => p.ok),
      fetchedAt: new Date().toISOString(),
      intervalSeconds: config.intervalSeconds,
      wallpaper: config.wallpaper || '',
      ui,
      providers,
      bridge: { ...bridgeInfo(), storeUrl: STORE_URL },
      meta: { agyPath: findAgyPath(config) },
    };
  }

  function publicConfig() {
    return {
      intervalSeconds: config.intervalSeconds,
      wallpaper: config.wallpaper || '',
      antigravity: { enabled: config.antigravity.enabled !== false, agyPath: config.antigravity.agyPath || '' },
      widget: config.widget ? { ...config.widget } : undefined,
      ui: uiFlags(),
      links: Array.isArray(config.links) ? config.links.map((l) => ({ ...l })) : [],
    };
  }

  async function status() {
    return {
      ok: true,
      app: { name: 'ai-quota-google', version: VERSION, node: process.version },
      agy: { path: findAgyPath(config) },
      bridge: { ...bridgeInfo(), storeUrl: STORE_URL },
      config: publicConfig(),
    };
  }

  function clearWallpaperFiles() {
    if (!fs.existsSync(CONFIG_DIR)) return;
    for (const f of fs.readdirSync(CONFIG_DIR)) {
      if (/^wallpaper\./.test(f)) fs.rmSync(path.join(CONFIG_DIR, f), { force: true });
    }
  }

  async function handle(req, res) {
    const url = new URL(req.url, 'http://localhost');
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      return sendJson(res, 400, { ok: false, error: 'bad path' });
    }

    if (!HOST_RE.test(req.headers.host || '')) return sendJson(res, 403, { ok: false, error: 'forbidden host' });

    try {
      if (req.method === 'GET' && pathname === '/api/quota') {
        // 用户点了刷新：除了重新取数，还请扩展临时开标签页把按需模式下跳过的项读一遍（最多等它下一次轮询，30 秒内）
        if (url.searchParams.get('force') === '1') refreshRequested = true;
        return sendJson(res, 200, await collectQuota(url.searchParams.get('force') === '1'));
      }

      if (req.method === 'GET' && pathname === '/api/status') {
        return sendJson(res, 200, await status());
      }

      // 浏览器桥接扩展的推送。要求 application/json：带这个 Content-Type 的跨站请求会先预检，网页发不进来
      if (req.method === 'POST' && pathname === '/api/bridge') {
        if (!/^application\/json/i.test(req.headers['content-type'] || '')) return sendJson(res, 415, { ok: false, error: '需要 application/json' });
        const raw = (await readBody(req, 8 * 1024 * 1024)).toString('utf8');
        let body;
        try {
          body = JSON.parse(raw);
        } catch {
          return sendJson(res, 400, { ok: false, error: 'JSON 解析失败' });
        }
        if (!body || typeof body !== 'object') return sendJson(res, 400, { ok: false, error: 'bad payload' });
        // 某一项为 null = 扩展这次没读到（按需模式下没有可用标签页）：保留上一次的值和时刻，不当成错误
        const next = { at: Date.now(), ver: Number(body.ver) || 0, itemAt: { ...bridge.itemAt }, reads: sanitizeReads(body.reads), created: sanitizeKinds(body.created), manual: !!body.manual };
        for (const key of ['geminiApp', 'colab', 'flow', 'storage']) {
          if (body[key] == null) next[key] = bridge[key];
          else {
            next[key] = body[key];
            next.itemAt[key] = next.at;
          }
        }
        bridge = next;
        if (Date.now() - (Number(config.bridge?.lastSeen) || 0) > 10 * 60_000) {
          // 记一下"扩展装过"，重启小组件后能区分「还没推」和「没装」；最多 10 分钟写一次盘
          config = saveConfig({ bridge: { lastSeen: bridge.at } });
        }
        const refresh = refreshRequested;
        refreshRequested = false;
        onBridge?.(bridgeInfo()); // 新数据到了，别等下一个轮询周期
        return sendJson(res, 200, { ok: true, intervalSeconds: config.intervalSeconds, refresh });
      }

      if (req.method === 'POST' && pathname === '/api/config') {
        const raw = (await readBody(req, 64 * 1024)).toString('utf8');
        let body = {};
        try {
          body = raw ? JSON.parse(raw) : {};
        } catch {
          return sendJson(res, 400, { ok: false, error: 'JSON 解析失败' });
        }
        config = saveConfig(body);
        cache.clear();
        return sendJson(res, 200, { ok: true, config: publicConfig() });
      }

      if (req.method === 'POST' && pathname === '/api/wallpaper') {
        const buf = await readBody(req);
        const ext = sniffImage(buf);
        if (!ext) return sendJson(res, 400, { ok: false, error: '不支持的图片格式（支持 jpg / png / webp / gif / avif）' });
        clearWallpaperFiles();
        const name = `wallpaper.${ext}`;
        fs.mkdirSync(CONFIG_DIR, { recursive: true });
        fs.writeFileSync(path.join(CONFIG_DIR, name), buf);
        config = saveConfig({ wallpaper: name });
        return sendJson(res, 200, { ok: true, wallpaper: name });
      }

      if (req.method === 'DELETE' && pathname === '/api/wallpaper') {
        clearWallpaperFiles();
        config = saveConfig({ wallpaper: '' });
        return sendJson(res, 200, { ok: true, wallpaper: '' });
      }

      if (req.method === 'GET' && pathname === '/wallpaper') {
        if (!config.wallpaper) return sendJson(res, 404, { ok: false, error: 'no wallpaper' });
        return serveFile(res, path.join(CONFIG_DIR, path.basename(config.wallpaper)));
      }

      if (req.method === 'GET') {
        const rel = pathname === '/' ? 'index.html' : pathname.slice(1);
        const file = path.resolve(PUBLIC_DIR, rel);
        if (file !== PUBLIC_DIR && !file.startsWith(PUBLIC_DIR + path.sep)) return sendJson(res, 403, { ok: false, error: 'forbidden' });
        return serveFile(res, file);
      }

      return sendJson(res, 404, { ok: false, error: 'not found' });
    } catch (err) {
      return sendJson(res, err?.statusCode || 500, { ok: false, error: String(err?.message || err) });
    }
  }

  const server = http.createServer(handle);
  server.keepAliveTimeout = 65_000;

  return {
    server,
    setConfig(next) {
      config = next;
      cache.clear();
    },
    get config() {
      return config;
    },
    clearCache: () => cache.clear(),
    collectQuota,
    status,
    publicConfig,
  };
}

/** 从 port 开始逐个尝试监听，返回实际地址 */
export function listenWithFallback(httpServer, { host = '127.0.0.1', port = 47891, attempts = 20 } = {}) {
  return new Promise((resolve, reject) => {
    const tryPort = (p, left) => {
      const onError = (err) => {
        httpServer.off('listening', onListening);
        if (err.code === 'EADDRINUSE' && left > 0) return tryPort(p + 1, left - 1);
        reject(Object.assign(err, { port: p }));
      };
      const onListening = () => {
        httpServer.off('error', onError);
        resolve({ url: `http://${host}:${p}`, host, port: p });
      };
      httpServer.once('error', onError);
      httpServer.once('listening', onListening);
      httpServer.listen(p, host);
    };
    tryPort(Number(port) || 47891, attempts);
  });
}
