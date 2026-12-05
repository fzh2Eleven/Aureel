export {};

declare global {
  interface Window {
    aureel?: {
      invoke(action: string, args: unknown): Promise<unknown>;
      appInfo(): Promise<{
        name: string;
        version: string;
        platform: string;
        dataRoot: string;
      }>;
      openDataFolder(): Promise<string>;
      onInvalidate(callback: () => void): () => void;
    };
  }
}
