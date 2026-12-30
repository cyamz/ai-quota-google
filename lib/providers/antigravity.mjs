import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// 官方 Antigravity CLI 的 `agy usage --json` 是最稳的数据源：登录态、project id、
// daily-cloudcode-pa 的 retrieveUserQuotaSummary 调用都由 CLI 自己处理，不用碰本机凭据。
const TIMEOUT_MS = 45_000;

const GROUP_NAMES = {
  'gemini models': 'Gemini 模型组',
  'claude and gpt models': 'Claude & GPT 组',
};

const BUCKET_LABELS = {
  '5h': '5 小时滚动窗口',
  weekly: '7 天周上限',
};

function candidates(config) {
  const list = [];
  if (config?.antigravity?.agyPath) list.push(config.antigravity.agyPath);
  if (process.env.AGY_PATH) list.push(process.env.AGY_PATH);
  if (process.env.LOCALAPPDATA) {
    list.push(path.join(process.env.LOCALAPPDATA, 'agy', 'bin', process.platform === 'win32' ? 'agy.exe' : 'agy'));
  }
  list.push('agy');
  return list;
}

/** 第一个确定存在的可执行文件（状态接口用） */
export function findAgyPath(config) {
  for (const exe of candidates(config)) {
    if (exe === 'agy') {
      const dirs = (process.env.PATH || '').split(path.delimiter);
      const hit = dirs.find((d) => {
        const p = path.join(d, process.platform === 'win32' ? 'agy.exe' : 'agy');
        try {
          return fs.statSync(p).isFile();
        } catch {
          return false;
        }
      });
      return hit ? path.join(hit, process.platform === 'win32' ? 'agy.exe' : 'agy') : null;
    }
    try {
      if (fs.statSync(exe).isFile()) return exe;
    } catch {
      /* 继续找下一个 */
    }
  }
  return null;
}

function run(exe, args) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (v) => {
      if (!settled) {
        settled = true;
        resolve(v);
      }
    };
    let child;
    try {
      child = spawn(exe, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (err) {
      return done({ error: err, stdout: '', stderr: '' });
    }
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill();
      done({ timedOut: true, stdout, stderr });
    }, TIMEOUT_MS);
    child.stdout.on('data', (d) => {
      stdout += d;
    });
    child.stderr.on('data', (d) => {
      stderr += d;
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      done({ error: err, stdout, stderr });
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      done({ code, signal, stdout, stderr });
    });
  });
}

function fail(code, message, hint = null, extra = {}) {
  return { ok: false, fetchedAt: new Date().toISOString(), source: 'agy usage --json', data: null, error: { code, message, hint }, ...extra };
}

function parseJson(text) {
  const trimmed = (text || '').trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    /* CLI 可能在 JSON 前打印日志，逐行兜底 */
  }
  for (const line of trimmed.split(/\r?\n/).reverse()) {
    const l = line.trim();
    if (l.startsWith('{')) {
      try {
        return JSON.parse(l);
      } catch {
        /* keep looking */
      }
    }
  }
  return null;
}

const clamp01 = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : null);

/** 把 `agy usage --json` 的 command.data.groups 映射成统一结构 */
export function normalizeAgyUsage(json) {
  const groups = Array.isArray(json?.command?.data?.groups) ? json.command.data.groups : [];
  return groups
    .filter((g) => g && Array.isArray(g.buckets))
    .map((g, i) => {
      const lower = String(g.name || '').toLowerCase();
      const id = /claude|gpt/.test(lower) ? '3p' : /gemini/.test(lower) ? 'gemini' : `group-${i}`;
      return {
        id,
        name: GROUP_NAMES[lower] || g.name || `模型组 ${i + 1}`,
        nameEn: g.name || '',
        description: g.description || '',
        buckets: g.buckets
          .map((b) => {
            const window = b.window === 'weekly' ? 'weekly' : '5h';
            return {
              id: b.id || `${id}-${window}`,
              window,
              label: BUCKET_LABELS[window],
              remaining: b.disabled ? null : clamp01(Number(b.remaining_fraction)),
              resetTime: b.reset_time || null,
              disabled: !!b.disabled,
              description: b.description || '',
            };
          })
          .sort((a, b) => (a.window === b.window ? 0 : a.window === '5h' ? -1 : 1)),
      };
    });
}

export async function fetchAntigravity(config) {
  const started = Date.now();
  let lastError = null;

  for (const exe of candidates(config)) {
    if (exe !== 'agy' && !fs.existsSync(exe)) continue;

    const res = await run(exe, ['usage', '--json']);
    const latencyMs = Date.now() - started;

    if (res.error) {
      if (res.error.code === 'ENOENT') {
        lastError = fail('AGY_NOT_FOUND', '未找到 agy CLI', '安装 Antigravity CLI 后重新登录（agy login），或在设置里填写 agy 可执行文件路径');
        continue;
      }
      lastError = fail('AGY_SPAWN', `无法启动 agy：${res.error.message}`);
      continue;
    }
    if (res.timedOut) {
      return fail('AGY_TIMEOUT', `agy usage 超过 ${TIMEOUT_MS / 1000}s 未返回`, 'Antigravity 可能正在启动或共享服务繁忙，稍后重试', { latencyMs });
    }

    const text = `${res.stderr || ''}\n${res.stdout || ''}`.trim();
    if (res.code !== 0) {
      const needLogin = /login|sign in|unauth|credential|not logged/i.test(text);
      return fail('AGY_ERROR', (text || `agy 退出码 ${res.code}`).slice(0, 400), needLogin ? '请先执行 agy login 登录 Antigravity 账号' : null, { latencyMs });
    }

    const json = parseJson(res.stdout);
    if (!json) return fail('AGY_PARSE', '无法解析 agy 输出', 'agy 版本可能不兼容，试试 agy update', { latencyMs });

    const groups = normalizeAgyUsage(json);
    if (!groups.length) {
      return fail('AGY_EMPTY', 'agy 没有返回任何额度分组', '请确认已登录（agy login）且账号有可用额度', { latencyMs });
    }

    return {
      ok: true,
      fetchedAt: new Date().toISOString(),
      latencyMs,
      source: `${path.basename(exe)} usage --json`,
      exe,
      data: { groups },
      error: null,
    };
  }

  return lastError || fail('AGY_NOT_FOUND', '未找到 agy CLI', '安装 Antigravity CLI（https://antigravity.google）后重新运行');
}
