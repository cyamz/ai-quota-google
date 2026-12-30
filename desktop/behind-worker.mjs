// 玻璃背后的画面合成（worker 线程）。
// 不抓屏：按 z 序把小组件下方的窗口（桌面、图标、其它应用）用 PrintWindow(PW_RENDERFULLCONTENT)
// 各自画进位图再叠起来，得到"小组件正后方那一小块屏幕"。对系统零副作用：截图、录屏、共享都不受影响。
import { parentPort } from 'node:worker_threads';
import koffi from 'koffi';

const user32 = koffi.load('user32.dll');
const gdi32 = koffi.load('gdi32.dll');
const dwm = koffi.load('dwmapi.dll');
const msvcrt = koffi.load('msvcrt.dll');

const BITMAPINFOHEADER = koffi.struct('BITMAPINFOHEADER', {
  biSize: 'uint32',
  biWidth: 'int32',
  biHeight: 'int32',
  biPlanes: 'uint16',
  biBitCount: 'uint16',
  biCompression: 'uint32',
  biSizeImage: 'uint32',
  biXPelsPerMeter: 'int32',
  biYPelsPerMeter: 'int32',
  biClrUsed: 'uint32',
  biClrImportant: 'uint32',
});
const RGBQUAD = koffi.struct('RGBQUAD', { rgbBlue: 'uint8', rgbGreen: 'uint8', rgbRed: 'uint8', rgbReserved: 'uint8' });
const BITMAPINFO = koffi.struct('BITMAPINFO', { bmiHeader: BITMAPINFOHEADER, bmiColors: RGBQUAD });
const EnumProc = koffi.proto('int __stdcall EnumProc(void *hwnd, intptr lParam)');

const EnumWindows = user32.func('int __stdcall EnumWindows(EnumProc *cb, intptr lParam)');
const GetClassNameW = user32.func('int __stdcall GetClassNameW(void *h, void *buf, int n)');
const GetWindowRect = user32.func('int __stdcall GetWindowRect(void *h, void *r)');
const IsWindowVisible = user32.func('int __stdcall IsWindowVisible(void *h)');
const IsIconic = user32.func('int __stdcall IsIconic(void *h)');
const GetWindowThreadProcessId = user32.func('uint32 __stdcall GetWindowThreadProcessId(void *h, void *pid)');
const DwmGetWindowAttribute = dwm.func('int __stdcall DwmGetWindowAttribute(void *h, uint32 attr, void *pv, uint32 cb)');
const PrintWindow = user32.func('int __stdcall PrintWindow(void *h, void *hdc, uint32 flags)');
const GetDC = user32.func('void * __stdcall GetDC(void *h)');
const ReleaseDC = user32.func('int __stdcall ReleaseDC(void *h, void *hdc)');
const CreateCompatibleDC = gdi32.func('void * __stdcall CreateCompatibleDC(void *hdc)');
const CreateDIBSection = gdi32.func('void * __stdcall CreateDIBSection(void *hdc, BITMAPINFO *bmi, uint32 usage, void **bits, void *section, uint32 offset)');
const SelectObject = gdi32.func('void * __stdcall SelectObject(void *hdc, void *obj)');
const DeleteObject = gdi32.func('int __stdcall DeleteObject(void *obj)');
const DeleteDC = gdi32.func('int __stdcall DeleteDC(void *hdc)');
const StretchBlt = gdi32.func('int __stdcall StretchBlt(void *dst, int x, int y, int w, int h, void *src, int sx, int sy, int sw, int sh, uint32 rop)');
const SetStretchBltMode = gdi32.func('int __stdcall SetStretchBltMode(void *hdc, int mode)');
const memcpy = msvcrt.func('void *memcpy(void *dst, const void *src, size_t n)');

const SRCCOPY = 0x00cc0020;
const BLACKNESS = 0x00000042;
const HALFTONE = 4;
const PW_RENDERFULLCONTENT = 2;
const DWMWA_CLOAKED = 14;

const clsBuf = Buffer.alloc(512);
const rectBuf = Buffer.alloc(16);
const u32Buf = Buffer.alloc(4);
const ppBits = Buffer.alloc(8);

function classNameOf(hwnd) {
  GetClassNameW(hwnd, clsBuf, 255);
  return clsBuf.toString('utf16le').replace(/\0.*$/, '');
}

function rectOf(hwnd) {
  if (!GetWindowRect(hwnd, rectBuf)) return null;
  const left = rectBuf.readInt32LE(0);
  const top = rectBuf.readInt32LE(4);
  return { left, top, right: rectBuf.readInt32LE(8), bottom: rectBuf.readInt32LE(12), w: rectBuf.readInt32LE(8) - left, h: rectBuf.readInt32LE(12) - top };
}

function isCloaked(hwnd) {
  if (DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, u32Buf, 4) !== 0) return false;
  return u32Buf.readUInt32LE(0) !== 0;
}

function pidOf(hwnd) {
  GetWindowThreadProcessId(hwnd, u32Buf);
  return u32Buf.readUInt32LE(0);
}

/** 32 位顶朝下的 DIB 段，画完必须 free() */
function makeDib(w, h) {
  const screenDc = GetDC(null);
  const hdc = CreateCompatibleDC(screenDc);
  ReleaseDC(null, screenDc);
  const bmi = {
    bmiHeader: { biSize: 40, biWidth: w, biHeight: -h, biPlanes: 1, biBitCount: 32, biCompression: 0, biSizeImage: 0, biXPelsPerMeter: 0, biYPelsPerMeter: 0, biClrUsed: 0, biClrImportant: 0 },
    bmiColors: { rgbBlue: 0, rgbGreen: 0, rgbRed: 0, rgbReserved: 0 },
  };
  ppBits.writeBigUInt64LE(0n);
  const bmp = CreateDIBSection(hdc, bmi, 0, ppBits, null, 0);
  if (!bmp) {
    DeleteDC(hdc);
    throw new Error('CreateDIBSection 失败');
  }
  const bits = ppBits.readBigUInt64LE(0);
  SelectObject(hdc, bmp);
  SetStretchBltMode(hdc, HALFTONE);
  return {
    hdc,
    bmp,
    w,
    h,
    bits,
    read() {
      const out = Buffer.alloc(w * h * 4);
      memcpy(out, bits, out.length);
      for (let i = 3; i < out.length; i += 4) out[i] = 255; // PrintWindow 常把 alpha 写成 0，这里统一压成不透明
      return out;
    },
    free() {
      DeleteDC(hdc);
      DeleteObject(bmp);
    },
  };
}

/** 枚举 z 序（上→下）里位于 ourHwnd 下方的可见窗口；返回顺序仍是上→下 */
function windowsBelow(ourHwnd, excludePid, capture) {
  const job = { ourHwnd, excludePid, capture, list: [], hit: false };
  current = job;
  EnumWindows(enumCb, 0n);
  current = null;
  return job.list;
}

let current = null;
const enumCb = koffi.register((hwnd) => {
  const job = current;
  if (!job) return 0;
  try {
    const hwndVal = typeof hwnd === 'bigint' ? hwnd : BigInt(hwnd);
    if (job.ourHwnd != null && hwndVal === job.ourHwnd) {
      job.hit = true; // 从这里往下才是"小组件下面"的窗口
      return 1;
    }
    if (job.ourHwnd != null && !job.hit) return 1;
    if (!IsWindowVisible(hwnd) || IsIconic(hwnd) || isCloaked(hwnd)) return 1;
    if (pidOf(hwnd) === job.excludePid) return 1;
    const r = rectOf(hwnd);
    if (!r || r.w <= 0 || r.h <= 0) return 1;
    const c = job.capture;
    if (r.right <= c.x || r.left >= c.x + c.w || r.bottom <= c.y || r.top >= c.y + c.h) return 1;
    job.list.push({ hwnd: hwndVal, cls: classNameOf(hwnd), rect: r });
  } catch {
    /* 单个窗口读失败不影响其它 */
  }
  return 1;
}, koffi.pointer(EnumProc));

// 桌面（Progman）整窗渲染很贵（三联屏 8960x2160 要 80ms+），按捕获区域缓存
let desktopCache = null; // { key, at, dib: {w,h,bgra} }
const DESKTOP_CACHE_MS = 20_000;

function renderDesktopRegion(win, capture, outW, outH) {
  const key = `${capture.x},${capture.y},${capture.w},${capture.h},${outW}x${outH}`;
  if (desktopCache && desktopCache.key === key && Date.now() - desktopCache.at < DESKTOP_CACHE_MS) return desktopCache;
  const full = makeDib(win.rect.w, win.rect.h);
  try {
    PrintWindow(win.hwnd, full.hdc, PW_RENDERFULLCONTENT);
    const small = makeDib(outW, outH);
    // 从整窗位图里裁出捕获区域并缩放
    StretchBlt(small.hdc, 0, 0, outW, outH, full.hdc, capture.x - win.rect.left, capture.y - win.rect.top, capture.w, capture.h, SRCCOPY);
    const bgra = small.read();
    small.free();
    desktopCache = { key, at: Date.now(), bgra };
  } finally {
    full.free();
  }
  return desktopCache;
}

/**
 * 合成小组件（ourHwnd）正后方的画面：窗口矩形四周各扩 pad 像素（物理像素）。
 * 返回 { bgra, width, height }，尺寸为 (窗口+pad) × scale。
 */
export function compose({ pad = 80, scale = 0.5, ourHwnd = null, excludePid = 0 }) {
  let winRect;
  if (ourHwnd != null) {
    winRect = rectOf(ourHwnd);
    if (!winRect) throw new Error('读取小组件窗口矩形失败');
  } else {
    winRect = { left: 0, top: 0, w: 800, h: 600 };
  }
  const capture = { x: winRect.left - pad, y: winRect.top - pad, w: winRect.w + pad * 2, h: winRect.h + pad * 2 };
  const w = capture.w;
  const h = capture.h;
  const outW = Math.max(1, Math.round(w * scale));
  const outH = Math.max(1, Math.round(h * scale));
  const wins = windowsBelow(ourHwnd, excludePid, capture);
  const out = makeDib(outW, outH);
  try {
    // 先铺黑：万一没有桌面窗口也不至于出现未初始化像素
    StretchBlt(out.hdc, 0, 0, outW, outH, out.hdc, 0, 0, outW, outH, BLACKNESS);

    // 从最底层往上叠
    for (let i = wins.length - 1; i >= 0; i--) {
      const win = wins[i];
      if (win.cls === 'Progman') {
        const cached = renderDesktopRegion(win, capture, outW, outH);
        // 缓存是 BGRA 像素，直接拷进输出 DIB
        memcpy(out.bits, cached.bgra, Math.min(cached.bgra.length, outW * outH * 4));
        continue;
      }
      const tmp = makeDib(win.rect.w, win.rect.h);
      try {
        if (!PrintWindow(win.hwnd, tmp.hdc, PW_RENDERFULLCONTENT)) continue;
        const sx = Math.max(capture.x - win.rect.left, 0);
        const sy = Math.max(capture.y - win.rect.top, 0);
        const ex = Math.min(capture.x + capture.w - win.rect.left, win.rect.w);
        const ey = Math.min(capture.y + capture.h - win.rect.top, win.rect.h);
        const sw = ex - sx;
        const sh = ey - sy;
        if (sw <= 0 || sh <= 0) continue;
        const dx = Math.round((win.rect.left + sx - capture.x) * scale);
        const dy = Math.round((win.rect.top + sy - capture.y) * scale);
        StretchBlt(out.hdc, dx, dy, Math.round(sw * scale), Math.round(sh * scale), tmp.hdc, sx, sy, sw, sh, SRCCOPY);
      } finally {
        tmp.free();
      }
    }
    return { bgra: out.read(), width: outW, height: outH, windows: wins.length };
  } finally {
    out.free();
  }
}

parentPort.postMessage({ type: 'ready' });
parentPort.on('message', (msg) => {
  if (!msg || msg.type !== 'compose') return;
  try {
    const t0 = Date.now();
    const r = compose({ ...msg, ourHwnd: msg.ourHwnd != null ? BigInt(msg.ourHwnd) : null });
    parentPort.postMessage({ type: 'result', id: msg.id, ok: true, bgra: r.bgra, width: r.width, height: r.height, windows: r.windows, ms: Date.now() - t0 }, [r.bgra.buffer]);
  } catch (err) {
    parentPort.postMessage({ type: 'result', id: msg.id, ok: false, error: String(err?.message || err) });
  }
});
