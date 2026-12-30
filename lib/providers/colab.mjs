// Colab 计算单元（Compute Units）余额。
// 官方 colab CLI 的 `colab usage` 读的就是这个接口：GET /tun/m/ccu-info，返回余额、当前每小时消耗率、在跑的机器数。
// 只读这一个接口；机器列表 /tun/m/assignments 里带 VM 访问 token，不需要也不去碰。
// 请求由浏览器桥接扩展（extension/）在用户已登录的 Chrome 里发出，这里只负责拼 URL 和解析响应。

export const COLAB_HOME = 'https://colab.research.google.com/';
const XSSI_PREFIX = ")]}'\n";
const now = () => new Date().toISOString();

export function ccuInfoUrl({ authuser = 0 } = {}) {
  return `https://colab.research.google.com/tun/m/ccu-info?authuser=${authuser}`;
}

export const COLAB_HEADERS = {
  Accept: 'application/json',
  'X-Colab-Client-Agent': 'colab-cli',
};

/** 解析 ccu-info 响应；结构对不上抛错，由调用方转成 COLAB_PARSE */
export function parseCcuInfo(text) {
  const body = text.trim().startsWith(XSSI_PREFIX) ? text.slice(XSSI_PREFIX.length) : text;
  let json;
  try {
    json = JSON.parse(body);
  } catch {
    throw new Error('不是 JSON');
  }
  // 兼容 camelCase（线上）与 snake_case（CLI 的 pydantic 别名）
  const num = (...keys) => {
    for (const k of keys) if (typeof json[k] === 'number' && Number.isFinite(json[k])) return json[k];
    return null;
  };
  const balance = num('currentBalance', 'paidComputeUnitsBalance', 'current_balance', 'paid_compute_units_balance');
  if (balance == null) throw new Error('响应里没有 currentBalance');
  return {
    balance,
    ratePerHour: num('consumptionRateHourly', 'consumption_rate_hourly') ?? 0,
    machines: num('assignmentsCount', 'assignments_count') ?? 0,
  };
}

/** 归一化成面板用的 provider data：一个 "units" 类型的桶（不是百分比，是数量） */
export function normalizeColab(info, { authuser = 0 } = {}) {
  const idle = info.machines === 0;
  return {
    planName: null,
    account: `/u/${authuser}`,
    groups: [
      {
        id: 'colab',
        name: 'Colab 计算单元',
        description: 'colab.research.google.com · 按量计费的计算单元，跑机器时按小时扣',
        buckets: [
          {
            id: 'colab-units',
            window: 'units',
            label: '剩余计算单元',
            remainingCount: info.balance,
            burnRatePerHour: info.ratePerHour,
            machines: info.machines,
            // 没有"总量"概念，不用百分比条；remaining 只给健康度分级用（按绝对数量）
            remaining: null,
            note: idle ? '没有机器在跑，不消耗' : `${info.machines} 台机器运行中`,
          },
        ],
      },
    ],
  };
}

export const colabError = (code, message, hint = null) => ({ ok: false, fetchedAt: now(), source: 'colab.research.google.com/tun/m/ccu-info', data: null, error: { code, message, hint } });
