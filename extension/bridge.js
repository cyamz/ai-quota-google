// AI Quota Bridge 的页面侧脚本：注入到 gemini.google.com / flow.google.com / colab.research.google.com 的页面里，
// 替扩展发"同源"请求。扩展自己的 service worker 发出的请求没有页面的 Referer / Origin，这些接口会拒；
// 在站点自己的页面里发同样的请求，请求头天然就是对的，不需要改任何请求头（商店审核友好）。
// 只读：只请求用量/余额接口，不碰页面，cookie 不离开浏览器。
(() => {
  if (globalThis.__aiQuotaBridge) return;
  globalThis.__aiQuotaBridge = true;

  const read = async (url, init) => {
    const res = await fetch(url, { credentials: 'include', cache: 'no-store', ...init });
    return { status: res.status, url: res.url, body: await res.text() };
  };
  const failed = (err) => ({ status: 0, body: '', error: String(err && err.message ? err.message : err) });

  /** 从 Flow 首页的 WIZ_global_data 里取 token（"SNlM0e":"..." 这类） */
  const wiz = (html, key) => {
    const m = new RegExp(`"${key}":"([^"]*)"`).exec(html);
    return m ? m[1] : null;
  };

  /** Flow 积分：页面自己用 batchexecute 的 nzlxg 读余额。先 GET 首页拿 XSRF token（at）、会话 id 和 build label，再 POST */
  async function readFlow() {
    const shell = await read('https://flow.google.com/', { headers: { Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' } });
    const at = wiz(shell.body, 'SNlM0e');
    // 没有 SNlM0e 就是没登录（或没开通 Flow）
    if (!at) return { status: shell.status === 200 ? 401 : shell.status, body: '', error: 'FLOW_SIGNED_OUT' };
    const query = new URLSearchParams({ rpcids: 'nzlxg', 'source-path': '/', bl: wiz(shell.body, 'cfb2h') || '', 'f.sid': wiz(shell.body, 'FdrFJe') || '', hl: 'en', _reqid: String(1000 + Math.floor(Math.random() * 9000)), rt: 'c' });
    const body = new URLSearchParams({ 'f.req': JSON.stringify([[['nzlxg', '[]', null, 'generic']]]), at });
    return read(`https://flow.google.com/_/AiSandboxAngularFrontend/data/batchexecute?${query}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', 'X-Same-Domain': '1' },
      body: body.toString(),
    });
  }

  const JOBS = {
    // 显式写 Referer = 用量页（和页面自己发请求时一样）；同源请求才允许这样写
    gemini: ({ url }) => read(url, { referrer: 'https://gemini.google.com/usage', headers: { Accept: 'application/json' } }),
    colab: ({ url }) => read(url, { referrer: 'https://colab.research.google.com/', headers: { Accept: 'application/json', 'X-Colab-Client-Agent': 'colab-cli' } }),
    flow: readFlow,
  };

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || msg.type !== 'aq:read' || typeof msg.kind !== 'string' || !Object.hasOwn(JOBS, msg.kind)) return;
    JOBS[msg.kind](msg).then(sendResponse, (err) => sendResponse(failed(err)));
    return true; // 异步回应
  });
})();
