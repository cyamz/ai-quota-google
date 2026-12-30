// Gemini App（gemini.google.com 网页 / App 端）的用量。
// 用量页 https://gemini.google.com/usage 的数字来自一个 Relay 持久化查询（UsagePageQuery）：
// 只要登录 cookie，不需要 XSRF token。和 Antigravity 代码模型池（agy usage）是两个独立的池子。
// 请求由浏览器桥接扩展（extension/）在用户已登录的 Chrome 里发出，这里只负责拼 URL 和解析响应。

export const USAGE_PAGE = 'https://gemini.google.com/usage';

const SIGNATURE = '2/5lDNmBrHIZkSoin7wYb4bP/STTnKMgWgTsrorauoKeg='; // UsagePageQuery
const VARIABLES = JSON.stringify({
  g1Request: { entrypoints: ['GEMINI_USAGE_SETTINGS_UPGRADE_BANNER'] },
  workspaceRequest: { recommendationsForSurfaceRequests: [] },
  includeUsageLimits: true,
});

// 用量页上的三个池子。BOUNDED_CAP_DAILY 是每日刷新的功能池（Google 的返回里不写是哪个功能，剩余按 credits 计）
const POOLS = [
  ['GXU_FIVE_HOURLY', '5h', '5 小时滚动窗口'],
  ['GXU_WEEKLY', 'weekly', '7 天周上限'],
  ['BOUNDED_CAP_DAILY', 'daily', '每日功能池'],
];

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const now = () => new Date().toISOString();

/** 用量查询 URL；prefix 是多账号时的 /u/N（默认账号为空） */
export function usageUrl(prefix = '') {
  return `https://gemini.google.com${prefix}/_/BardChatUi/graphql/schemas/GEMINI_WEB_GRAPHQL/executeQuery?query_signature=${encodeURIComponent(SIGNATURE)}&variables=${encodeURIComponent(VARIABLES)}`;
}

function findUsage(viewer) {
  if (!isObj(viewer)) return undefined;
  const limits = viewer.if_can_see_usage_limits;
  if (isObj(limits) && isObj(limits.rpcs) && limits.rpcs.getUsageInfo !== undefined) return limits.rpcs.getUsageInfo;
  if (isObj(viewer.rpcs) && viewer.rpcs.getUsageInfo !== undefined) return viewer.rpcs.getUsageInfo;
  return undefined;
}

/**
 * 解析 executeQuery 的响应体。
 * 返回 null 表示这个账号读不到用量（没登录、被拒绝），调用方换下一个账号或提示重新登录；
 * 结构对不上则抛错，由调用方转成 GOOGLE_PARSE。
 */
export function parseGeminiUsage(text) {
  let results;
  try {
    results = JSON.parse(text.trim().replace(/^\)\]\}'\s*/, ''));
  } catch {
    throw new Error('不是 JSON（多半是被重定向到了登录页）');
  }
  if (!Array.isArray(results)) throw new Error('响应不是数组');
  const entries = results.filter(isObj).filter((e) => isObj(e.data) && 'viewer' in e.data);
  if (!entries.length) throw new Error('响应里没有 viewer');
  const entry = entries.find((e) => findUsage(e.data.viewer) !== undefined) || entries[0];
  const viewer = entry.data.viewer;
  // 未登录 / 无权限时接口照样 200，但在 viewer.status 里说明原因
  const rejection = isObj(viewer) && isObj(viewer.status) ? viewer.status.rejectionReason : null;
  if (typeof rejection === 'string' && rejection) return null;
  const usage = findUsage(viewer);
  if (usage == null) return null;
  if (!Array.isArray(usage.pools)) throw new Error('响应里没有 pools');
  const pools = usage.pools.filter(isObj);

  const buckets = [];
  for (const [type, win, label] of POOLS) {
    const pool = pools.find((p) => p.poolType === type);
    if (!pool) continue;
    const used = typeof pool.percentageUsed === 'number' && Number.isFinite(pool.percentageUsed) ? pool.percentageUsed : null;
    const reset = isObj(pool.gxu) && typeof pool.gxu.windowRefreshesAt === 'string' ? pool.gxu.windowRefreshesAt : null;
    // remainingCredits 是 proto 的 int64，JSON 里会是字符串（"20"）
    const rawCredits = pool.remainingCredits;
    const creditsNum = typeof rawCredits === 'string' && /^\d+$/.test(rawCredits) ? Number(rawCredits) : rawCredits;
    const credits = typeof creditsNum === 'number' && Number.isFinite(creditsNum) ? Math.round(creditsNum) : null;
    const description = credits == null ? label : `${label} · 剩余 ${credits.toLocaleString('en-US')} credits`;
    buckets.push({ id: `gemini-app-${win}`, window: win, label, remaining: used == null ? null : Math.min(1, Math.max(0, 1 - used)), resetTime: reset, disabled: false, credits, description });
  }
  if (!buckets.length) throw new Error('没有可识别的用量窗口');

  const overage = pools.find((p) => p.poolType === 'OVERAGE_CREDITS');
  return {
    plan: usage.subscriptionTier === 'TIER1' ? 'Pro' : usage.subscriptionTier || 'Free',
    tier: typeof usage.subscriptionTier === 'string' ? usage.subscriptionTier : '',
    buckets,
    overage: overage && typeof overage === 'object' ? { remaining: overage.creditsRemaining ?? null, expiresAt: overage.expiresAt ?? null } : null,
  };
}

/** 归一化成面板用的 provider data */
export function normalizeGeminiApp(parsed, { account = '/u/0' } = {}) {
  return {
    planName: parsed.plan,
    tier: parsed.tier || '',
    account,
    groups: [
      {
        id: 'gemini-app',
        name: 'Gemini App',
        description: `gemini.google.com 网页 / App 端额度 · ${parsed.plan}`,
        buckets: parsed.buckets,
      },
    ],
  };
}

export const geminiAppError = (code, message, hint = null) => ({ ok: false, fetchedAt: now(), source: USAGE_PAGE, data: null, error: { code, message, hint } });
