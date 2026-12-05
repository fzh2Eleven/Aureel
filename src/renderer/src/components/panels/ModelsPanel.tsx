import { useState } from "react";
import { DEFAULT_MODEL, type ModelProfileRow } from "../../lib/canvas";
import { FIELDS } from "../../lib/fields";
import { Icon } from "../Icons";
import { Badge, Button, EmptyState, Field, Select, Spinner } from "../ui";

export type ModelCreateInput = {
  name: string;
  provider: string;
  capability: "image" | "video" | "text" | "audio" | "multimodal";
  modelName: string;
  endpoint: string;
  apiKey: string;
  note: string;
};

const CAPABILITY_LABEL: Record<string, string> = {
  image: "图像",
  video: "视频",
  text: "文本",
  audio: "音频",
  multimodal: "综合",
};

export function ModelsPanel({
  profiles,
  globalVideoModelId,
  creating,
  settingKey,
  onSetGlobal,
  onDelete,
  onCreate,
  onSetKey,
}: {
  profiles: ModelProfileRow[];
  globalVideoModelId: number | null;
  creating: boolean;
  settingKey: boolean;
  onSetGlobal: (id: number | null) => void;
  onDelete: (id: number) => void;
  onCreate: (input: ModelCreateInput) => Promise<boolean>;
  onSetKey: (id: number, apiKey: string, clear: boolean) => Promise<boolean>;
}) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [provider, setProvider] = useState("");
  const [capability, setCapability] = useState<ModelCreateInput["capability"]>("image");
  const [modelName, setModelName] = useState("");
  const [endpoint, setEndpoint] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [note, setNote] = useState("");
  const [keyFor, setKeyFor] = useState<number | null>(null);
  const [keyValue, setKeyValue] = useState("");
  const globalProfile = profiles.find((p) => p.id === globalVideoModelId) ?? null;

  async function submit() {
    if (!name.trim() || creating) return;
    const ok = await onCreate({
      name: name.trim(),
      provider: provider.trim(),
      capability,
      modelName: modelName.trim(),
      endpoint: endpoint.trim(),
      apiKey: apiKey.trim(),
      note: note.trim(),
    });
    if (!ok) return;
    setName("");
    setProvider("");
    setCapability("image");
    setModelName("");
    setEndpoint("");
    setApiKey("");
    setNote("");
    setAdding(false);
  }

  return (
    <div className="space-y-3">
      <div
        className={`rounded-[13px] border p-3 ${
          globalProfile
            ? "border-[rgba(45,212,191,.3)] bg-[var(--teal-soft)]"
            : "border-dashed border-[var(--line-strong)] bg-[var(--panel-2)]"
        }`}
      >
        <div className="flex items-start gap-2">
          <span
            className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-[8px] ${
              globalProfile ? "bg-[rgba(45,212,191,.16)] text-[var(--teal)]" : "bg-[var(--panel-3)] text-[var(--text-3)]"
            }`}
          >
            <Icon name="video" size={14} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-3)]">全局视频模型</p>
            <p className="mt-0.5 truncate text-[12.5px] font-semibold text-[var(--text)]">
              {globalProfile ? globalProfile.name : "未设置"}
            </p>
            <p className="mt-0.5 text-[10.5px] leading-4 text-[var(--text-3)]">
              {globalProfile
                ? `${globalProfile.provider} · ${globalProfile.modelName || "外部通道"}`
                : "所有视频节点默认使用 Aureel 外部执行；也可以只接一个全局外部视频模型。"}
            </p>
          </div>
          {globalProfile ? (
            <button
              type="button"
              onClick={() => onSetGlobal(null)}
              className="shrink-0 rounded-[7px] px-2 py-1 text-[10.5px] font-semibold text-[var(--text-3)] hover:bg-[rgba(0,0,0,.15)] hover:text-[var(--text)]"
            >
              取消
            </button>
          ) : null}
        </div>
      </div>

      <div className="rounded-[12px] border border-[var(--line)] bg-[var(--panel-2)] p-2.5">
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] bg-[var(--accent-soft)] text-[#ff9b6d]">
            <Icon name="sparkles" size={14} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-[11.5px] font-semibold text-[var(--text)]">{DEFAULT_MODEL}</p>
              <Badge tone="accent">内置</Badge>
            </div>
            <p className="mt-0.5 text-[10px] leading-4 text-[var(--text-3)]">
              草稿 / 预览通道。靠参考图 + 提示词降漂移，不承诺硬锁定。
            </p>
          </div>
        </div>
      </div>

      {!adding ? (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex w-full items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-[var(--line-strong)] py-2.5 text-[12px] font-semibold text-[var(--text-2)] transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[#ff9b6d]"
        >
          <Icon name="plus" size={14} />
          注册外部模型
        </button>
      ) : (
        <div className="space-y-2.5 rounded-[13px] border border-[var(--line-strong)] bg-[var(--panel-2)] p-3">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-semibold text-[var(--text)]">模型档案</p>
            <button
              type="button"
              aria-label="取消注册模型"
              onClick={() => setAdding(false)}
              className="grid h-6 w-6 place-items-center rounded-[6px] text-[var(--text-3)] hover:bg-[var(--panel-3)]"
            >
              <Icon name="x" size={12} />
            </button>
          </div>
          <Field label="档案名称">
            <input
              {...FIELDS.createModelProfile.name}
              aria-label="模型档案名称"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="如：图像主力"
              className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[13px] outline-none placeholder:text-[var(--text-3)] focus:border-[var(--accent)]"
            />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="能力">
              <Select
                aria-label="模型能力"
                value={capability}
                onChange={(e) => setCapability(e.target.value as ModelCreateInput["capability"])}
              >
                <option value="image">图像生成</option>
                <option value="video">视频生成</option>
                <option value="text">文本规划</option>
                <option value="audio">音频 / 配音</option>
                <option value="multimodal">综合（图像 + 视频 + 文本）</option>
              </Select>
            </Field>
            <Field label="供应商">
              <input
                {...FIELDS.createModelProfile.provider}
                aria-label="模型供应商"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                placeholder="OpenAI / 可灵"
                className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[13px] outline-none placeholder:text-[var(--text-3)] focus:border-[var(--accent)]"
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="模型 ID">
              <input
                {...FIELDS.createModelProfile.modelName}
                aria-label="模型 ID"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                placeholder="gpt-image-1"
                className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[13px] outline-none placeholder:text-[var(--text-3)] focus:border-[var(--accent)]"
              />
            </Field>
            <Field label="API Key" hint="加密保存">
              <input
                type="password"
                autoComplete="off"
                aria-label="模型 API Key"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-…"
                className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[13px] outline-none placeholder:text-[var(--text-3)] focus:border-[var(--accent)]"
              />
            </Field>
          </div>
          <Field label="接口地址" hint="可选">
            <input
              {...FIELDS.createModelProfile.endpoint}
              aria-label="接口地址"
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
              placeholder="https://…"
              className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[13px] outline-none placeholder:text-[var(--text-3)] focus:border-[var(--accent)]"
            />
          </Field>
          <Field label="备注">
            <input
              {...FIELDS.createModelProfile.note}
              aria-label="模型备注"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="适合的镜头类型"
              className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[13px] outline-none placeholder:text-[var(--text-3)] focus:border-[var(--accent)]"
            />
          </Field>
          <div className="flex items-start gap-1.5 rounded-[9px] bg-[rgba(245,197,66,.07)] px-2.5 py-2 text-[10px] leading-4 text-[#f8d878]">
            <Icon name="lock" size={12} className="mt-0.5 shrink-0" />
            API Key 使用系统安全存储加密，不写入明文数据库，也不会回传给页面。未填密钥的档案仍可用于提示词路由。
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" className="flex-1" onClick={() => setAdding(false)}>
              取消
            </Button>
            <Button variant="teal" size="sm" className="flex-1" disabled={!name.trim() || creating} onClick={() => void submit()}>
              {creating ? <Spinner size={12} /> : <Icon name="plus" size={12} />}
              注册模型
            </Button>
          </div>
        </div>
      )}

      {profiles.length === 0 ? (
        <EmptyState
          icon="cpu"
          title="还没有外部模型档案"
          hint="注册图像或综合模型即可在「三视图 / 场景图」中直出参考图；视频或综合模型可设为全局视频路由。"
        />
      ) : (
        <div className="space-y-1.5">
          {profiles.map((profile) => {
            const isGlobal = profile.id === globalVideoModelId;
            return (
              <div
                key={profile.id}
                className={`group rounded-[11px] border p-2.5 transition ${
                  isGlobal
                    ? "border-[rgba(45,212,191,.28)] bg-[var(--teal-soft)]"
                    : "border-[var(--line)] bg-[var(--panel-2)] hover:border-[var(--line-strong)]"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[12px] font-semibold text-[var(--text)]">{profile.name}</span>
                  <Badge tone={profile.capability === "image" || profile.capability === "multimodal" ? "teal" : "neutral"}>
                    {CAPABILITY_LABEL[profile.capability] ?? profile.capability}
                  </Badge>
                  <Badge tone={profile.hasApiKey ? "teal" : "gold"}>
                    {profile.hasApiKey ? "已连接" : "待密钥"}
                  </Badge>
                  {isGlobal ? <Badge tone="teal">全局视频</Badge> : null}
                  <button
                    type="button"
                    aria-label={`删除模型 ${profile.name}`}
                    title="删除模型档案"
                    onClick={() => onDelete(profile.id)}
                    className="ml-auto grid h-6 w-6 shrink-0 place-items-center rounded-[6px] text-[var(--text-3)] opacity-100 transition hover:bg-[rgba(251,113,133,.1)] hover:text-[#fda4af] sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <Icon name="trash" size={12} />
                  </button>
                </div>
                <p className="mt-0.5 text-[10.5px] leading-4 text-[var(--text-3)]">
                  {profile.provider}
                  {profile.modelName ? ` · ${profile.modelName}` : ""}
                  {profile.note ? ` · ${profile.note}` : ""}
                </p>
                {profile.endpoint ? (
                  <p className="mt-0.5 truncate text-[9.5px] text-[var(--text-3)]">{profile.endpoint}</p>
                ) : null}
                <div className="mt-2 flex gap-1.5">
                  {(profile.capability === "video" || profile.capability === "multimodal") && isGlobal ? (
                    <Button variant="ghost" size="sm" className="flex-1" onClick={() => onSetGlobal(null)}>
                      取消全局默认
                    </Button>
                  ) : profile.capability === "video" || profile.capability === "multimodal" ? (
                    <Button variant="secondary" size="sm" className="flex-1" onClick={() => onSetGlobal(profile.id)}>
                      <Icon name="check" size={11} />
                      设为全局视频模型
                    </Button>
                  ) : null}
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      setKeyFor((current) => (current === profile.id ? null : profile.id));
                      setKeyValue("");
                    }}
                  >
                    <Icon name="lock" size={11} />
                    {profile.hasApiKey ? "更换密钥" : "配置密钥"}
                  </Button>
                </div>
                {keyFor === profile.id ? (
                  <div className="mt-2 space-y-1.5 rounded-[9px] border border-[var(--line)] bg-[var(--panel)] p-2">
                    <input
                      type="password"
                      autoComplete="off"
                      aria-label={`${profile.name} API Key`}
                      value={keyValue}
                      onChange={(event) => setKeyValue(event.target.value)}
                      placeholder={profile.hasApiKey ? "输入新密钥；留空则保持不变" : "sk-…"}
                      className="w-full rounded-[8px] border border-[var(--line)] bg-[var(--panel-2)] px-2.5 py-1.5 text-[12px] text-[var(--text)] outline-none placeholder:text-[var(--text-3)] focus:border-[var(--accent)]"
                    />
                    <div className="flex gap-1.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="flex-1"
                        onClick={() => {
                          setKeyFor(null);
                          setKeyValue("");
                        }}
                      >
                        取消
                      </Button>
                      {profile.hasApiKey ? (
                        <Button
                          variant="danger"
                          size="sm"
                          className="flex-1"
                          disabled={settingKey}
                          onClick={async () => {
                            const ok = await onSetKey(profile.id, "", true);
                            if (ok) setKeyFor(null);
                          }}
                        >
                          清除
                        </Button>
                      ) : null}
                      <Button
                        variant="teal"
                        size="sm"
                        className="flex-[2]"
                        disabled={settingKey || !keyValue.trim()}
                        onClick={async () => {
                          const ok = await onSetKey(profile.id, keyValue.trim(), false);
                          if (ok) {
                            setKeyFor(null);
                            setKeyValue("");
                          }
                        }}
                      >
                        {settingKey ? <Spinner size={11} /> : <Icon name="save" size={11} />}
                        保存密钥
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
