// AI Quota Google 桌面小组件（Electron 主进程）：Google AI Pro / Ultra 套餐里各种额度的磨砂玻璃挂件。
// 窗口 = 一张磨砂玻璃卡片：无边框、透明、可拖动、可置顶。
// 玻璃：在 worker 线程里用 PrintWindow 把小组件下方的窗口（桌面/图标/其它应用）叠成一张"背后的画面"，
// 交给渲染层裁成圆角并模糊。不抓屏，所以截图、录屏、屏幕共享里小组件照常可见。
import { app, BrowserWindow, Tray, Menu, ipcMain, screen, shell, dialog, clipboard } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile, execFileSync } from 'node:child_process';
import { loadConfig, saveConfig } from '../lib/config.mjs';
import { createServer, listenWithFallback } from '../lib/server.mjs';
import { validLinkTarget } from '../lib/config.mjs';
import { makeTrayIcon, makeAppIcon } from './icon.mjs';
import { createBehind } from './behind.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MARGIN = 8; // 窗口四周的透明边距（CSS px），与 app.css 的 body.desktop .stage padding 一致；桌面模式不画外投影，所以留很少
const WIDTHS = [
  ['mini', 300],
  ['narrow', 400],
  ['standard', 470],
  ['wide', 560],
];

/* ---------------- 文案（右键菜单 / 托盘 / 弹窗）：跟着界面语言走 ---------------- */

const STR = {
  zh: {
    appName: 'AI Quota Google',
    startupFailed: 'AI Quota Google 启动失败',
    pin: '置顶显示',
    lock: '锁定位置（鼠标穿透，从托盘解锁）',
    width: '宽度',
    compact: '紧凑模式（只显示摘要条）',
    refresh: '立即刷新额度',
    installBridge: '连接浏览器 / 安装扩展…',
    extDir: '扩展所在文件夹…',
    openInBrowser: '在浏览器中打开',
    autoStart: '开机自启',
    autoStartFailed: '开机自启设置失败',
    quit: '退出 AI Quota Google',
    trayTip: 'AI Quota Google · 谷歌额度挂件',
    hide: '隐藏小组件',
    show: '显示小组件',
    unlock: '解锁位置',
    quitShort: '退出',
    extDirFailed: '打不开扩展目录',
    launchFailed: '打不开',
    agyMissing: 'Antigravity.exe 没找到（默认安装在 %LOCALAPPDATA%\\Programs\\Antigravity）',
    widthLabels: { mini: '迷你', narrow: '紧凑', standard: '标准', wide: '宽' },
  },
  en: {
    appName: 'AI Quota Google',
    startupFailed: 'AI Quota Google failed to start',
    pin: 'Always on top',
    lock: 'Lock position (click-through; unlock from tray)',
    width: 'Width',
    compact: 'Compact mode (summary only)',
    refresh: 'Refresh now',
    installBridge: 'Connect browser / install extension…',
    extDir: 'Extension folder…',
    openInBrowser: 'Open in browser',
    autoStart: 'Start at login',
    autoStartFailed: 'Could not set start-at-login',
    quit: 'Quit AI Quota Google',
    trayTip: 'AI Quota Google · Google quota widget',
    hide: 'Hide widget',
    show: 'Show widget',
    unlock: 'Unlock position',
    quitShort: 'Quit',
    extDirFailed: 'Could not open the extension folder',
    launchFailed: 'Could not open',
    agyMissing: 'Antigravity.exe not found (expected under %LOCALAPPDATA%\\Programs\\Antigravity)',
    widthLabels: { mini: 'Mini', narrow: 'Narrow', standard: 'Standard', wide: 'Wide' },
  },
};

const lang = () => (server?.config?.ui?.lang === 'en' ? 'en' : 'zh');
const t = () => STR[lang()];

const ANTIGRAVITY_EXES = [
  path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Antigravity', 'Antigravity.exe'),
  path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Antigravity', 'Antigravity.exe'),
];

/** 打开一个快捷入口：http(s) 地址用系统浏览器；app:antigravity 启动本机 Antigravity；其它按本机可执行文件路径启动 */
async function openTarget(target) {
  if (!validLinkTarget(target)) return;
  if (/^https?:/i.test(target)) return shell.openExternal(target);
  const exe = target === 'app:antigravity' ? ANTIGRAVITY_EXES.find((p) => p && fs.existsSync(p)) : target;
  if (!exe) return dialog.showErrorBox(t().launchFailed, t().agyMissing);
  const err = await shell.openPath(exe);
  if (err) dialog.showErrorBox(t().launchFailed, exe + '\n' + err);
}
const CAPTURE_PAD = 84; // 背后画面多合成的范围（CSS px），要大于模糊半径，避免模糊层边缘发虚
const CAPTURE_SCALE = 0.5; // 合成输出缩放：反正要模糊，半分辨率足够
const CAPTURE_INTERVAL_MS = 1000;

let win = null;
let tray = null;
let server = null;
let url = '';
let behind = null;
let hwnd = null;
const EXTENSION_DIR = path.join(__dirname, '..', 'extension'); // 浏览器桥接扩展（Chrome「加载已解压的扩展程序」选这个目录）
const state = { x: null, y: null, width: 470, alwaysOnTop: true, locked: false, autoStart: false };

app.setName('ai-quota-google'); // userData → %APPDATA%\ai-quota-google
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => showWindow());
  app.whenReady().then(boot).catch((err) => {
    logError('startup', err);
    dialog.showErrorBox(STR.zh.startupFailed, String(err?.stack || err));
    app.quit();
  });
  app.on('window-all-closed', () => app.quit());
  app.on('will-quit', persist);
}

/** 主进程里没接住的异常：弹窗之外再落一份到 userData/error.log，弹窗被挡住/被点掉也能查 */
function logError(where, err) {
  const line = `\n[${new Date().toISOString()}] ${where}\n${err?.stack || err}\n`;
  console.error(line);
  try {
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    fs.appendFileSync(path.join(app.getPath('userData'), 'error.log'), line);
  } catch {
    /* 写不了就算了 */
  }
}
process.on('uncaughtException', (err) => logError('uncaughtException', err));
process.on('unhandledRejection', (err) => logError('unhandledRejection', err));

async function boot() {
  const config = loadConfig();
  const w = config.widget || {};
  if (Number.isInteger(w.x) && Number.isInteger(w.y)) {
    state.x = w.x;
    state.y = w.y;
  }
  if (Number.isInteger(w.width)) state.width = w.width;
  for (const k of ['alwaysOnTop', 'locked', 'autoStart']) if (typeof w[k] === 'boolean') state[k] = w[k];

  // 浏览器桥接一有新数据就让界面刷新，不等下一个轮询周期
  server = createServer(config, { onBridge: () => win?.webContents.send('widget:refresh', 'soft') }); // soft = 只是桥接来了新数据，别再反过来请扩展刷新
  try {
    ({ url } = await listenWithFallback(server.server, { host: '127.0.0.1', port: config.port }));
  } catch (err) {
    throw new Error(`本地服务启动失败：${err.message}`);
  }

  createWindow();
  createTray();
  behind = createBehind({
    onError: (err) => console.log('[glass] 合成线程：', err?.message || err),
    onReady: () => console.log('[glass] 合成线程就绪'),
  });
  setInterval(() => captureBehind(), CAPTURE_INTERVAL_MS);
  if (process.argv.includes('--devtools')) win?.webContents.openDevTools({ mode: 'detach' });
}

/* ---------------- 窗口 ---------------- */

function hwndOf(browserWindow) {
  const b = browserWindow.getNativeWindowHandle();
  return b.length >= 8 ? b.readBigUInt64LE(0) : BigInt(b.readUInt32LE(0));
}

function isOnSomeDisplay(x, y) {
  return (
    Number.isInteger(x) &&
    Number.isInteger(y) &&
    screen.getAllDisplays().some((d) => x >= d.workArea.x - 40 && x <= d.workArea.x + d.workArea.width && y >= d.workArea.y - 40 && y <= d.workArea.y + d.workArea.height)
  );
}

function createWindow() {
  const wa = screen.getPrimaryDisplay().workArea;
  const width = state.width + MARGIN * 2;
  const height = 760; // 初始高度，内容加载后由渲染进程量好尺寸回传
  const x = isOnSomeDisplay(state.x, state.y) ? state.x : wa.x + wa.width - width - 24;
  const y = isOnSomeDisplay(state.x, state.y) ? state.y : wa.y + 24;

  win = new BrowserWindow({
    width,
    height,
    x,
    y,
    useContentSize: true,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    roundedCorners: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: state.alwaysOnTop,
    backgroundColor: '#00000000',
    title: 'AI Quota Google',
    icon: makeAppIcon(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      spellcheck: false,
    },
  });

  win.setAlwaysOnTop(state.alwaysOnTop, 'floating');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.setMenu(null);
  hwnd = hwndOf(win);
  win.loadURL(`${url}/?desktop=1&w=${state.width}`);
  win.once('ready-to-show', async () => {
    await captureBehind(true); // 先抓一帧背景再显示，第一眼就是磨砂玻璃
    if (!win) return;
    win.show();
    applyLock();
  });
  win.on('move', () => scheduleCapture(120));
  win.on('resize', () => {
    scheduleCapture(60);
    schedulePersist();
  });
  win.on('moved', schedulePersist);
  win.on('blur', stopDrag);
  win.on('show', () => scheduleCapture(0));
  win.on('page-title-updated', (e) => e.preventDefault()); // 窗口标题固定，方便按标题找到窗口
  win.on('closed', () => {
    win = null;
  });
  screen.on('display-metrics-changed', () => {
    scheduleCapture(200);
    broadcastState(); // 工作区高度可能变了，渲染层要重算卡片的最大高度
  });
  win.webContents.on('context-menu', (_e, params) => {
    if (!params.isEditable) popupMenu();
  });
  if (process.env.QG_DEBUG) {
    // 调试：把所有可点元素的中心坐标 / app-region / 命中元素打出来，配合外部 WM_NCHITTEST 探测查"按钮点不动"
    const probe = (tag) =>
      win.webContents.executeJavaScript(`(() => {
        const out = [];
        for (const b of document.querySelectorAll('button, input, select, label.check')) {
          const r = b.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          const cs = getComputedStyle(b);
          const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          const at = document.elementFromPoint(cx, cy);
          out.push({ id: b.id || b.className || b.textContent.trim().slice(0, 12), x: Math.round(cx), y: Math.round(cy), w: Math.round(r.width), h: Math.round(r.height), app: cs.getPropertyValue('-webkit-app-region'), at: at ? at.tagName + '.' + (at.className && at.className.baseVal !== undefined ? at.className.baseVal : at.className) + '#' + at.id : null, atApp: at ? getComputedStyle(at).getPropertyValue('-webkit-app-region') : null, atPE: at ? getComputedStyle(at).pointerEvents : null, hidden: b.closest('[hidden]') ? (b.closest('[hidden]').id || b.closest('[hidden]').className) : null });
        }
        return JSON.stringify({ tag: ${JSON.stringify(tag)}, scroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight], out });
      })()`);
    win.webContents.once('did-finish-load', () => {
      // 等数据渲染完（页脚出现"更新于"）再探测，固定延时不可靠：agy 首次要 10~20 秒
      const waitLoaded = async (left) => {
        if (!win || win.isDestroyed()) return false;
        const ready = await win.webContents
          .executeJavaScript(`(()=>{const x=(document.getElementById('updatedAt')||{}).textContent||'';return /更新于|Updated/.test(x)})()`)
          .catch(() => false);
        if (ready) return true;
        if (left <= 0) return false;
        await new Promise((r) => setTimeout(r, 1000));
        return waitLoaded(left - 1);
      };
      waitLoaded(Number(process.env.QG_DEBUG_WAIT || 60)).then(async (ready) => {
        if (!win || win.isDestroyed()) return;
        console.log('[probe] ready=' + ready + ' ' + (await win.webContents.executeJavaScript(`JSON.stringify({ bodyClass: document.body.className, dpr: devicePixelRatio, inner: [innerWidth, innerHeight] })`)));
        console.log('[probe] ' + (await probe('card')));
        const wb = win.getBounds();
        console.log('[debug] window bounds ' + JSON.stringify(wb));
        if (process.env.QG_DEBUG_CLICK) {
          await win.webContents.executeJavaScript(`document.getElementById('settingsBtn').click(); 'clicked'`).catch((e) => console.log('[debug] click err ' + e.message));
          setTimeout(async () => {
            if (!win || win.isDestroyed()) return;
            console.log('[probe] ' + (await probe('dialog')));
            console.log('[debug] modal state ' + (await win.webContents.executeJavaScript(`JSON.stringify({ modalHidden: document.getElementById('modal').hidden })`)));
          }, 900);
        }
      });
    });
  }
  win.webContents.setWindowOpenHandler(({ url: target }) => {
    if (/^https?:/.test(target)) shell.openExternal(target);
    return { action: 'deny' };
  });
}

/* ---------------- 玻璃：合成小组件后方的真实画面 ---------------- */

let capturing = false;
let captureTimer = null;
let capturePending = false;
const captureStats = { n: 0 };

function scheduleCapture(delay = 0) {
  clearTimeout(captureTimer);
  captureTimer = setTimeout(() => captureBehind(), delay);
}

async function captureBehind(force = false) {
  if (!win || win.isDestroyed() || !behind || hwnd === null) return;
  if (capturing) {
    capturePending = true; // 正在合成：记一笔，合成完再补一次
    return;
  }
  if (!force && !win.isVisible()) return;
  capturing = true;
  const target = win;
  try {
    const b = target.getBounds();
    const sf = screen.getDisplayMatching(b).scaleFactor || 1;
    const res = await behind.compose({ pad: Math.round(CAPTURE_PAD * sf), scale: CAPTURE_SCALE, ourHwnd: hwnd, excludePid: process.pid });
    if (target.isDestroyed()) return;
    if (!res) {
      if (captureStats.n < 3) console.log('[glass] 合成超时');
      return;
    }
    if (!res.ok) {
      console.log('[glass] 合成失败：', res.error);
      return;
    }
    const pxPerCss = CAPTURE_SCALE * sf; // 合成图里每个 CSS 像素占几个图素
    target.webContents.send('desktop:behind', {
      image: res.jpeg,
      offsetX: -CAPTURE_PAD, // 合成图左上角相对窗口左上角的 CSS 偏移
      offsetY: -CAPTURE_PAD,
      width: res.width / pxPerCss,
      height: res.height / pxPerCss,
    });
    if (captureStats.n < 3) {
      captureStats.n += 1;
      console.log(`[glass] 合成 #${captureStats.n}：${res.ms}ms，${res.windows} 个窗口，${res.width}x${res.height}`);
    }
  } catch (err) {
    console.log('[glass] 合成异常：', err?.message || err);
  } finally {
    capturing = false;
    if (capturePending) {
      capturePending = false;
      scheduleCapture(0);
    }
  }
}

function applyLock() {
  if (!win) return;
  // 锁定后鼠标事件穿透到桌面，小组件只做展示；从托盘菜单解锁
  win.setIgnoreMouseEvents(state.locked, { forward: true });
}

function showWindow() {
  if (!win) return;
  win.show();
  win.focus();
}

/* ---------------- 状态持久化 ---------------- */

let persistTimer = null;
let resizeTimer = null;
let pushedUpBy = 0; // 弹窗撑高窗口时被顶上去的像素数，弹窗关掉要还回去（见 widget:resize）

function schedulePersist() {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(persist, 500);
}

function persist() {
  clearTimeout(persistTimer);
  if (win) {
    const b = win.getBounds();
    state.x = b.x;
    state.y = b.y;
  }
  saveConfig({ widget: { ...state } });
}

function broadcastState() {
  if (win) win.webContents.send('widget:state-changed', currentState());
  refreshTray();
}

/** 卡片最多能有多高：当前显示器工作区高度减去上下边距；超出的内容在卡片内部滚动 */
function maxCardHeight() {
  const d = win && !win.isDestroyed() ? screen.getDisplayMatching(win.getBounds()) : screen.getPrimaryDisplay();
  return d.workArea.height - MARGIN * 2;
}

const currentState = () => ({ alwaysOnTop: state.alwaysOnTop, locked: state.locked, width: state.width, maxHeight: maxCardHeight(), extensionDir: EXTENSION_DIR });

/** 在资源管理器里打开扩展目录，方便在 chrome://extensions 里「加载已解压的扩展程序」 */
async function openExtensionDir() {
  const err = await shell.openPath(EXTENSION_DIR);
  if (err) dialog.showErrorBox(STR.zh.extDirFailed, `${EXTENSION_DIR}\n${err}`);
}

const CHROME_CANDIDATES = [
  path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
  path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
  path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
];

function findChrome() {
  for (const p of CHROME_CANDIDATES) if (p && fs.existsSync(p)) return p;
  try {
    const out = execFileSync('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\chrome.exe', '/ve'], { encoding: 'utf8', windowsHide: true });
    const m = out.match(/REG_SZ\s+(.+?\.exe)/i);
    if (m && fs.existsSync(m[1].trim())) return m[1].trim();
  } catch {
    /* 没注册 */
  }
  return null;
}

/**
 * 连接浏览器的向导在渲染层（一个弹窗：商店安装 / 本机安装两种方式，带分步说明）；这里只做两件实际的事：
 * 复制扩展目录（「加载已解压的扩展程序」的文件夹框里直接粘贴）和在 Chrome 里打开 chrome://extensions
 * （Chrome 已经开着时只会多一个标签页，不碰现有窗口和登录态）。
 */
function installBridge() {
  win?.webContents.send('widget:show-bridge-guide');
}

function copyExtensionDir() {
  clipboard.writeText(EXTENSION_DIR);
  return EXTENSION_DIR;
}

function openExtensionsPage() {
  const chrome = findChrome();
  if (!chrome) return openExtensionDir();
  try {
    const child = execFile(chrome, ['chrome://extensions'], { windowsHide: true, detached: true, stdio: 'ignore' });
    child.unref();
  } catch {
    openExtensionDir();
  }
}

function setPinned(on) {
  state.alwaysOnTop = on;
  win?.setAlwaysOnTop(on, 'floating');
  schedulePersist();
  broadcastState();
}

function setLocked(on) {
  state.locked = on;
  applyLock();
  schedulePersist();
  broadcastState();
}

function setWidth(px) {
  state.width = px;
  schedulePersist();
  win?.webContents.send('widget:width', px);
  broadcastState();
}

/** 紧凑模式是 ui 配置项（和设置面板里的勾选框同一个），存到 config.json 再让界面刷新 */
function setCompact(on) {
  saveConfig({ ui: { compact: on } });
  server?.setConfig(loadConfig());
  win?.webContents.send('widget:refresh', 'soft');
  broadcastState();
}

function toggleAutoStart(on) {
  state.autoStart = on;
  schedulePersist();
  try {
    app.setLoginItemSettings({ openAtLogin: on, path: process.execPath, args: app.isPackaged ? [] : [app.getAppPath()] });
  } catch (err) {
    dialog.showErrorBox(STR.zh.autoStartFailed, String(err?.message || err));
  }
  broadcastState();
}

function refreshQuota() {
  server?.clearCache();
  win?.webContents.send('widget:refresh');
}

/* ---------------- 菜单 / 托盘 ---------------- */

function popupMenu() {
  const L = t();
  Menu.buildFromTemplate([
    { label: L.pin, type: 'checkbox', checked: state.alwaysOnTop, click: (item) => setPinned(item.checked) },
    { label: L.lock, type: 'checkbox', checked: state.locked, click: (item) => setLocked(item.checked) },
    { type: 'separator' },
    {
      label: L.width,
      submenu: WIDTHS.map(([key, px]) => ({ label: `${L.widthLabels[key]} · ${px}px`, type: 'radio', checked: state.width === px, click: () => setWidth(px) })),
    },
    { label: L.compact, type: 'checkbox', checked: !!server?.config?.ui?.compact, click: (item) => setCompact(item.checked) },
    { type: 'separator' },
    { label: L.refresh, accelerator: 'F5', click: refreshQuota },
    { label: L.installBridge, click: installBridge },
    { label: L.extDir, click: openExtensionDir },
    { label: L.openInBrowser, click: () => shell.openExternal(url) },
    { type: 'separator' },
    { label: L.autoStart, type: 'checkbox', checked: state.autoStart, click: (item) => toggleAutoStart(item.checked) },
    { label: L.quit, click: () => app.quit() },
  ]).popup({ window: win });
}

function createTray() {
  tray = new Tray(makeTrayIcon());
  tray.setToolTip(t().trayTip);
  tray.on('click', () => {
    if (!win) return showWindow();
    if (win.isVisible()) win.hide();
    else showWindow();
  });
  refreshTray();
}

function refreshTray() {
  if (!tray) return;
  const L = t();
  tray.setToolTip(L.trayTip);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: win?.isVisible() ? L.hide : L.show, click: () => (win?.isVisible() ? win.hide() : showWindow()) },
      { label: state.locked ? L.unlock : L.lock, click: () => setLocked(!state.locked) },
      { label: L.pin, type: 'checkbox', checked: state.alwaysOnTop, click: (item) => setPinned(item.checked) },
      { label: L.refresh, click: refreshQuota },
      { label: L.installBridge, click: installBridge },
      { label: L.extDir, click: openExtensionDir },
      { label: L.openInBrowser, click: () => shell.openExternal(url) },
      { type: 'separator' },
      { label: L.quitShort, click: () => app.quit() },
    ]),
  );
}

/* ---------------- 渲染进程 IPC ---------------- */

ipcMain.handle('widget:state', () => currentState());

/* ---------------- 空白处手动拖动 ----------------
   以前空白处是 CSS 拖拽区（app-region: drag），但拖拽区会把鼠标事件整个吞掉，
   页面收不到 dblclick，"双击空白展开/收起"就没法做。改成手动拖：
   页面在空白处按下时发 drag-start，这里轮询光标跟着移窗口；松开发 drag-end。
   位置持久化不受影响：setPosition 照样触发 moved → schedulePersist。 */
let drag = null;
function stopDrag() {
  if (!drag) return;
  clearInterval(drag.timer);
  drag = null;
  pushedUpBy = 0; // 用户自己拖过位置了，之前被顶上去的那段不用再还
  schedulePersist(); // setPosition 不触发 moved（实测），松手后自己补一次位置持久化
}
ipcMain.on('widget:drag-start', () => {
  if (!win || win.isDestroyed() || drag) return;
  const b = win.getBounds();
  const c = screen.getCursorScreenPoint();
  drag = { x: b.x, y: b.y, cx: c.x, cy: c.y, timer: null };
  drag.timer = setInterval(() => {
    if (!drag || !win || win.isDestroyed()) return stopDrag();
    const p = screen.getCursorScreenPoint();
    const b2 = win.getBounds();
    const nx = drag.x + p.x - drag.cx;
    const ny = drag.y + p.y - drag.cy;
    if (nx !== b2.x || ny !== b2.y) win.setPosition(nx, ny);
  }, 16);
});
ipcMain.on('widget:drag-end', stopDrag);

ipcMain.on('widget:resize', (_e, payload) => {
  if (!win || !payload) return;
  const width = Math.round(Number(payload.width));
  const height = Math.round(Number(payload.height));
  if (!(width > 0) || !(height > 0)) return;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (!win) return;
    const b = win.getBounds();
    const w = width + MARGIN * 2;
    // 窗口不能比显示器工作区还高（四个数据源全开时卡片能到 1400px+）：多出来的内容在卡片内部滚动
    const work = screen.getDisplayMatching(b).workArea;
    const h = Math.min(height + MARGIN * 2, work.height);
    let y = Math.max(work.y, Math.min(b.y, work.y + work.height - h));
    // 弹窗（向导 / 设置）把卡片撑高时窗口会被顶上去；弹窗关掉卡片缩回来，要把之前顶上去的那段还回去，
    // 不然开一次向导小组件就往上挪一截。只在"窗口自己变高导致被顶上去"时记，用户拖动的位置不受影响
    if (h > b.height && y < b.y) {
      pushedUpBy = (pushedUpBy || 0) + (b.y - y);
    } else if (h < b.height && pushedUpBy) {
      const back = Math.min(pushedUpBy, work.y + work.height - h - y);
      if (back > 0) {
        y += back;
        pushedUpBy -= back;
      }
    }
    if (pushedUpBy <= 0) pushedUpBy = 0;
    if (b.width !== w || b.height !== h || b.y !== y) win.setBounds({ x: b.x, y, width: w, height: h });
    scheduleCapture(40);
  }, 40);
});

ipcMain.on('widget:menu', popupMenu);
ipcMain.on('widget:toggle-pin', () => setPinned(!state.alwaysOnTop));
ipcMain.on('widget:open-browser', () => shell.openExternal(url));
ipcMain.on('widget:quit', () => app.quit());
ipcMain.on('widget:open-extension', () => openExtensionDir());
ipcMain.on('widget:install-bridge', () => installBridge());
ipcMain.handle('widget:copy-extension-dir', () => copyExtensionDir());
ipcMain.on('widget:open-extensions', () => openExtensionsPage());
ipcMain.on('widget:open-target', (_e, target) => openTarget(String(target || '')));
