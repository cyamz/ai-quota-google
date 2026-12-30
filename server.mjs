#!/usr/bin/env node
// AI Quota Google 浏览器模式：本地服务 + 自动打开浏览器。桌面小组件请用 widget.bat（desktop/main.mjs）。
import { spawn } from 'node:child_process';
import { loadConfig } from './lib/config.mjs';
import { findAgyPath } from './lib/providers/antigravity.mjs';
import { createServer, listenWithFallback, VERSION } from './lib/server.mjs';

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const config = loadConfig();
const app = createServer(config);

function openBrowser(url) {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try {
    spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } catch {
    /* 打不开浏览器就让用户自己点 */
  }
}

function fmtDur(ms) {
  if (!Number.isFinite(ms)) return '-';
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}天${h}时`;
  if (h > 0) return `${h}时${m}分`;
  return `${m}分${s % 60}秒`;
}

const fmtBytes = (n) => (n == null ? '-' : n >= 1024 ** 4 ? `${(n / 1024 ** 4).toFixed(2)} TB` : `${(n / 1024 ** 3).toFixed(1)} GB`);

async function runCheck() {
  console.log('AI Quota Google 自检');
  console.log(`  Node ${process.version} · agy: ${findAgyPath(config) || '未找到'}`);
  console.log('');
  const result = await app.collectQuota(true);
  const now = Date.now();
  for (const [key, title] of [
    ['antigravity', 'Gemini / Antigravity'],
    ['geminiApp', 'Gemini App'],
    ['colab', 'Colab 计算单元'],
    ['flow', 'Flow 积分'],
    ['storage', 'Google One 存储'],
  ]) {
    const p = result.providers[key];
    if (!p.ok) {
      console.log(`  [失败] ${title}：${p.error.message}${p.error.hint ? `\n         提示：${p.error.hint}` : ''}`);
      continue;
    }
    if (p.source) console.log(`  [正常] ${title} · ${p.source}`);
    for (const g of p.data.groups) {
      for (const b of g.buckets) {
        if (b.usedBytes != null) {
          console.log(`         ${g.name.padEnd(12, '　')} 已用 ${fmtBytes(b.usedBytes)}${b.totalBytes ? ` / ${fmtBytes(b.totalBytes)}` : ''}`);
          continue;
        }
        if (b.remainingCount != null) {
          console.log(`         ${g.name.padEnd(12, '　')} 剩余 ${b.remainingCount} ${b.window === 'credits' ? '积分' : '单元'}${b.resetTime ? ` · ${fmtDur(new Date(b.resetTime) - now)}后刷新` : ''}`);
          continue;
        }
        const win = b.window === '5h' ? '5小时' : b.window === 'weekly' ? '周  ' : b.window === 'daily' ? '日  ' : b.window;
        if (b.remaining == null) {
          console.log(`         ${g.name.padEnd(12, '　')} ${win.padEnd(4)} 暂不适用`);
          continue;
        }
        const reset = b.resetTime ? `${fmtDur(new Date(b.resetTime) - now)}后` : '';
        console.log(`         ${g.name.padEnd(12, '　')} ${win.padEnd(4)} 剩余 ${(b.remaining * 100).toFixed(1)}%`.padEnd(46) + (reset ? `${reset}重置` : ''));
      }
    }
  }
  console.log('');
  console.log(result.ok ? '  结论：至少一个数据源可用。桌面小组件：widget.bat；浏览器面板：npm start。' : '  结论：没有可用数据源，按上面的提示排查。');
}

if (flag('--check')) {
  await runCheck();
  process.exit(0);
}

try {
  if (process.env.AI_QUOTA_GOOGLE_SINGLE) {
    // 已有实例在跑就直接退出（widget.bat / 开机自启用）
    const probe = await fetch(`http://${config.host}:${config.port}/api/status`, { signal: AbortSignal.timeout(1500) }).catch(() => null);
    if (probe?.ok) {
      console.log(`[server] 已有实例在运行：http://${config.host}:${config.port}`);
      process.exit(0);
    }
  }
  const { url } = await listenWithFallback(app.server, { host: config.host, port: config.port });
  console.log('');
  console.log('  ✦ AI Quota Google  v' + VERSION);
  console.log(`    面板地址  ${url}`);
  console.log(`    Antigravity  ${findAgyPath(app.config) ? 'agy usage --json' : '未找到 agy CLI（设置里可指定路径）'}`);
  console.log('    Gemini App / Colab / Flow / 存储  来自浏览器桥接扩展（见 README）');
  console.log('    Ctrl+C 退出');
  console.log('');
  if (app.config.openBrowser && !flag('--no-open')) openBrowser(url);
} catch (err) {
  if (err.code === 'EADDRINUSE') {
    console.error(`[server] 端口 ${err.port} 附近都被占用，请在 config/config.json 里改 port`);
  } else {
    console.error(`[server] 启动失败：${err.message}`);
  }
  process.exit(1);
}
