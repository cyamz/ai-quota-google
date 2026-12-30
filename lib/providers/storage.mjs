// Google One 存储用量（Google AI Pro 自带 2 TB，Ultra 30 TB，免费账号 15 GB；Gmail / Drive / Photos 共用）。
// 已用字节数来自 Drive 网页内嵌的 window['_DRIVE_ivd']（"en","<已用字节>"），由浏览器桥接扩展（extension/）带着登录态读取后只推这个数字。
// 总量接口里没有，按 Gemini 用量返回里的账号档位推：TIER1（Pro）2 TiB、TIER2（Ultra）30 TiB、其余 15 GiB。

const TIER_TOTAL = { TIER1: 2n * 1024n ** 4n, TIER2: 30n * 1024n ** 4n };
const FREE_TOTAL = 15n * 1024n ** 3n;
const now = () => new Date().toISOString();

/** 按账号档位给存储总量（字节）；不认识的档位返回 null */
export function totalForTier(tier) {
  const key = typeof tier === 'string' ? tier : '';
  if (key in TIER_TOTAL) return Number(TIER_TOTAL[key]);
  return key ? null : Number(FREE_TOTAL);
}

/** 归一化成面板用的 provider data：一个 storage 类型的桶（按已用比例画条） */
export function normalizeStorage({ usedBytes, totalBytes }) {
  const used = typeof usedBytes === 'number' && Number.isFinite(usedBytes) ? usedBytes : null;
  const total = typeof totalBytes === 'number' && Number.isFinite(totalBytes) && totalBytes > 0 ? totalBytes : null;
  return {
    planName: null,
    account: '/u/0',
    groups: [
      {
        id: 'storage',
        name: 'Google One 存储',
        description: 'Gmail / Drive / Photos 共用 · 用量来自 Drive 网页，总量按套餐档位推算',
        buckets: [
          {
            id: 'storage',
            window: 'storage',
            label: '存储空间',
            usedBytes: used,
            totalBytes: total,
            remaining: used != null && total != null ? Math.min(1, Math.max(0, 1 - used / total)) : null,
            resetTime: null,
          },
        ],
      },
    ],
  };
}

export const storageError = (code, message, hint = null) => ({ ok: false, fetchedAt: now(), source: 'drive.google.com', data: null, error: { code, message, hint } });
