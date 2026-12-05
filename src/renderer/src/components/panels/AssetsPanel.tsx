import { useState } from "react";
import type { AssetRow } from "../../lib/canvas";
import { FIELDS } from "../../lib/fields";
import { formatDateTime } from "../../lib/format";
import { Icon } from "../Icons";
import { Badge, Button, EmptyState, Field, Segmented, Select, Spinner } from "../ui";

type AssetKind = "image" | "video" | "audio" | "doc";
type Filter = "all" | AssetKind;

function kindFromFile(file: File): AssetKind {
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/")) return "audio";
  if (file.type.startsWith("image/")) return "image";
  return "doc";
}

export function AssetsPanel({
  assets,
  creating,
  onCreate,
  onDelete,
}: {
  assets: AssetRow[];
  creating: boolean;
  onCreate: (input: { kind: AssetKind; title: string; url: string; file: File | null }) => Promise<boolean>;
  onDelete: (id: number) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<AssetKind>("image");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  const counts = {
    all: assets.length,
    image: assets.filter((a) => a.kind === "image").length,
    video: assets.filter((a) => a.kind === "video").length,
    audio: assets.filter((a) => a.kind === "audio").length,
    doc: assets.filter((a) => a.kind === "doc").length,
  };
  const visible = filter === "all" ? assets : assets.filter((a) => a.kind === filter);

  async function submit() {
    if (creating || (!file && !url.trim())) return;
    const ok = await onCreate({
      kind,
      title: title.trim() || file?.name || "未命名资产",
      url: url.trim(),
      file,
    });
    if (!ok) return;
    setTitle("");
    setUrl("");
    setFile(null);
    setAdding(false);
  }

  return (
    <div className="space-y-3">
      {!adding ? (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex w-full items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-[var(--line-strong)] py-2.5 text-[12px] font-semibold text-[var(--text-2)] transition hover:border-[var(--teal)] hover:bg-[var(--teal-soft)] hover:text-[#7cebdd]"
        >
          <Icon name="upload" size={14} />
          上传 / 登记资产
        </button>
      ) : (
        <div className="space-y-2.5 rounded-[13px] border border-[var(--line-strong)] bg-[var(--panel-2)] p-3">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-semibold text-[var(--text)]">添加资产</p>
            <button
              type="button"
              aria-label="取消添加资产"
              onClick={() => setAdding(false)}
              className="grid h-6 w-6 place-items-center rounded-[6px] text-[var(--text-3)] hover:bg-[var(--panel-3)]"
            >
              <Icon name="x" size={12} />
            </button>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[11px] border border-dashed border-[var(--line-strong)] bg-[var(--panel)] px-3 py-4 text-center transition hover:border-[var(--teal)] hover:bg-[var(--teal-soft)]">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--panel-2)] text-[var(--text-2)]">
              <Icon name="upload" size={15} />
            </span>
            <span className="text-[11px] font-semibold text-[var(--text-2)]">
              {file ? file.name : "选择文件（图片 / 视频 / 音频 / 文档）"}
            </span>
            {file ? <span className="text-[9.5px] text-[var(--text-3)]">{(file.size / 1024 / 1024).toFixed(2)} MB</span> : null}
            <input
              aria-label="上传资产文件"
              type="file"
              className="hidden"
              onChange={(e) => {
                const selected = e.target.files?.[0] ?? null;
                setFile(selected);
                if (selected) {
                  setKind(kindFromFile(selected));
                  if (!title) setTitle(selected.name.replace(/\.[^.]+$/, ""));
                }
              }}
            />
          </label>

          <div className="grid grid-cols-[92px_1fr] gap-2">
            <Field label="类型">
              <Select aria-label="资产类型" value={kind} onChange={(e) => setKind(e.target.value as AssetKind)}>
                <option value="image">图片</option>
                <option value="video">视频</option>
                <option value="audio">音频</option>
                <option value="doc">文档</option>
              </Select>
            </Field>
            <Field label="标题">
              <input
                {...FIELDS.createAsset.title}
                aria-label="资产标题"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="资产标题"
                className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[13px] outline-none placeholder:text-[var(--text-3)] focus:border-[var(--accent)]"
              />
            </Field>
          </div>

          <Field label="或登记外部链接">
            <input
              {...FIELDS.createAsset.url}
              aria-label="资产链接"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://…"
              className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-[13px] outline-none placeholder:text-[var(--text-3)] focus:border-[var(--accent)]"
            />
          </Field>

          <div className="flex gap-2">
            <Button variant="ghost" size="sm" className="flex-1" onClick={() => setAdding(false)}>
              取消
            </Button>
            <Button
              variant="teal"
              size="sm"
              className="flex-1"
              disabled={(!file && !url.trim()) || creating}
              onClick={() => void submit()}
            >
              {creating ? <Spinner size={12} /> : <Icon name="plus" size={12} />}
              添加资产
            </Button>
          </div>
        </div>
      )}

      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "全部", count: counts.all },
          { value: "image", label: "图", count: counts.image },
          { value: "video", label: "视", count: counts.video },
          { value: "audio", label: "音", count: counts.audio },
          { value: "doc", label: "文", count: counts.doc },
        ]}
      />

      {visible.length === 0 ? (
        <EmptyState
          icon="images"
          title={assets.length === 0 ? "资产库还是空的" : "这个分类下没有资产"}
          hint="上传生成产出、参考素材或登记外部链接；任务回填也会自动归档到这里。"
        />
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {visible.map((asset) => (
            <article
              key={asset.id}
              className="group overflow-hidden rounded-[11px] border border-[var(--line)] bg-[var(--panel-2)] transition hover:border-[var(--line-strong)]"
            >
              <div className="relative h-[92px] overflow-hidden bg-[var(--panel-3)]">
                {asset.kind === "image" && asset.url ? (
                  <a href={asset.url} target="_blank" rel="noreferrer" title="打开图片">
                    <img src={asset.url} alt={asset.title} className="h-full w-full object-cover transition group-hover:scale-[1.03]" />
                  </a>
                ) : asset.kind === "video" && asset.url ? (
                  <video src={asset.url} controls preload="metadata" className="h-full w-full object-cover" />
                ) : asset.kind === "audio" && asset.url ? (
                  <div className="flex h-full items-center px-2">
                    <audio src={asset.url} controls className="w-full" />
                  </div>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-1 text-[var(--text-3)]">
                    <Icon
                      name={asset.kind === "video" ? "video" : asset.kind === "audio" ? "music" : asset.kind === "doc" ? "fileText" : "image"}
                      size={22}
                    />
                    <span className="text-[9.5px]">{asset.kind === "video" ? "视频" : asset.kind === "audio" ? "音频" : asset.kind === "doc" ? "文档" : "图片"}</span>
                  </div>
                )}
                <span className="absolute left-1.5 top-1.5">
                  <Badge tone={asset.source === "url" ? "neutral" : "teal"}>
                    {asset.source === "generated" ? "AI 生成" : asset.source === "upload" ? "存储" : "链接"}
                  </Badge>
                </span>
              </div>
              <div className="p-2">
                <div className="flex items-start gap-1">
                  <p className="min-w-0 flex-1 truncate text-[11px] font-semibold text-[var(--text)]" title={asset.title}>
                    {asset.title}
                  </p>
                  <button
                    type="button"
                    aria-label={`删除资产 ${asset.title}`}
                    title="删除资产"
                    onClick={() => onDelete(asset.id)}
                    className="grid h-5 w-5 shrink-0 place-items-center rounded-[5px] text-[var(--text-3)] opacity-100 transition hover:bg-[rgba(251,113,133,.1)] hover:text-[#fda4af] sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <Icon name="trash" size={10} />
                  </button>
                </div>
                <p className="mt-0.5 truncate text-[9px] text-[var(--text-3)]">{formatDateTime(asset.created_at)}</p>
                {asset.url ? (
                  <a
                    href={asset.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-0.5 text-[9.5px] font-semibold text-[var(--teal)]"
                  >
                    打开
                    <Icon name="external" size={9} />
                  </a>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
