const statusEl = document.getElementById('status');
const msg = (name, subs) => chrome.i18n.getMessage(name, subs);
document.documentElement.lang = chrome.i18n.getUILanguage();
for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = msg(node.dataset.i18n);

const ago = (ms) => {
  const s = Math.round(ms / 1000);
  return s < 60 ? msg('secondsAgo', [s]) : msg('minutesAgo', [Math.round(s / 60)]);
};

function render(s) {
  if (s.lastError) {
    statusEl.textContent = s.lastError;
    statusEl.className = 'err';
  } else if (s.lastPush) {
    statusEl.textContent = msg('connected', [s.port, ago(Date.now() - s.lastPush)]);
    statusEl.className = 'ok';
  } else {
    statusEl.textContent = msg('neverPushed');
  }
}

chrome.runtime.sendMessage('status').then(render);
document.getElementById('now').addEventListener('click', () => {
  statusEl.textContent = msg('syncing');
  chrome.runtime.sendMessage('poll-now').then(render);
});
