const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('company', {
  request: (name, data) => ipcRenderer.invoke('app', name, data),
  onProgress: callback => ipcRenderer.on('progress', (_, message) => callback(message))
});
