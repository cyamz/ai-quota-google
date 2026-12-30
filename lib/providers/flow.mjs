// Google Flow（flow.google.com，Veo 视频 / Nano Banana 出图）的积分余额。
// Flow 没有 REST API，页面自己用 batchexecute 内部 RPC 读积分：`nzlxg`，返回里 [0] 是余额、[6][0] 是下次每日刷新的秒级时间戳。
// 做法照 gflow-cli 摸清的线路：先 GET 首页拿页面里的 XSRF token（SNlM0e）等，再 POST batchexecute。
// 请求由浏览器桥接扩展（extension/）在用户已登录的 Chrome 里发出，这里只负责解析响应。

export const FLOW_HOME = 'https://flow.google.com/';
export const FLOW_RPC = 'nzlxg';
const now = () => new Date().toISOString();

/** 从首页 HTML 里取 WIZ_global_data 的值（"SNlM0e":"..." 这类） */
export function wizToken(html, key) {
  const m = new RegExp(`"${key}":"([^"]*)"`).exec(String(html || ''));
  return m ? m[1] : null;
}

/** 解析 batchexecute 的响应体，取出 nzlxg 的位置数组；结构对不上抛错，由调用方转成 FLOW_PARSE */
export function parseFlowCredits(text) {
  let body = String(text || '').trim();
  if (body.startsWith(")]}'")) body = body.slice(4).trimStart();
  let frames = null;
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line.startsWith('[')) continue;
    let decoded;
    try {
      decoded = JSON.parse(line);
    } catch {
      continue; // 长度行 / 非 JSON 行
    }
    if (!Array.isArray(decoded)) continue;
    for (const item of decoded) {
      if (Array.isArray(item) && item.length >= 3 && item[0] === 'wrb.fr' && item[1] === FLOW_RPC) {
        frames = item;
        break;
      }
    }
    if (frames) break;
  }
  if (!frames) throw new Error('响应里没有 nzlxg 帧');
  if (typeof frames[2] !== 'string') throw new Error('nzlxg 载荷为空（账号被拒或未开通 Flow）');
  let payload;
  try {
    payload = JSON.parse(frames[2]);
  } catch {
    throw new Error('nzlxg 载荷不是 JSON');
  }
  if (!Array.isArray(payload)) throw new Error('nzlxg 载荷不是数组');
  // 余额为 0 时 [0] 和 [5] 直接省略（null），按 gflow-cli 的实测读作 0
  const balance = typeof payload[0] === 'number' && Number.isFinite(payload[0]) ? payload[0] : 0;
  const secs = Array.isArray(payload[6]) && typeof payload[6][0] === 'number' ? payload[6][0] : null;
  return { balance, refreshTime: secs ? new Date(secs * 1000).toISOString() : null };
}

/** 归一化成面板用的 provider data：一个 "credits" 类型的桶（数量，不是百分比） */
export function normalizeFlow(info) {
  return {
    planName: null,
    account: '/u/0',
    groups: [
      {
        id: 'flow',
        name: 'Flow 积分',
        description: 'flow.google.com · Veo 视频按条扣积分，Nano Banana 出图不扣积分（有单独的每日张数限制，接口里没有）',
        buckets: [
          {
            id: 'flow-credits',
            window: 'credits',
            label: '剩余积分',
            remainingCount: info.balance,
            remaining: null, // 没有"总量"概念（按套餐每月发放），不用百分比条
            resetTime: info.refreshTime,
            note: info.refreshTime ? `每日刷新 · ${info.balance > 0 ? '可继续生成' : '积分用完，等每日刷新或购入'}` : info.balance > 0 ? '可继续生成' : '积分用完',
          },
        ],
      },
    ],
  };
}

export const flowError = (code, message, hint = null) => ({ ok: false, fetchedAt: now(), source: 'flow.google.com', data: null, error: { code, message, hint } });
