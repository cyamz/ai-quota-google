// 渲染进程 ↔ 主进程 的安全桥：页面只拿到这几个方法，碰不到 Node。
const { contextBridge, ipcRenderer } = require('electron');

const on = (channel) => (cb) => {
  const listener = (_event, payload) => cb(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
};

contextBridge.exposeInMainWorld('quota', {
  desktop: true,
  state: () => ipcRenderer.invoke('widget:state'),
  resize: (width, height) => ipcRenderer.send('widget:resize', { width, height }),
  menu: () => ipcRenderer.send('widget:menu'),
  togglePin: () => ipcRenderer.send('widget:toggle-pin'),
  openBrowser: () => ipcRenderer.send('widget:open-browser'),
  quit: () => ipcRenderer.send('widget:quit'),
  openExtensionDir: () => ipcRenderer.send('widget:open-extension'),
  installBridge: () => ipcRenderer.send('widget:install-bridge'),
  copyExtensionDir: () => ipcRenderer.invoke('widget:copy-extension-dir'),
  openExtensions: () => ipcRenderer.send('widget:open-extensions'),
  openTarget: (target) => ipcRenderer.send('widget:open-target', target),
  dragStart: () => ipcRenderer.send('widget:drag-start'),
  dragEnd: () => ipcRenderer.send('widget:drag-end'),
  onState: on('widget:state-changed'),
  onWidth: on('widget:width'),
  onRefresh: on('widget:refresh'),
  onShowBridge: on('widget:show-bridge-guide'),
  onBehind: on('desktop:behind'),
});
