const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('panel', {
  get: () => ipcRenderer.invoke('panel:get'),
  set: (patch) => ipcRenderer.send('panel:set', patch),
  action: (action, id) => ipcRenderer.send('panel:action', { action, id }),
  login: (on) => ipcRenderer.send('panel:login', on),
  on: (ch, fn) => { if (['settings', 'paused'].includes(ch)) ipcRenderer.on(ch, (_e, d) => fn(d)); },
});
