import { useEffect, useState } from "react";
import { Badge, Button, Field, Input, Spinner } from "../ui";
import { Icon } from "../Icons";

export type AiSettings = {
  baseUrl: string;
  model: string;
  hasApiKey: boolean;
  keySource: "stored" | "environment" | "none";
  encryptionAvailable: boolean;
  configPath: string;
};

export type AppInfo = {
  name: string;
  version: string;
  platform: string;
  dataRoot: string;
};

export type AiSettingsSaveInput = {
  baseUrl: string;
  model: string;
  apiKey: string;
  clearApiKey: boolean;
};

const KEY_SOURCE_LABEL: Record<AiSettings["keySource"], string> = {
  stored: "系统安全存储",
  environment: "环境变量",
  none: "未配置",
};

export function SettingsPanel({
  settings,
  appInfo,
  saving,
  onSave,
  onOpenDataFolder,
}: {
  settings: AiSettings | null;
  appInfo: AppInfo | null;
  saving: boolean;
  onSave: (input: AiSettingsSaveInput) => Promise<boolean>;
  onOpenDataFolder: () => void;
}) {
  const [baseUrl, setBaseUrl] = useState("");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [clearApiKey, setClearApiKey] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setBaseUrl(settings.baseUrl);
    setModel(settings.model);
    setApiKey("");
    setClearApiKey(false);
  }, [settings]);

  async function submit() {
    if (saving) return;
    const ok = await onSave({
      baseUrl: baseUrl.trim(),
      model: model.trim(),
      apiKey: apiKey.trim(),
      clearApiKey,
    });
    if (ok) setApiKey("");
  }

  const configured = Boolean(settings?.hasApiKey);

  return (
    <div className="space-y-3">
      <div
        className={`rounded-[13px] border p-3 ${
          configured
            ? "border-[rgba(45,212,191,.3)] bg-[var(--teal-soft)]"
            : "border-[rgba(245,197,66,.24)] bg-[rgba(245,197,66,.06)]"
        }`}
      >
        <div className="flex items-start gap-2">
          <span
            className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-[8px] ${
              configured ? "bg-[rgba(45,212,191,.16)] text-[var(--teal)]" : "bg-[rgba(245,197,66,.12)] text-[var(--gold)]"
            }`}
          >
            <Icon name={configured ? "check" : "alert"} size={14} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="text-[12px] font-semibold text-[var(--text)]">
                {configured ? "AI 接口已就绪" : "AI 接口待配置"}
              </p>
              <Badge tone={configured ? "teal" : "gold"}>{KEY_SOURCE_LABEL[settings?.keySource ?? "none"]}</Badge>
            </div>
            <p className="mt-1 text-[10.5px] leading-4 text-[var(--text-3)]">
              「AI 分镜」会调用 OpenAI-compatible 的 <code>/chat/completions</code>，并把返回的 JSON 回填到画布。
            </p>
          </div>
        </div>
      </div>

      {settings && !settings.encryptionAvailable ? (
        <div className="rounded-[10px] border border-[rgba(251,113,133,.28)] bg-[rgba(251,113,133,.08)] px-3 py-2 text-[10.5px] leading-4 text-[#fda4af]">
          当前系统安全存储不可用，无法在应用内保存 API Key。可改用环境变量 `AUREEL_AI_API_KEY`。
        </div>
      ) : null}

      <div className="space-y-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--panel-2)] p-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-3)]">接口配置</p>

        <Field label="API Base URL" hint="OpenAI-compatible">
          <Input
            aria-label="AI 接口地址"
            value={baseUrl}
            onChange={(event) => setBaseUrl(event.target.value)}
            placeholder="https://api.openai.com/v1"
            spellCheck={false}
          />
        </Field>

        <Field label="模型 ID" hint="文本规划">
          <Input
            aria-label="AI 模型 ID"
            value={model}
            onChange={(event) => setModel(event.target.value)}
            placeholder="gpt-4.1-mini"
            spellCheck={false}
          />
        </Field>

        <Field
          label="API Key"
          hint={settings?.keySource === "stored" ? "已保存，留空保持不变" : "仅保存在本机"}
        >
          <Input
            aria-label="AI API Key"
            type="password"
            autoComplete="off"
            value={apiKey}
            onChange={(event) => {
              setApiKey(event.target.value);
              if (event.target.value) setClearApiKey(false);
            }}
            placeholder={settings?.hasApiKey ? "••••••••（已配置）" : "sk-..."}
            spellCheck={false}
          />
        </Field>

        <label className="flex items-start gap-2 rounded-[9px] border border-[var(--line)] bg-[var(--panel)] px-2.5 py-2 text-[10.5px] leading-4 text-[var(--text-3)]">
          <input
            type="checkbox"
            className="mt-0.5 accent-[var(--accent)]"
            checked={clearApiKey}
            onChange={(event) => {
              setClearApiKey(event.target.checked);
              if (event.target.checked) setApiKey("");
            }}
          />
          <span>清除系统安全存储中已保存的 API Key（环境变量不受影响）</span>
        </label>

        <div className="flex items-center gap-2 pt-0.5">
          <Button variant="primary" onClick={() => void submit()} disabled={saving} className="flex-1">
            {saving ? <Spinner size={13} /> : <Icon name="save" size={13} />}
            保存 AI 配置
          </Button>
        </div>

        <div className="flex items-start gap-1.5 text-[10px] leading-4 text-[var(--text-3)]">
          <Icon name="lock" size={12} className="mt-0.5 shrink-0" />
          <span>
            API Key 通过 Electron <code>safeStorage</code> 调用 Windows 凭据保护后写入本机配置文件，不进入 SQLite、页面状态或日志。
          </span>
        </div>
      </div>

      <div className="rounded-[12px] border border-[var(--line)] bg-[var(--panel-2)] p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-3)]">本地数据</p>
            <p className="mt-1 text-[11.5px] font-semibold text-[var(--text)]">
              {appInfo ? `${appInfo.name} ${appInfo.version}` : "Aureel"}
            </p>
          </div>
          <Button size="sm" variant="secondary" onClick={onOpenDataFolder}>
            <Icon name="folder" size={13} />
            打开目录
          </Button>
        </div>
        <p className="mt-2 break-all rounded-[8px] border border-[var(--line)] bg-[var(--panel)] px-2 py-1.5 font-mono text-[10px] leading-4 text-[var(--text-3)]">
          {appInfo?.dataRoot ?? "读取中…"}
        </p>
        <p className="mt-2 text-[10.5px] leading-4 text-[var(--text-3)]">
          项目、资产、特征与版本保存在本地 SQLite；参考图和上传文件保存在同目录的 Blob 仓库。
        </p>
      </div>
    </div>
  );
}
