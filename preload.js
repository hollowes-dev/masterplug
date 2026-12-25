const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('mp',{call:(k,...a)=>ipcRenderer.invoke('call',k,...a),on:f=>ipcRenderer.on('ev',(_,k,v)=>f(k,v))});
