import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow, ipcMain, Menu, protocol, shell } from "electron";
import { Actions } from "./actions";
import { LocalBlobStore } from "./blobs";
import { createDatabase } from "./database";
import { createInference } from "./inference";

const runtimeDir = fileURLToPath(new URL(".", import.meta.url));

app.setName("Aureel");
app.setAppUserModelId("com.aureel.desktop");

protocol.registerSchemesAsPrivileged([
  {
    scheme: "aureel",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
    },
  },
]);

let mainWindow: BrowserWindow | null = null;
let blobStore: LocalBlobStore | null = null;
let closeDatabase: (() => void) | null = null;

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 640,
    show: false,
    backgroundColor: "#0a0b0e",
    title: "Aureel",
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(runtimeDir, "../preload/index.mjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  window.setMenu(null);
  Menu.setApplicationMenu(null);
  window.once("ready-to-show", () => window.show());
  window.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    const current = window.webContents.getURL();
    if (url !== current) event.preventDefault();
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    void window.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    void window.loadFile(join(runtimeDir, "../renderer/index.html"));
  }

  mainWindow = window;
  window.on("closed", () => {
    if (mainWindow === window) mainWindow = null;
  });
  return window;
}

async function bootstrap() {
  const dataRoot = process.env.AUREEL_DATA_DIR || app.getPath("userData");
  mkdirSync(dataRoot, { recursive: true });
  const dbPath = join(dataRoot, "aureel.db");
  const blobRoot = join(dataRoot, "blobs");
  const seedDir = app.isPackaged ? join(process.resourcesPath, "seed") : join(app.getAppPath(), "resources", "seed");
  if (!app.isPackaged && !existsSync(seedDir)) {
    console.warn(`[aureel] seed directory not found: ${seedDir}`);
  }

  const { client, db } = await createDatabase(dbPath, seedDir, blobRoot);
  closeDatabase = () => client.close();

  const blobs = new LocalBlobStore(blobRoot);
  await blobs.init();
  blobStore = blobs;

  const inference = createInference(dataRoot);
  const ctx = {
    db: () => db,
    blobs,
    inference,
    invalidateQueries: () => {
      for (const window of BrowserWindow.getAllWindows()) {
        window.webContents.send("aureel:invalidate");
      }
    },
  };

  protocol.handle("aureel", async (request) => {
    const url = new URL(request.url);
    if (url.hostname !== "blob") {
      return new Response("Not found", { status: 404 });
    }
    try {
      const key = decodeURIComponent(url.pathname.slice(1));
      const blob = await blobs.get(key);
      return new Response(blob.bytes as unknown as BodyInit, {
        headers: {
          "content-type": blob.mime,
          "cache-control": "no-store",
        },
      });
    } catch (error) {
      return new Response(String(error), { status: 404 });
    }
  });

  ipcMain.handle("aureel:invoke", async (_event, actionName: string, args: unknown) => {
    const action = (Actions as Record<string, unknown>)[actionName];
    if (!action) throw new Error(`未知操作：${actionName}`);
    const definition = action as {
      request: { parse(input: unknown): unknown };
      response: { parse(input: unknown): unknown };
      handler: (context: typeof ctx, input: unknown) => unknown | Promise<unknown>;
    };
    const input = definition.request.parse(args ?? {});
    const output = await definition.handler(ctx, input);
    return definition.response.parse(output);
  });

  ipcMain.handle("aureel:appInfo", () => ({
    name: "Aureel",
    version: app.getVersion(),
    platform: process.platform,
    dataRoot,
  }));
  ipcMain.handle("aureel:openDataFolder", () => shell.openPath(dataRoot));

  createWindow();
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(bootstrap).catch((error) => {
    console.error("[aureel] failed to start", error);
    app.quit();
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });

  app.on("before-quit", () => {
    blobStore?.close();
    closeDatabase?.();
  });
}
