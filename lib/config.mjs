import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PUBLIC_DIR = path.join(ROOT, 'public');
export const CONFIG_DIR = path.join(ROOT, 'config');
export const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');
/** AI Quota Bridge 在 Chrome 应用商店的页面：上架通过后填上，挂件里"去商店安装"的入口才会出现（空 = 只提供本机安装） */
export const STORE_URL = '';

/** 快捷入口：target 是 http(s) 地址、`app:antigravity`（本机 Antigravity 应用）或本机可执行文件的绝对路径 */
export const DEFAULT_LINKS = Object.freeze([
  { id: 'antigravity', name: 'Antigravity', target: 'app:antigravity' },
  { id: 'gemini', name: 'Gemini', target: 'https://gemini.google.com/app' },
  { id: 'gemini-usage', name: 'Gemini 用量', target: 'https://gemini.google.com/usage' },
  { id: 'flow', name: 'Flow', target: 'https://flow.google.com/' },
  { id: 'colab', name: 'Colab', target: 'https://colab.research.google.com/' },
  { id: 'credits', name: 'AI 积分明细', target: 'https://one.google.com/ai/credits' },
  { id: 'storage', name: 'Google One 存储', target: 'https://one.google.com/storage' },
  { id: 'notebooklm', name: 'NotebookLM', target: 'https://notebooklm.google.com/' },
  { id: 'whisk', name: 'Whisk', target: 'https://labs.google/whisk' },
  { id: 'aistudio', name: 'AI Studio', target: 'https://aistudio.google.com/' },
  { id: 'one', name: 'Google One 套餐', target: 'https://one.google.com/about' },
]);

export const DEFAULTS = Object.freeze({
  port: 47891,
  host: '127.0.0.1',
  openBrowser: true,
  intervalSeconds: 60, // 浏览器轮询间隔
  cacheSeconds: 45, // 服务端对上游结果的缓存时长
  wallpaper: '', // '' = 内置程序化壁纸；否则为 config/ 下的文件名
  antigravity: { enabled: true, agyPath: '' },
  // 显示开关：关掉某个面板的同时停止对应取数；Gemini App / Colab / Flow / 存储的数据来自浏览器桥接扩展（extension/）
  // compact：紧凑模式，只留顶部摘要条；collapsed：面板里折叠起来的分组（分组 id → true）；lang：界面语言 zh | en
  // summaryWindows：摘要条各列主数字看哪个窗口（列 key → '5h' | 'weekly'），点一下切换
  ui: { summary: true, antigravity: true, models: true, geminiApp: true, colab: true, flow: true, storage: true, compact: false, collapsed: {}, summaryWindows: {}, lang: 'zh' },
  links: DEFAULT_LINKS.map((l) => ({ ...l })), // 快捷入口（设置页里可增删）
  bridge: { lastSeen: 0 }, // 浏览器桥接扩展最近一次推送的时间（ms）；重启后靠它区分"装过但还没推"和"从没装过"
});

function isPlainObject(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

export function deepMerge(base, patch) {
  const out = { ...base };
  if (!isPlainObject(patch)) return out;
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    if (isPlainObject(v) && isPlainObject(out[k])) out[k] = deepMerge(out[k], v);
    else out[k] = v;
  }
  return out;
}

export function loadConfig() {
  try {
    return deepMerge(DEFAULTS, JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')));
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error(`[config] ${CONFIG_FILE} 解析失败，暂用默认配置：${err.message}`);
    }
    return deepMerge(DEFAULTS, {});
  }
}

const TARGET_RE = /^https?:\/\/\S{1,500}$/i;
const EXE_RE = /^[a-z]:\\[^\n"]{1,300}\.exe$/i;

/** 快捷入口的 target：http(s) 地址 / app:antigravity / 本机 exe 的绝对路径 */
export function validLinkTarget(t) {
  return typeof t === 'string' && (TARGET_RE.test(t) || t === 'app:antigravity' || EXE_RE.test(t));
}

/** 只接受白名单字段，避免把任意内容写进 config.json */
function sanitize(patch) {
  const out = {};
  if (!isPlainObject(patch)) return out;
  if (Number.isFinite(patch.intervalSeconds)) {
    out.intervalSeconds = Math.min(Math.max(Math.round(patch.intervalSeconds), 10), 3600);
  }
  if (typeof patch.wallpaper === 'string') out.wallpaper = path.basename(patch.wallpaper);
  if (patch.antigravity && isPlainObject(patch.antigravity)) {
    out.antigravity = {};
    if (typeof patch.antigravity.agyPath === 'string') out.antigravity.agyPath = patch.antigravity.agyPath.trim();
  }
  if (patch.widget && isPlainObject(patch.widget)) {
    out.widget = {};
    const w = patch.widget;
    if (Number.isInteger(w.x) && Number.isInteger(w.y)) {
      out.widget.x = w.x;
      out.widget.y = w.y;
    }
    if (Number.isInteger(w.width)) out.widget.width = Math.min(Math.max(w.width, 280), 900);
    for (const k of ['alwaysOnTop', 'locked', 'autoStart']) if (typeof w[k] === 'boolean') out.widget[k] = w[k];
  }
  if (patch.ui && isPlainObject(patch.ui)) {
    out.ui = {};
    for (const k of Object.keys(DEFAULTS.ui)) if (typeof patch.ui[k] === 'boolean') out.ui[k] = patch.ui[k];
    if (patch.ui.lang === 'zh' || patch.ui.lang === 'en') out.ui.lang = patch.ui.lang;
    if (isPlainObject(patch.ui.collapsed)) {
      out.ui.collapsed = {};
      for (const [id, on] of Object.entries(patch.ui.collapsed)) if (typeof on === 'boolean' && /^[\w-]{1,40}$/.test(id)) out.ui.collapsed[id] = on;
    }
    if (isPlainObject(patch.ui.summaryWindows)) {
      out.ui.summaryWindows = {};
      for (const [id, w] of Object.entries(patch.ui.summaryWindows)) if ((w === '5h' || w === 'weekly') && /^[\w-]{1,40}$/.test(id)) out.ui.summaryWindows[id] = w;
    }
  }
  if (Array.isArray(patch.links)) {
    out.links = patch.links
      .filter((l) => isPlainObject(l) && typeof l.name === 'string' && l.name.trim() && validLinkTarget(l.target))
      .slice(0, 40)
      .map((l) => ({ id: typeof l.id === 'string' && /^[\w-]{1,40}$/.test(l.id) ? l.id : `custom-${Date.now().toString(36)}`, name: l.name.trim().slice(0, 40), target: l.target.trim() }));
  }
  if (patch.bridge && isPlainObject(patch.bridge) && Number.isFinite(patch.bridge.lastSeen)) {
    out.bridge = { lastSeen: patch.bridge.lastSeen };
  }
  return out;
}

export function saveConfig(patch) {
  const next = deepMerge(loadConfig(), sanitize(patch));
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(next, null, 2) + '\n', 'utf8');
  return next;
}
