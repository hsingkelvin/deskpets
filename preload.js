const { contextBridge, ipcRenderer } = require('electron');

const CHANNELS = ['cursor', 'add', 'settings', 'sleep-all', 'clear', 'pet-action', 'test-sound'];

contextBridge.exposeInMainWorld('desk', {
  on(channel, fn) {
    if (CHANNELS.includes(channel)) ipcRenderer.on(channel, (_e, data) => fn(data));
  },
  setIgnore: (ignore) => ipcRenderer.send('set-ignore', ignore),
  petMenu: (id) => ipcRenderer.send('pet-menu', id),
  ready: () => ipcRenderer.send('ready'),
  // 列出自訂音檔（使用者資料夾的 sounds/ 和程式內的 sounds/）
  listSounds: () => ipcRenderer.sendSync('sound-files'),
});
