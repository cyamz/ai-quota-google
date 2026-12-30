// 主线程这边对合成 worker 的管理：合并请求、超时保护、把 BGRA 转成 JPEG 发给渲染层。
import { Worker } from 'node:worker_threads';
import { nativeImage } from 'electron';

const TIMEOUT_MS = 4000;

export function createBehind({ onError = null, onReady = null } = {}) {
  const worker = new Worker(new URL('./behind-worker.mjs', import.meta.url), { name: 'ai-quota-google-behind' });
  const pending = new Map();
  const waiting = [];
  let running = false;
  let seq = 0;

  worker.on('message', (msg) => {
    if (msg?.type === 'ready') return onReady?.();
    const cb = pending.get(msg.id);
    if (cb) cb(msg);
  });
  worker.on('error', (err) => onError?.(err));
  worker.on('exit', (code) => {
    if (code !== 0) onError?.(new Error(`合成线程退出（code ${code}）`));
  });

  function pump() {
    if (running || !waiting.length) return;
    // 合并：只保留最新的一个请求，所有等待者共享它的结果
    const latest = waiting[waiting.length - 1];
    const resolves = waiting.map((w) => w.resolve);
    waiting.length = 0;
    const id = ++seq;
    const timer = setTimeout(() => {
      if (!pending.has(id)) return;
      pending.delete(id);
      running = false;
      resolves.forEach((r) => r(null));
      pump();
    }, TIMEOUT_MS);
    pending.set(id, (msg) => {
      clearTimeout(timer);
      pending.delete(id);
      running = false;
      resolves.forEach((r) => r(msg));
      pump();
    });
    running = true;
    try {
      worker.postMessage({ type: 'compose', id, ...latest.params });
    } catch (err) {
      clearTimeout(timer);
      pending.delete(id);
      running = false;
      resolves.forEach((r) => r({ ok: false, error: `postMessage 失败：${err?.message || err}` }));
      pump();
    }
  }

  /**
   * 请求合成小组件后方的画面。
   * @returns {Promise<{ok:boolean, jpeg?:Buffer, width?:number, height?:number, ms?:number, error?:string}|null>} null = 超时
   */
  function compose(params) {
    return new Promise((resolve) => {
      waiting.push({ params, resolve });
      pump();
    }).then((msg) => {
      if (!msg) return null;
      if (!msg.ok) return { ok: false, error: msg.error };
      // 跨线程传过来的是 Uint8Array，nativeImage 要 Buffer
      const raw = Buffer.isBuffer(msg.bgra) ? msg.bgra : Buffer.from(msg.bgra.buffer, msg.bgra.byteOffset, msg.bgra.byteLength);
      const img = nativeImage.createFromBitmap(raw, { width: msg.width, height: msg.height });
      return { ok: true, jpeg: img.toJPEG(88), width: msg.width, height: msg.height, ms: msg.ms, windows: msg.windows };
    });
  }

  async function close() {
    await worker.terminate();
  }

  return { compose, close };
}
