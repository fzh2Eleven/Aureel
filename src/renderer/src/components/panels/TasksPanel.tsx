import { useState } from "react";
import type { FeatureRow, TaskRow } from "../../lib/canvas";
import { FIELDS } from "../../lib/fields";
import { formatDateTime } from "../../lib/format";
import { Icon } from "../Icons";
import { Badge, Button, EmptyState, Segmented, Spinner } from "../ui";

type Filter = "all" | "pending" | "done" | "failed";

function statusMeta(status: string) {
  if (status === "done") return { label: "已完成", tone: "teal" as const, dot: "var(--teal)" };
  if (status === "failed") return { label: "失败", tone: "danger" as const, dot: "var(--danger)" };
  if (status === "running") return { label: "执行中", tone: "accent" as const, dot: "var(--accent)" };
  return { label: "待执行", tone: "gold" as const, dot: "var(--gold)" };
}

export function TasksPanel({
  tasks,
  features,
  activeId,
  expandedTask,
  completingTaskId,
  onExpand,
  onCopy,
  onStatus,
  onDelete,
  onComplete,
}: {
  tasks: TaskRow[];
  features: FeatureRow[];
  activeId: number | null;
  expandedTask: number | null;
  completingTaskId: number | null;
  onExpand: (id: number | null) => void;
  onCopy: (text: string, message: string) => void;
  onStatus: (id: number, status: "pending" | "done" | "failed") => void;
  onDelete: (id: number) => void;
  onComplete: (input: { taskId: number; file?: File | null; url?: string | null }) => Promise<boolean>;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [files, setFiles] = useState<Record<number, File | null>>({});
  const [urls, setUrls] = useState<Record<number, string>>({});

  const counts = {
    all: tasks.length,
    pending: tasks.filter((t) => t.status === "pending").length,
    done: tasks.filter((t) => t.status === "done").length,
    failed: tasks.filter((t) => t.status === "failed").length,
  };
  const visible = filter === "all" ? tasks : tasks.filter((t) => t.status === filter);

  function featureName(id: number | null) {
    if (id === null) return null;
    return features.find((feature) => feature.id === id)?.name ?? `#${id}`;
  }

  async function submitFile(taskId: number) {
    const file = files[taskId];
    if (!file) return;
    const ok = await onComplete({ taskId, file });
    if (ok) setFiles((cur) => ({ ...cur, [taskId]: null }));
  }

  async function submitUrl(taskId: number) {
    const url = (urls[taskId] ?? "").trim();
    if (!url) return;
    const ok = await onComplete({ taskId, url });
    if (ok) setUrls((cur) => ({ ...cur, [taskId]: "" }));
  }

  if (activeId === null) {
    return (
      <EmptyState
        icon="listChecks"
        title="先创建项目"
        hint="任务需要归属到项目；创建后，节点重跑与特征出图都会进入这个队列。"
      />
    );
  }

  return (
    <div className="space-y-3">
      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "全部", count: counts.all },
          { value: "pending", label: "待执行", count: counts.pending },
          { value: "done", label: "已完成", count: counts.done },
          { value: "failed", label: "失败", count: counts.failed },
        ]}
      />

      <div className="flex items-start gap-1.5 rounded-[9px] bg-[var(--panel-2)] px-2.5 py-2 text-[10px] leading-4 text-[var(--text-3)]">
        <Icon name="info" size={12} className="mt-0.5 shrink-0 text-[var(--text-3)]" />
        任务只负责组装提示词包与回填；执行发生在外部模型 API，不把待执行写成已出片。
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon="listChecks"
          title={tasks.length === 0 ? "暂无任务" : "这个筛选下没有任务"}
          hint="在节点属性面板点「重跑此节点」，或在特征卡上创建特征出图任务。"
        />
      ) : (
        <div className="space-y-2">
          {visible.map((task) => {
            const status = statusMeta(task.status);
            const open = expandedTask === task.id;
            const feature = featureName(task.targetFeatureId);
            const busy = completingTaskId === task.id;
            return (
              <article
                key={task.id}
                className={`overflow-hidden rounded-[12px] border bg-[var(--panel-2)] transition ${
                  open ? "border-[var(--line-strong)]" : "border-[var(--line)] hover:border-[var(--line-strong)]"
                }`}
              >
                <div className="p-2.5">
                  <div className="flex items-start gap-2">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: status.dot }} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-[12px] font-semibold text-[var(--text)]">{task.nodeTitle}</span>
                        <Badge tone={status.tone}>{status.label}</Badge>
                        {feature ? <Badge tone="purple">特征 · {feature}</Badge> : null}
                      </div>
                      <p className="mt-0.5 truncate text-[10px] text-[var(--text-3)]">
                        {task.modelLabel} · {task.aspect} · {formatDateTime(task.created_at)}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`删除任务 ${task.id}`}
                      title="删除任务"
                      onClick={() => onDelete(task.id)}
                      className="grid h-6 w-6 shrink-0 place-items-center rounded-[6px] text-[var(--text-3)] hover:bg-[rgba(251,113,133,.1)] hover:text-[#fda4af]"
                    >
                      <Icon name="trash" size={12} />
                    </button>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onCopy(task.promptPackage, "提示词包已复制，去外部模型执行")}
                    >
                      <Icon name="copy" size={11} />
                      复制提示词包
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => onExpand(open ? null : task.id)}>
                      <Icon name={open ? "chevronUp" : "chevronDown"} size={11} />
                      {open ? "收起" : "详情"}
                    </Button>
                    {task.status !== "done" && task.targetFeatureId === null ? (
                      <Button
                        variant="teal"
                        size="sm"
                        onClick={() => onStatus(task.id, "done")}
                        className="ml-auto"
                      >
                        <Icon name="check" size={11} />
                        标记完成
                      </Button>
                    ) : null}
                  </div>
                </div>

                {open ? (
                  <div className="border-t border-[var(--line)] bg-[rgba(0,0,0,.12)] p-2.5">
                    <pre className="max-h-[220px] overflow-y-auto whitespace-pre-wrap rounded-[9px] bg-[var(--canvas)] p-2.5 text-[10.5px] leading-[17px] text-[var(--text-2)]">
                      {task.promptPackage}
                    </pre>

                    {task.targetFeatureId !== null ? (
                      <div className="mt-2 space-y-1.5">
                        <label className="flex cursor-pointer items-center gap-2 rounded-[9px] border border-dashed border-[var(--line-strong)] px-2.5 py-2 text-[10.5px] text-[var(--text-3)] hover:border-[var(--teal)] hover:text-[var(--text-2)]">
                          <Icon name="upload" size={13} className="shrink-0" />
                          <span className="min-w-0 flex-1 truncate">
                            {files[task.id]?.name ?? "选择产出图（自动挂参考图 + 资产库）"}
                          </span>
                          <input
                            aria-label={`任务 ${task.id} 产出图片文件`}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              setFiles((cur) => ({ ...cur, [task.id]: e.target.files?.[0] ?? null }))
                            }
                          />
                        </label>
                        <Button
                          variant="teal"
                          size="sm"
                          className="w-full"
                          disabled={!files[task.id] || busy}
                          onClick={() => void submitFile(task.id)}
                        >
                          {busy ? <Spinner size={12} /> : <Icon name="check" size={12} />}
                          上传图片并回填
                        </Button>
                        <p className="text-[9.5px] leading-4 text-[var(--text-3)]">
                          回填成功后，自动登记资产库，并把这图设为「{feature ?? "该特征"}」的参考图。
                        </p>
                      </div>
                    ) : null}

                    <div className="mt-2 flex gap-1.5">
                      <input
                        {...FIELDS.createAsset.url}
                        aria-label={`任务 ${task.id} 产出链接`}
                        value={urls[task.id] ?? ""}
                        onChange={(e) => setUrls((cur) => ({ ...cur, [task.id]: e.target.value }))}
                        placeholder={
                          task.targetFeatureId !== null
                            ? "或填写公网可访问的图片链接"
                            : "粘贴产出链接，回填资产库"
                        }
                        className="h-8 min-w-0 flex-1 rounded-[8px] border border-[var(--line)] bg-[var(--panel)] px-2 text-[10.5px] outline-none placeholder:text-[var(--text-3)] focus:border-[var(--accent)]"
                      />
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={!(urls[task.id] ?? "").trim() || busy}
                        onClick={() => void submitUrl(task.id)}
                      >
                        {busy ? <Spinner size={11} /> : <Icon name="link" size={11} />}
                        回填
                      </Button>
                    </div>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
