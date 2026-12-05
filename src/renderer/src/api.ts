import type { z } from "zod";
import type { Actions } from "../../main/actions";

type ActionMap = typeof Actions;
type Api = {
  [K in keyof ActionMap]: (
    args: z.input<ActionMap[K]["request"]>
  ) => Promise<z.output<ActionMap[K]["response"]>>;
};

function bridge() {
  if (!window.aureel) {
    throw new Error("Aureel 桌面桥接未加载，请通过 Electron 启动应用");
  }
  return window.aureel;
}

export const api = new Proxy(
  {},
  {
    get(_target, property) {
      return (args: unknown) => bridge().invoke(String(property), args);
    },
  }
) as unknown as Api;

export async function fileToBase64(file: File): Promise<{ dataBase64: string; mimeType: string }> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk));
  }
  return {
    dataBase64: btoa(binary),
    mimeType: file.type || "application/octet-stream",
  };
}
