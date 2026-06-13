const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("diskApi", {
  getDrives: () => ipcRenderer.invoke("drives:get")
});
