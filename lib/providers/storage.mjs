// Google One 存储用量：Gmail / Drive / Photos 共用一个池。
// 浏览器桥接扩展（extension/）带着登录态读 one.google.com/storage/ 的页面源码（解析在 extension/storage-page.js），
// 只把数字推过来：已用字节、总量字节、套餐名、各产品（gmail / drive / photos）已用字节。
// 页面读不到总量时才按 Gemini 用量返回里的账号档位兜底推算（这是近似值：Pro 档实测有 5 TB 的，不一定都是 2 TiB）。

const TIER_TOTAL = { TIER1: 2n * 1024n ** 4n, TIER2: 30n * 1024n ** 4n };
const FREE_TOTAL = 15n * 1024n ** 3n;
const now = () => new Date().toISOString();
const PART_IDS = ['gmail', 'drive', 'photos'];

/** 按账号档位给存储总量（字节）；不认识的档位返回 null */
export function totalForTier(tier) {
  const key = typeof tier === 'string' ? tier : '';
  if (key in TIER_TOTAL) return Number(TIER_TOTAL[key]);
  return key ? null : Number(FREE_TOTAL);
}

const bytes = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);

/** 归一化成面板用的 provider data：一个 storage 类型的桶（按已用比例画条），桶里带各产品的用量明细 */
export function normalizeStorage({ usedBytes, totalBytes, parts, plan }) {
  const used = bytes(usedBytes);
  const total = typeof totalBytes === 'number' && Number.isFinite(totalBytes) && totalBytes > 0 ? totalBytes : null;
  const list = [];
  for (const p of Array.isArray(parts) ? parts : []) {
    const id = p && PART_IDS.includes(p.product) ? p.product : null;
    const b = bytes(p && p.bytes);
    if (id && b != null && !list.some((x) => x.id === id)) list.push({ id, usedBytes: b });
  }
  list.sort((a, b) => PART_IDS.indexOf(a.id) - PART_IDS.indexOf(b.id));
  return {
    planName: typeof plan === 'string' && plan ? plan.slice(0, 60) : null,
    account: '/u/0',
    groups: [
      {
        id: 'storage',
        name: 'Google One 存储',
        description: 'Gmail / Drive / Photos 共用 · 用量来自 one.google.com/storage 页面',
        buckets: [
          {
            id: 'storage',
            window: 'storage',
            label: '存储空间',
            usedBytes: used,
            totalBytes: total,
            parts: list,
            remaining: used != null && total != null ? Math.min(1, Math.max(0, 1 - used / total)) : null,
            resetTime: null,
          },
        ],
      },
    ],
  };
}

export const storageError = (code, message, hint = null) => ({ ok: false, fetchedAt: now(), source: 'one.google.com', data: null, error: { code, message, hint } });
