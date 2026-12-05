import { contextBridge, ipcRenderer } from "electron";

const api = {
  invoke(action: string, args: unknown) {
    return ipcRenderer.invoke("aureel:invoke", action, args);
  },
  appInfo() {
    return ipcRenderer.invoke("aureel:appInfo");
  },
  openDataFolder() {
    return ipcRenderer.invoke("aureel:openDataFolder");
  },
  onInvalidate(callback: () => void) {
    const listener = () => callback();
    ipcRenderer.on("aureel:invalidate", listener);
    return () => ipcRenderer.removeListener("aureel:invalidate", listener);
  },
};

contextBridge.exposeInMainWorld("aureel", api);
