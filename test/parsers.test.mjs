// 解析器单测：node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { usageUrl, parseGeminiUsage, normalizeGeminiApp } from '../lib/providers/gemini-app.mjs';
import { parseCcuInfo, normalizeColab, ccuInfoUrl } from '../lib/providers/colab.mjs';
import { parseFlowCredits, normalizeFlow, wizToken } from '../lib/providers/flow.mjs';
import { normalizeStorage, totalForTier } from '../lib/providers/storage.mjs';
import { parseStoragePage } from '../extension/storage-page.js';

test('usageUrl 带上 query_signature 与 variables', () => {
  const u = new URL(usageUrl('/u/1'));
  assert.equal(u.pathname, '/u/1/_/BardChatUi/graphql/schemas/GEMINI_WEB_GRAPHQL/executeQuery');
  assert.equal(u.searchParams.get('query_signature'), '2/5lDNmBrHIZkSoin7wYb4bP/STTnKMgWgTsrorauoKeg=');
  assert.equal(JSON.parse(u.searchParams.get('variables')).includeUsageLimits, true);
});

test('parseGeminiUsage：XSSI 前缀 + 嵌套在 if_can_see_usage_limits 下', () => {
  const usage = {
    subscriptionTier: 'TIER1',
    pools: [
      { poolType: 'GXU_FIVE_HOURLY', percentageUsed: 0.13, gxu: { windowRefreshesAt: '2026-12-30T10:00:00.000Z' } },
      { poolType: 'GXU_WEEKLY', percentageUsed: 0.27, gxu: { windowRefreshesAt: '2027-01-05T00:00:00.000Z' } },
    ],
  };
  const body =
    ")]}'\n" +
    JSON.stringify([{ data: { viewer: { if_can_see_usage_limits: { rpcs: { getUsageInfo: usage } } } } }, { data: { somethingElse: 1 } }]);
  const parsed = parseGeminiUsage(body);
  assert.equal(parsed.plan, 'Pro');
  assert.equal(parsed.buckets.length, 2);
  assert.equal(parsed.buckets[0].window, '5h');
  assert.ok(Math.abs(parsed.buckets[0].remaining - 0.87) < 1e-9);
  assert.equal(parsed.buckets[0].resetTime, '2026-12-30T10:00:00.000Z');
  assert.ok(Math.abs(parsed.buckets[1].remaining - 0.73) < 1e-9);
  const data = normalizeGeminiApp(parsed, { account: '/u/0' });
  assert.equal(data.groups[0].id, 'gemini-app');
  assert.equal(data.groups[0].buckets[0].id, 'gemini-app-5h');
});

test('parseGeminiUsage：旧位置 viewer.rpcs + 超额使用截断到 0', () => {
  const usage = {
    subscriptionTier: 'FREE',
    pools: [{ poolType: 'GXU_FIVE_HOURLY', percentageUsed: 1.2, gxu: { windowRefreshesAt: '2026-12-30T10:00:00.000Z' } }],
  };
  const parsed = parseGeminiUsage(JSON.stringify([{ data: { viewer: { rpcs: { getUsageInfo: usage } } } }]));
  assert.equal(parsed.plan, 'FREE');
  assert.equal(parsed.buckets[0].remaining, 0);
  assert.equal(parsed.buckets.length, 1);
});

test('parseGeminiUsage：被拒绝的账号（容器为 null）返回 null', () => {
  const body = JSON.stringify([{ data: { viewer: { if_can_see_usage_limits: null } }, errors: [{ path: ['viewer', 'if_can_see_usage_limits'], extensions: { status: { code: 7 } } }] }]);
  assert.equal(parseGeminiUsage(body), null);
});

test('parseGeminiUsage：未登录时接口 200 但带 rejectionReason，返回 null', () => {
  const body = JSON.stringify([{ data: { viewer: { status: { rejectionReason: 'UNAUTHENTICATED', featureGates: { canSeeUsageLimits: true } } } } }]);
  assert.equal(parseGeminiUsage(body), null);
});

test('parseGeminiUsage：HTML / 结构不对时抛错', () => {
  assert.throws(() => parseGeminiUsage('<!doctype html><html></html>'), /不是 JSON/);
  assert.throws(() => parseGeminiUsage(JSON.stringify({ foo: 1 })), /不是数组/);
  assert.throws(() => parseGeminiUsage(JSON.stringify([{ data: { viewer: { rpcs: { getUsageInfo: { pools: 'nope' } } } } }])), /pools/);
});

test('parseCcuInfo：camelCase / snake_case / XSSI 前缀都认', () => {
  assert.deepEqual(parseCcuInfo(")]}'\n" + JSON.stringify({ currentBalance: 2553.4, consumptionRateHourly: 0, assignmentsCount: 0 })), { balance: 2553.4, ratePerHour: 0, machines: 0 });
  assert.deepEqual(parseCcuInfo(JSON.stringify({ paid_compute_units_balance: 12.5, consumption_rate_hourly: 1.75, assignments_count: 2 })), { balance: 12.5, ratePerHour: 1.75, machines: 2 });
  assert.throws(() => parseCcuInfo('<html>'), /不是 JSON/);
  assert.throws(() => parseCcuInfo(JSON.stringify({ foo: 1 })), /currentBalance/);
});

test('normalizeColab：units 桶', () => {
  const data = normalizeColab({ balance: 100, ratePerHour: 2, machines: 1 }, { authuser: 1 });
  const b = data.groups[0].buckets[0];
  assert.equal(b.window, 'units');
  assert.equal(b.remainingCount, 100);
  assert.equal(b.burnRatePerHour, 2);
  assert.equal(b.machines, 1);
  assert.equal(b.note, '1 台机器运行中');
  assert.equal(data.account, '/u/1');
  assert.equal(ccuInfoUrl({ authuser: 1 }), 'https://colab.research.google.com/tun/m/ccu-info?authuser=1');
});

test('parseGeminiUsage：BOUNDED_CAP_DAILY 每日池也进 buckets，并带上剩余 credits', () => {
  const usage = { subscriptionTier: 'TIER1', pools: [
    { poolType: 'BOUNDED_CAP_DAILY', percentageUsed: 0, remainingCredits: 20, gxu: null },
    { poolType: 'GXU_FIVE_HOURLY', percentageUsed: 0.06, remainingCredits: 2245, gxu: { windowRefreshesAt: '2026-12-30T16:10:48.000Z' } } ] };
  const parsed = parseGeminiUsage(JSON.stringify([{ data: { viewer: { if_can_see_usage_limits: { rpcs: { getUsageInfo: usage } } } } }]));
  assert.deepEqual(parsed.buckets.map((b) => b.window), ['5h', 'daily']);
  const daily = parsed.buckets.find((b) => b.window === 'daily');
  assert.equal(daily.remaining, 1);
  assert.equal(daily.resetTime, null);
  assert.equal(daily.credits, 20);
  assert.match(daily.description, /20/);
  assert.match(parsed.buckets[0].description, /2,245/);
});

test('parseFlowCredits：batchexecute 信封里的 nzlxg 帧，[0] 余额、[6][0] 刷新时间', () => {
  const payload = JSON.stringify([50, 3, 8, 1, null, 50, [1764508800]]);
  const frame = JSON.stringify([['wrb.fr', 'nzlxg', payload, null, null, null, 'generic']]);
  const body = ")]}'\n" + frame.length + '\n' + frame + '\n';
  const info = parseFlowCredits(body);
  assert.equal(info.balance, 50);
  assert.equal(info.refreshTime, new Date(1764508800 * 1000).toISOString());
  const data = normalizeFlow(info);
  assert.equal(data.groups[0].buckets[0].remainingCount, 50);
  assert.equal(data.groups[0].buckets[0].id, 'flow-credits');
});

test('parseFlowCredits：余额为 0 时 [0] 省略读作 0；没有帧抛错', () => {
  const zero = JSON.stringify([['wrb.fr', 'nzlxg', JSON.stringify([null, 1, 2, 2, null, null, [1764508800]]), null, null, null, 'generic']]);
  assert.equal(parseFlowCredits(")]}'\n" + zero).balance, 0);
  assert.throws(() => parseFlowCredits('<html>login</html>'), /nzlxg/);
  assert.throws(() => parseFlowCredits(")]}'\n" + JSON.stringify([['wrb.fr', 'nzlxg', null, null, null, 7]])), /载荷/);
  assert.equal(wizToken('x"SNlM0e":"abc123"y', 'SNlM0e'), 'abc123');
  assert.equal(wizToken('<html></html>', 'SNlM0e'), null);
});

test('storage：总量按账号档位兜底（Pro 2 TiB / Ultra 30 TiB / 免费 15 GiB），明细按 gmail / drive / photos 排序', () => {
  assert.equal(totalForTier('TIER1'), 2 * 1024 ** 4);
  assert.equal(totalForTier('TIER2'), 30 * 1024 ** 4);
  assert.equal(totalForTier(''), 15 * 1024 ** 3);
  assert.equal(totalForTier('TIER9'), null);
  const data = normalizeStorage({ usedBytes: 143 * 1024 ** 3, totalBytes: totalForTier('TIER1'), parts: [{ product: 'photos', bytes: 100 }, { product: 'gmail', bytes: 20 }, { product: 'bogus', bytes: 5 }], plan: 'Google One' });
  const b = data.groups[0].buckets[0];
  assert.equal(b.window, 'storage');
  assert.ok(Math.abs(b.remaining - (1 - 143 / 2048)) < 1e-12);
  assert.deepEqual(b.parts, [{ id: 'gmail', usedBytes: 20 }, { id: 'photos', usedBytes: 100 }]);
  assert.equal(data.planName, 'Google One');
  assert.equal(normalizeStorage({ usedBytes: null }).groups[0].buckets[0].usedBytes, null);
  assert.deepEqual(normalizeStorage({ usedBytes: 1 }).groups[0].buckets[0].parts, []);
});

// one.google.com/storage/ 源码的骨架：数字和真实页面一个写法（换成假数据）
const onePage = (sentence, planName = 'Google One 会员服务', productNames = ['Google 相册', 'Gmail', 'Google 云端硬盘']) => `<!doctype html><html lang="zh-CN"><head><style>.a{font-size:12px}</style></head><body>
<div class="tGIlDd">您已获得 2 TB 的存储空间</div><div>您的 Google 账号自带 15 GB 存储空间，这部分空间已包含在其他 Google One 方案提供的总存储空间内。</div>
<div class="qN8oze">${sentence}</div>
<script>AF_initDataCallback({key: 'ds:1', data:[], sideChannel: {}});</script>
<script>AF_initDataCallback({key: 'ds:2', hash: '1', data:[[["someone@example.com",null,2,null,[1]],null,[3,["214748364800","200 GB"],${JSON.stringify(productNames[0])},"desc",[0.1,0.2,0.3]], [4,["214748365","0.2 GB"],${JSON.stringify(productNames[1])},"desc"], [[2,["322122547","0.3 GB"],${JSON.stringify(productNames[2])},"desc"], null,["214748365542","200.5 GB"],["0","0 GB"],"0",[[["2199023255552","2 TB"],${JSON.stringify(planName)}]],null,["1981534890010","1.8 TB"],null,1,[null,"您已获得 2 TB 的存储空间"]], sideChannel: {}});</script>
</body></html>`;

test('parseStoragePage：中文页 —— "已使用 200.5 GB，共 2 TB" 找回精确字节，总量 / 套餐 / 各产品明细', () => {
  const r = parseStoragePage(onePage('已使用 200.5 GB，共 2 TB'));
  assert.equal(r.usedBytes, 214748365542);
  assert.equal(r.totalBytes, 2199023255552);
  assert.equal(r.plan, 'Google One 会员服务');
  assert.deepEqual(r.parts, [{ product: 'photos', bytes: 214748364800 }, { product: 'gmail', bytes: 214748365 }, { product: 'drive', bytes: 322122547 }]);
});

test('parseStoragePage：英文页 "200.5 GB of 2 TB used"，产品名 Google Photos / Gmail / Google Drive', () => {
  const r = parseStoragePage(onePage('200.5 GB of 2 TB used', 'Google One Premium', ['Google Photos', 'Gmail', 'Google Drive']));
  assert.equal(r.usedBytes, 214748365542);
  assert.equal(r.totalBytes, 2199023255552);
  assert.equal(r.plan, 'Google One Premium');
  assert.deepEqual(r.parts.map((p) => p.product), ['photos', 'gmail', 'drive']);
});

test('parseStoragePage：套餐块缺失时用句子里的容量换算（1024 进制）；没有句子的页面全空', () => {
  const noPlan = onePage('已使用 3 GB，共 15 GB', 'x').replace(/\[\[\["2199023255552","2 TB"\],"x"\]\]/, 'null');
  const r = parseStoragePage(noPlan);
  assert.equal(r.usedBytes, 3 * 1024 ** 3);
  assert.equal(r.totalBytes, 15 * 1024 ** 3);
  assert.equal(r.plan, '');
  const empty = parseStoragePage('<html><body>请登录</body></html>');
  assert.deepEqual(empty, { usedBytes: null, totalBytes: null, plan: '', parts: [] });
});
