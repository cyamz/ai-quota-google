const statusEl = document.getElementById('status');
const tabsEl = document.getElementById('tabs');
const keepEl = document.getElementById('keepTabs');
const nowEl = document.getElementById('now');
const msg = (name, subs) => chrome.i18n.getMessage(name, subs);
document.documentElement.lang = chrome.i18n.getUILanguage();
for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = msg(node.dataset.i18n);

const ago = (ms) => {
  const s = Math.round(ms / 1000);
  return s < 60 ? msg('secondsAgo', [s]) : msg('minutesAgo', [Math.round(s / 60)]);
};

/** 标签页一行：常驻模式列出现在开着的；按需模式提示"开着网站时才同步" */
function renderTabs(s) {
  const names = [['gemini', 'siteGemini'], ['flow', 'siteFlow'], ['colab', 'siteColab']];
  const present = names.filter(([k]) => s.tabs && s.tabs[k] > 0).map(([, n]) => msg(n));
  tabsEl.textContent = s.keepTabs ? msg('tabsLine', [present.length ? present.join(' · ') : msg('tabsNone')]) : present.length ? msg('demandActive', [present.join(' · ')]) : msg('demandIdle');
}

function render(s) {
  if (s.lastError) {
    statusEl.textContent = s.lastError;
    statusEl.className = 'err';
  } else if (s.lastPush) {
    statusEl.textContent = msg('connected', [s.port, ago(Date.now() - s.lastPush)]);
    statusEl.className = 'ok';
  } else {
    statusEl.textContent = msg('neverPushed');
    statusEl.className = '';
  }
  keepEl.checked = !!s.keepTabs;
  renderTabs(s);
}

chrome.runtime.sendMessage('status').then(render);
keepEl.addEventListener('change', () => chrome.runtime.sendMessage({ type: 'set-keep-tabs', value: keepEl.checked }).then(render));
nowEl.addEventListener('click', () => {
  statusEl.textContent = msg('syncing');
  nowEl.disabled = true;
  chrome.runtime.sendMessage('poll-now').then((s) => {
    nowEl.disabled = false;
    render(s);
  });
});
