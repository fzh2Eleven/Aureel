import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { safeStorage } from "electron";

type CompleteOptions = {
  schema?: { parse(input: unknown): unknown };
};

type ChatResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
};

type ImageResponse = {
  data?: Array<{
    b64_json?: string;
    url?: string;
  }>;
};

type StoredAiSettings = {
  baseUrl?: string;
  model?: string;
  encryptedApiKey?: string;
};

export type AiSettingsInput = {
  baseUrl: string;
  model: string;
  apiKey: string;
  clearApiKey: boolean;
};

const DEFAULT_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_MODEL = "gpt-4.1-mini";

function jsonFromText(text: string) {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenced?.[1] ?? trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("AI 没有返回有效 JSON");
  return JSON.parse(candidate.slice(start, end + 1));
}

function encryptKey(apiKey: string) {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error("当前系统无法使用安全密钥存储，API Key 未保存。你仍可使用环境变量 AUREEL_AI_API_KEY。");
  }
  return safeStorage.encryptString(apiKey).toString("base64");
}

function decryptKey(encrypted: string) {
  try {
    return safeStorage.decryptString(Buffer.from(encrypted, "base64"));
  } catch {
    return "";
  }
}

function chatCompletionsUrl(baseUrl: string) {
  const trimmed = baseUrl.replace(/\/$/, "");
  return trimmed.endsWith("/chat/completions") ? trimmed : `${trimmed}/chat/completions`;
}

function imageGenerationsUrl(baseUrl: string) {
  const trimmed = baseUrl.replace(/\/$/, "");
  return trimmed.endsWith("/images/generations") ? trimmed : `${trimmed}/images/generations`;
}

export function createInference(dataRoot: string) {
  const configPath = join(dataRoot, "ai-settings.json");

  function readStored(): StoredAiSettings {
    if (!existsSync(configPath)) return {};
    try {
      return JSON.parse(readFileSync(configPath, "utf8")) as StoredAiSettings;
    } catch {
      return {};
    }
  }

  function resolve() {
    const stored = readStored();
    const storedKey = stored.encryptedApiKey ? decryptKey(stored.encryptedApiKey) : "";
    const environmentKey = process.env.AUREEL_AI_API_KEY || process.env.OPENAI_API_KEY || "";
    const apiKey = storedKey || environmentKey;
    return {
      apiKey,
      baseUrl: stored.baseUrl || process.env.AUREEL_AI_BASE_URL || process.env.OPENAI_BASE_URL || DEFAULT_BASE_URL,
      model: stored.model || process.env.AUREEL_AI_MODEL || process.env.OPENAI_MODEL || DEFAULT_MODEL,
      keySource: storedKey ? ("stored" as const) : environmentKey ? ("environment" as const) : ("none" as const),
    };
  }

  function getSettings() {
    const current = resolve();
    return {
      baseUrl: current.baseUrl,
      model: current.model,
      hasApiKey: Boolean(current.apiKey),
      keySource: current.keySource,
      encryptionAvailable: safeStorage.isEncryptionAvailable(),
      configPath,
    };
  }

  function saveSettings(input: AiSettingsInput) {
    const stored = readStored();
    const next: StoredAiSettings = {
      baseUrl: input.baseUrl.trim() || DEFAULT_BASE_URL,
      model: input.model.trim() || DEFAULT_MODEL,
      ...(stored.encryptedApiKey ? { encryptedApiKey: stored.encryptedApiKey } : {}),
    };
    if (input.clearApiKey) {
      delete next.encryptedApiKey;
    } else if (input.apiKey.trim()) {
      next.encryptedApiKey = encryptKey(input.apiKey.trim());
    }
    writeFileSync(configPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
    return getSettings();
  }

  return {
    getSettings,
    saveSettings,
    isEncryptionAvailable: () => safeStorage.isEncryptionAvailable(),
    encryptSecret: encryptKey,
    decryptSecret: decryptKey,
    async complete(prompt: string, options: CompleteOptions = {}) {
      const { apiKey, baseUrl, model } = resolve();
      if (!apiKey) {
        throw new Error(
          "尚未配置 AI 接口。打开左侧「设置」，填写 API Base URL、模型 ID 和 API Key；也可使用 AUREEL_AI_API_KEY 环境变量。"
        );
      }
      const response = await fetch(chatCompletionsUrl(baseUrl), {
        method: "POST",
        headers: {
          authorization: `Bearer ${apiKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model,
          temperature: 0.7,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: "你是视频创作工作流助手。只返回符合要求的 JSON，不要返回 Markdown 或解释。",
            },
            { role: "user", content: prompt },
          ],
        }),
      });
      if (!response.ok) {
        const body = await response.text().catch(() => "");
        throw new Error(`AI 接口请求失败：HTTP ${response.status}${body ? ` · ${body.slice(0, 300)}` : ""}`);
      }
      const payload = (await response.json()) as ChatResponse;
      const content = payload.choices?.[0]?.message?.content;
      if (!content) throw new Error("AI 接口没有返回内容");
      const parsed = jsonFromText(content);
      return options.schema ? options.schema.parse(parsed) : parsed;
    },
    async generateImage(input: {
      prompt: string;
      baseUrl: string;
      model: string;
      apiKey: string;
      size?: string;
    }): Promise<{ bytes: Uint8Array; mime: string }> {
      const response = await fetch(imageGenerationsUrl(input.baseUrl), {
        method: "POST",
        headers: {
          authorization: `Bearer ${input.apiKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: input.model,
          prompt: input.prompt,
          n: 1,
          size: input.size || "1024x1024",
          response_format: "b64_json",
        }),
      });
      if (!response.ok) {
        const body = await response.text().catch(() => "");
        throw new Error(`图像接口请求失败：HTTP ${response.status}${body ? ` · ${body.slice(0, 400)}` : ""}`);
      }
      const payload = (await response.json()) as ImageResponse;
      const first = payload.data?.[0];
      if (!first) throw new Error("图像接口没有返回图片");
      if (first.b64_json) {
        const bytes = new Uint8Array(Buffer.from(first.b64_json, "base64"));
        if (bytes.byteLength === 0) throw new Error("图像接口返回了空图片");
        return { bytes, mime: "image/png" };
      }
      if (first.url) {
        const imageResponse = await fetch(first.url);
        if (!imageResponse.ok) throw new Error(`下载生成图失败：HTTP ${imageResponse.status}`);
        const mime = (imageResponse.headers.get("content-type") || "image/png").split(";")[0]!.trim().toLowerCase();
        if (!mime.startsWith("image/")) throw new Error(`生成结果不是图片：${mime}`);
        const bytes = new Uint8Array(await imageResponse.arrayBuffer());
        if (bytes.byteLength === 0) throw new Error("生成图内容为空");
        return { bytes, mime };
      }
      throw new Error("图像接口返回格式不受支持（需要 b64_json 或 url）");
    },
  };
}
