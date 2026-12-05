import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api";
import type { ModelProfileRow } from "../../lib/canvas";
import { Icon } from "../Icons";
import { Badge, Button, EmptyState, Field, Select, Spinner, Textarea } from "../ui";

type GenerationMode = "character" | "scene";

type GeneratedResult = {
  blobKey: string;
  url: string;
  mime: string;
  promptText: string;
};

const COPY: Record<GenerationMode, {
  label: string;
  title: string;
  action: string;
  namePlaceholder: string;
  descriptionPlaceholder: string;
  stylePlaceholder: string;
}> = {
  character: {
    label: "角色三视图",
    title: "角色定妆与防漂移",
    action: "生成三视图",
    namePlaceholder: "如：诸葛亮",
    descriptionPlaceholder: "年龄、脸型、发型、服装、配饰、主色与必须保持不变的特征…",
    stylePlaceholder: "如：三国题材电影感，青绿内袍、白金纹外袍、白羽扇",
  },
  scene: {
    label: "场景图",
    title: "场景定妆与防漂移",
    action: "生成场景图",
    namePlaceholder: "如：夜雨竹林",
    descriptionPlaceholder: "空间结构、时间、天气、主光方向、关键道具与材质…",
    stylePlaceholder: "如：冷青月光、湿润青石板、薄雾、真实电影感",
  },
};

export function GenerationPanel({
  mode,
  projectId,
  profiles,
  onOpenModels,
  onNotice,
}: {
  mode: GenerationMode;
  projectId: number | null;
  profiles: ModelProfileRow[];
  onOpenModels: () => void;
  onNotice: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const copy = COPY[mode];
  const imageModels = useMemo(
    () =>
      profiles.filter(
        (profile) => (profile.capability === "image" || profile.capability === "multimodal") && profile.hasApiKey
      ),
    [profiles]
  );
  const [modelProfileId, setModelProfileId] = useState<number | "">("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [styleNotes, setStyleNotes] = useState("");
  const [size, setSize] = useState("1024x1024");
  const [result, setResult] = useState<GeneratedResult | null>(null);
  const [addToFeature, setAddToFeature] = useState(true);
  const [addToAsset, setAddToAsset] = useState(true);

  useEffect(() => {
    if (imageModels.length === 0) {
      setModelProfileId("");
      return;
    }
    if (modelProfileId === "" || !imageModels.some((profile) => profile.id === modelProfileId)) {
      setModelProfileId(imageModels[0]!.id);
    }
  }, [imageModels, modelProfileId]);

  const generateMut = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error(`请先填写${mode === "character" ? "角色" : "场景"}名称`);
      if (modelProfileId === "") throw new Error("请先选择一个已配置密钥的图像模型");
      return api.generateReferenceImage({
        kind: mode,
        projectId,
        name: name.trim(),
        description: description.trim(),
        styleNotes: styleNotes.trim(),
        modelProfileId,
        size,
      });
    },
    onSuccess: (data) => {
      setResult(data);
      onNotice(`${copy.label}已生成，请确认加入特征池 / 资产库，或废弃。`);
    },
    onError: (error) => onNotice(`生成失败：${error instanceof Error ? error.message : String(error)}`),
  });

  const commitMut = useMutation({
    mutationFn: async () => {
      if (!result) throw new Error("没有可确认的生成结果");
      if (!addToFeature && !addToAsset) throw new Error("至少选择特征池或资产库");
      return api.commitGeneratedImage({
        blobKey: result.blobKey,
        kind: mode,
        projectId,
        name: name.trim(),
        description: description.trim(),
        promptText: result.promptText,
        target: addToFeature && addToAsset ? "both" : addToFeature ? "feature" : "asset",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["features"] });
      queryClient.invalidateQueries({ queryKey: ["assets"] });
      setResult(null);
      onNotice(
        addToFeature && addToAsset
          ? "已加入特征池并存入资产库。"
          : addToFeature
            ? "已加入特征池；后续生成会自动带上这张参考图。"
            : "已存入资产库。"
      );
    },
    onError: (error) => onNotice(`保存失败：${error instanceof Error ? error.message : String(error)}`),
  });

  const discardMut = useMutation({
    mutationFn: async () => {
      if (!result) return;
      await api.discardGeneratedImage({ blobKey: result.blobKey });
    },
    onSuccess: () => {
      setResult(null);
      onNotice("已废弃本次生成图，未写入特征池或资产库。");
    },
    onError: (error) => onNotice(`废弃失败：${error instanceof Error ? error.message : String(error)}`),
  });

  return (
    <div className="space-y-3">
      <div className="rounded-[12px] border border-[rgba(45,212,191,.22)] bg-[var(--teal-soft)] p-3">
        <div className="flex items-start gap-2">
          <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-[8px] bg-[rgba(45,212,191,.16)] text-[var(--teal)]">
            <Icon name={mode === "character" ? "user" : "mountain"} size={14} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-[var(--text)]">{copy.title}</p>
            <p className="mt-1 text-[10.5px] leading-4 text-[var(--text-3)]">
              先出一张统一参考图，再让画布节点复用它。生成结果是临时的，确认前不会进入特征池或资产库。
            </p>
          </div>
        </div>
      </div>

      {imageModels.length === 0 ? (
        <EmptyState
          icon="cpu"
          title="还没有可用的图像模型"
          hint="到「模型」里注册图像或综合模型，填写接口地址、模型 ID 和 API Key。"
          action={
            <Button size="sm" variant="teal" onClick={onOpenModels}>
              <Icon name="settings" size={12} />
              去配置模型
            </Button>
          }
        />
      ) : (
        <>
          <div className="space-y-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--panel-2)] p-3">
            <Field label="图像模型" hint="已配置密钥">
              <Select
                aria-label="图像模型"
                value={modelProfileId}
                onChange={(event) => setModelProfileId(Number(event.target.value))}
              >
                {imageModels.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.name} · {profile.modelName}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label={`${mode === "character" ? "角色" : "场景"}名称`}>
              <input
                aria-label={`${copy.label}名称`}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={copy.namePlaceholder}
                className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[13px] text-[var(--text)] outline-none placeholder:text-[var(--text-3)] focus:border-[var(--accent)]"
              />
            </Field>

            <Field label="锁定描述">
              <Textarea
                aria-label={`${copy.label}锁定描述`}
                rows={4}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder={copy.descriptionPlaceholder}
              />
            </Field>

            <Field label="风格与画面限制" hint="可选">
              <Textarea
                aria-label={`${copy.label}风格限制`}
                rows={3}
                value={styleNotes}
                onChange={(event) => setStyleNotes(event.target.value)}
                placeholder={copy.stylePlaceholder}
              />
            </Field>

            <Field label="输出尺寸">
              <Select aria-label="生成图尺寸" value={size} onChange={(event) => setSize(event.target.value)}>
                <option value="1024x1024">1024 × 1024 · 方图</option>
                <option value="1536x1024">1536 × 1024 · 横图</option>
                <option value="1024x1536">1024 × 1536 · 竖图</option>
              </Select>
            </Field>

            <Button
              variant="primary"
              className="w-full"
              disabled={generateMut.isPending || !name.trim()}
              onClick={() => generateMut.mutate()}
            >
              {generateMut.isPending ? <Spinner size={13} /> : <Icon name="sparkles" size={13} />}
              {generateMut.isPending ? "正在生成…" : copy.action}
            </Button>
            <p className="text-[10px] leading-4 text-[var(--text-3)]">
              调用所选模型的 OpenAI-compatible <code>/images/generations</code>；不同供应商支持的尺寸可能不同。
            </p>
          </div>

          {result ? (
            <div className="space-y-2.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--panel-2)] p-2.5">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <p className="text-[11.5px] font-semibold text-[var(--text)]">生成预览</p>
                <Badge tone="teal">临时结果 / 未入库</Badge>
              </div>
              <div className="overflow-hidden rounded-[9px] border border-[var(--line)] bg-[var(--panel-3)]">
                <img src={result.url} alt={`${copy.label}生成预览`} className="max-h-[360px] w-full object-contain" />
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <label className="flex items-center gap-2 rounded-[8px] border border-[var(--line)] bg-[var(--panel)] px-2.5 py-2 text-[10.5px] text-[var(--text-2)]">
                  <input
                    type="checkbox"
                    className="accent-[var(--accent)]"
                    checked={addToFeature}
                    onChange={(event) => setAddToFeature(event.target.checked)}
                  />
                  加入特征池
                </label>
                <label className="flex items-center gap-2 rounded-[8px] border border-[var(--line)] bg-[var(--panel)] px-2.5 py-2 text-[10.5px] text-[var(--text-2)]">
                  <input
                    type="checkbox"
                    className="accent-[var(--accent)]"
                    checked={addToAsset}
                    onChange={(event) => setAddToAsset(event.target.checked)}
                  />
                  存入资产库
                </label>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  className="flex-1"
                  disabled={discardMut.isPending || commitMut.isPending}
                  onClick={() => discardMut.mutate()}
                >
                  {discardMut.isPending ? <Spinner size={12} /> : <Icon name="trash" size={12} />}
                  废弃
                </Button>
                <Button
                  variant="teal"
                  className="flex-[2]"
                  disabled={commitMut.isPending || (!addToFeature && !addToAsset)}
                  onClick={() => commitMut.mutate()}
                >
                  {commitMut.isPending ? <Spinner size={12} /> : <Icon name="check" size={12} />}
                  确认加入
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
