import { useState } from "react";
import {
  FEATURE_META,
  type FeatureKind,
  type FeatureRow,
} from "../../lib/canvas";
import { FIELDS } from "../../lib/fields";
import { FEATURE_ICON, Icon } from "../Icons";
import { Badge, Button, EmptyState, Field, Select, Spinner, Switch, Textarea } from "../ui";

export type FeatureCreateInput = {
  kind: FeatureKind;
  name: string;
  description: string;
  promptText: string;
  file: File | null;
};

export function FeaturesPanel({
  features,
  activeId,
  styleLock,
  modelOptions,
  featureModel,
  creating,
  updatingImage,
  creatingTask,
  onStyleLockChange,
  onFeatureModelChange,
  onCreate,
  onCreateTask,
  onUpdateImage,
  onDelete,
}: {
  features: FeatureRow[];
  activeId: number | null;
  styleLock: boolean;
  modelOptions: string[];
  featureModel: string;
  creating: boolean;
  updatingImage: boolean;
  creatingTask: boolean;
  onStyleLockChange: (next: boolean) => void;
  onFeatureModelChange: (next: string) => void;
  onCreate: (input: FeatureCreateInput) => Promise<boolean>;
  onCreateTask: (feature: FeatureRow, modelLabel: string) => void;
  onUpdateImage: (id: number, file: File) => Promise<void>;
  onDelete: (id: number) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<FeatureKind>("character");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [promptText, setPromptText] = useState("");
  const [file, setFile] = useState<File | null>(null);

  async function submit() {
    if (!name.trim() || creating) return;
    const ok = await onCreate({ kind, name: name.trim(), description, promptText, file });
    if (!ok) return;
    setName("");
    setDescription("");
    setPromptText("");
    setFile(null);
    setAdding(false);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--panel-2)] p-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-[var(--teal-soft)] text-[var(--teal)]">
          <Icon name={styleLock ? "lock" : "unlock"} size={15} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold text-[var(--text)]">全局风格锁定</p>
          <p className="mt-0.5 text-[10.5px] leading-4 text-[var(--text-3)]">
            {styleLock ? "所有节点的提示词包自动注入特征锁定项。" : "已关闭：任务只带节点内容，不带特征锁定。"}
          </p>
        </div>
        <Switch checked={styleLock} onChange={onStyleLockChange} label="全局风格锁定" />
      </div>

      <Field label="特征出图模型" hint="只创建任务">
        <Select
          aria-label="特征出图模型"
          value={featureModel}
          onChange={(e) => onFeatureModelChange(e.target.value)}
        >
          {modelOptions.map((model) => (
            <option key={model} value={model}>
              {model}
            </option>
          ))}
        </Select>
      </Field>
      <p className="-mt-1 text-[10.5px] leading-4 text-[var(--text-3)]">
        卡片上的「一键生成任务并回填」只把任务加入队列，不站内直出；执行后上传产出图即自动挂为参考图。
      </p>

      {!adding ? (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex w-full items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-[var(--line-strong)] py-2.5 text-[12px] font-semibold text-[var(--text-2)] transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[#ff9b6d]"
        >
          <Icon name="plus" size={14} />
          新增特征
        </button>
      ) : (
        <div className="space-y-2.5 rounded-[13px] border border-[var(--line-strong)] bg-[var(--panel-2)] p-3">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-semibold text-[var(--text)]">注册新特征</p>
            <button
              type="button"
              aria-label="取消新增特征"
              onClick={() => setAdding(false)}
              className="grid h-6 w-6 place-items-center rounded-[6px] text-[var(--text-3)] hover:bg-[var(--panel-3)]"
            >
              <Icon name="x" size={12} />
            </button>
          </div>
          <div className="grid grid-cols-[92px_1fr] gap-2">
            <Field label="类型">
              <Select
                aria-label="特征类型"
                value={kind}
                onChange={(e) => setKind(e.target.value as FeatureKind)}
              >
                {(Object.keys(FEATURE_META) as FeatureKind[]).map((key) => (
                  <option key={key} value={key}>
                    {FEATURE_META[key].label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="名称">
              <input
                {...FIELDS.createFeature.name}
                aria-label="特征名称"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="如：主角-小陆"
                className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[13px] outline-none placeholder:text-[var(--text-3)] focus:border-[var(--accent)]"
              />
            </Field>
          </div>
          <Field label="描述">
            <input
              {...FIELDS.createFeature.description}
              aria-label="特征描述"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="外貌 / 场景构成 / 产品外观要点"
              className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[13px] outline-none placeholder:text-[var(--text-3)] focus:border-[var(--accent)]"
            />
          </Field>
          <Field label="锁定描述" hint="每次生成原样遵守">
            <Textarea
              {...FIELDS.createFeature.promptText}
              aria-label="锁定描述"
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              rows={3}
              placeholder="如：青绿金边高冠 + 青绿内袍白金纹外袍 + 白羽扇"
              style={{ background: "var(--panel)" }}
            />
          </Field>
          <label className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-dashed border-[var(--line)] px-3 py-2 text-[11.5px] text-[var(--text-3)] hover:border-[var(--line-strong)] hover:text-[var(--text-2)]">
            <Icon name="upload" size={14} />
            <span className="min-w-0 flex-1 truncate">{file ? file.name : "上传参考图（三视图 / 定妆图）"}</span>
            <input
              aria-label="特征参考图"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" className="flex-1" onClick={() => setAdding(false)}>
              取消
            </Button>
            <Button
              variant="teal"
              size="sm"
              className="flex-1"
              disabled={!name.trim() || creating}
              onClick={() => void submit()}
            >
              {creating ? <Spinner size={12} /> : <Icon name="plus" size={12} />}
              注册特征
            </Button>
          </div>
        </div>
      )}

      {features.length === 0 ? (
        <EmptyState
          icon="sparkles"
          title="特征池还是空的"
          hint="先注册主角、主场景或产品，风格锁定才有东西可锁。"
        />
      ) : (
        <div className="space-y-2">
          {features.map((feature) => {
            const kind = feature.kind as FeatureKind;
            const meta = FEATURE_META[kind] ?? { label: feature.kind, color: "#8A8F9C" };
            const featureIcon = FEATURE_ICON[kind] ?? "sparkles";
            return (
              <article
                key={feature.id}
                className="group overflow-hidden rounded-[13px] border border-[var(--line)] bg-[var(--panel-2)] transition hover:border-[var(--line-strong)]"
              >
                <div className="flex gap-2.5 p-2.5">
                  <div
                    className="relative h-[74px] w-[74px] shrink-0 overflow-hidden rounded-[10px] border border-[var(--line)]"
                    style={{ background: `${meta.color}12` }}
                  >
                    {feature.imageUrl ? (
                      <a href={feature.imageUrl} target="_blank" rel="noreferrer" title="打开参考图">
                        <img
                          src={feature.imageUrl}
                          alt={`${feature.name} 参考图`}
                          className="h-full w-full object-cover transition group-hover:scale-[1.03]"
                        />
                      </a>
                    ) : (
                      <span
                        className="flex h-full w-full flex-col items-center justify-center gap-1 text-[9px]"
                        style={{ color: meta.color }}
                      >
                        <Icon name={featureIcon} size={20} />
                        无参考图
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <Badge tone="neutral">
                        <span style={{ color: meta.color }}>{meta.label}</span>
                      </Badge>
                      <h3 className="truncate text-[12.5px] font-semibold text-[var(--text)]">{feature.name}</h3>
                      <button
                        type="button"
                        aria-label={`删除特征 ${feature.name}`}
                        title="删除特征"
                        onClick={() => onDelete(feature.id)}
                        className="ml-auto grid h-6 w-6 shrink-0 place-items-center rounded-[6px] text-[var(--text-3)] opacity-100 transition hover:bg-[rgba(251,113,133,.1)] hover:text-[#fda4af] sm:opacity-0 sm:group-hover:opacity-100"
                      >
                        <Icon name="trash" size={12} />
                      </button>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[10.5px] leading-4 text-[var(--text-3)]">
                      {feature.description || "未填写描述"}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[10.5px] leading-4 text-[#7cebdd]">
                      {feature.promptText ? `锁：${feature.promptText}` : "仅文字锁定：尚未填写锁定描述"}
                    </p>
                    <p className="mt-1 text-[9.5px] text-[var(--text-3)]">
                      {feature.projectId === null ? "全局特征 · 所有项目" : "本项目特征"}
                    </p>
                  </div>
                </div>

                <div className="flex gap-1.5 border-t border-[var(--line)] px-2.5 py-2">
                  <label
                    className={`flex h-8 flex-1 cursor-pointer items-center justify-center gap-1 rounded-[8px] border border-[var(--line)] text-[10.5px] font-semibold text-[var(--text-2)] transition hover:border-[var(--line-strong)] hover:bg-[var(--panel-3)] ${
                      updatingImage ? "pointer-events-none opacity-40" : ""
                    }`}
                  >
                    {updatingImage ? <Spinner size={11} /> : <Icon name="upload" size={12} />}
                    {feature.imageUrl ? "替换参考图" : "补挂参考图"}
                    <input
                      aria-label={`${feature.imageUrl ? "替换" : "补挂"} ${feature.name} 的参考图`}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={updatingImage}
                      onChange={(e) => {
                        const selected = e.target.files?.[0];
                        const input = e.currentTarget;
                        if (selected) void onUpdateImage(feature.id, selected).finally(() => (input.value = ""));
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    aria-label={`一键生成任务并回填 ${feature.name}`}
                    title={
                      activeId === null
                        ? "先创建/保存项目，任务才会归属到项目"
                        : "只创建任务；执行后上传产出图，会自动设为参考图并登记资产库"
                    }
                    disabled={creatingTask || activeId === null}
                    onClick={() => onCreateTask(feature, featureModel)}
                    className="flex h-8 flex-[1.45] items-center justify-center gap-1 rounded-[8px] bg-[var(--accent)] px-2 text-[10.5px] font-bold text-white transition hover:bg-[#ff7a42] disabled:pointer-events-none disabled:opacity-40"
                  >
                    {creatingTask ? <Spinner size={11} /> : <Icon name="sparkles" size={12} />}
                    一键生成任务并回填
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
