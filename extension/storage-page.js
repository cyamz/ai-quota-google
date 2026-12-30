// 解析 one.google.com/storage/ 的页面源码，只输出数字和产品名（页面本身不下发）。
// 这一页是服务端渲染的，源码里同时带着精确字节数和格式化文本（2026-12 实测，中文界面；英文界面只是文案不同）：
//   总量 + 套餐名：   [[["5497558138880","5 TB"],"Google One 会员服务"]]
//   各产品用量：     [3,["19491705154","18.15 GB"],"Google 相册",…]（云端硬盘 / Gmail 同样写法）
//   已用量：         <div class="…">已使用 18.35 GB，共 5 TB</div>（英文 "18.35 GB of 5 TB used"）
//                    再按 "18.35 GB" 这个文本找回精确字节 ["19706631591","18.35 GB"]
// 换算按 1024 进制（5 TB = 5497558138880）。

const TUPLE = (fmt) => new RegExp(`\\["(\\d{6,16})","${fmt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"\\]`);
const PLAN_RE = /\[\[\["(\d{6,16})","([^"]{1,24})"\],"([^"]{2,80})"\]\]/;
const PRODUCT_RE = /\["(\d{6,16})","([^"]{1,24})"\],"([^"]{2,40})"/g;
// 两个容量写法挨在一起（中间最多 12 个非数字字符）："18.35 GB，共 5 TB" / "18.35 GB of 5 TB"
const SENTENCE_RE = /(\d+(?:[.,]\d+)?)\s*(TB|GB|MB)\b[^\d<]{1,12}?(\d+(?:[.,]\d+)?)\s*(TB|GB|MB)\b/g;
const MULT = { MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 };
const norm = (v, u) => ({ n: Number(String(v).replace(',', '.')), u: String(u).toUpperCase() });
const toBytes = (v, u) => {
  const { n, u: unit } = norm(v, u);
  return MULT[unit] ? n * MULT[unit] : null;
};
const fmtOf = (v, u) => {
  const { n, u: unit } = norm(v, u);
  return `${Number.isFinite(n) ? String(n) : v} ${unit}`;
};
const productKey = (name) => (/相册|photos|foto/i.test(name) ? 'photos' : /云端硬盘|drive/i.test(name) ? 'drive' : /gmail/i.test(name) ? 'gmail' : '');

/** 返回 { usedBytes, totalBytes, plan, parts:[{ product, bytes }]；找不到的项为 null / 空数组 */
export function parseStoragePage(html) {
  const text = String(html || '');
  const out = { usedBytes: null, totalBytes: null, plan: '', parts: [] };
  const plan = PLAN_RE.exec(text);
  if (plan) {
    out.totalBytes = Number(plan[1]);
    out.plan = plan[3];
  }
  const visible = text.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
  const planFmt = plan ? plan[2].replace(/\s+/g, ' ').trim() : '';
  let sentence = null;
  for (const m of visible.matchAll(SENTENCE_RE)) {
    // 优先认"第二个容量 == 套餐总量"的那句，避免把升级广告里的"15 GB … 2 TB"当成用量
    if (!plan || fmtOf(m[3], m[4]) === planFmt) {
      sentence = m;
      break;
    }
    sentence = sentence || m;
  }
  if (sentence) {
    const usedFmt = fmtOf(sentence[1], sentence[2]);
    const exact = TUPLE(usedFmt).exec(text) || TUPLE(usedFmt.replace('.', ',')).exec(text);
    out.usedBytes = exact ? Number(exact[1]) : toBytes(sentence[1], sentence[2]);
    if (out.totalBytes == null) out.totalBytes = toBytes(sentence[3], sentence[4]);
  }
  for (const m of text.matchAll(PRODUCT_RE)) {
    const key = productKey(m[3]);
    if (key && !out.parts.some((p) => p.product === key)) out.parts.push({ product: key, bytes: Number(m[1]) });
  }
  if (!Number.isFinite(out.usedBytes)) out.usedBytes = null;
  if (!Number.isFinite(out.totalBytes) || out.totalBytes <= 0) out.totalBytes = null;
  return out;
}
