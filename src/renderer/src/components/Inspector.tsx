import type { CSSProperties } from "react";
import {
  ASPECT_PRESETS,
  DEFAULT_MODEL,
  TYPE_META,
  type CNode,
  type Graph,
} from "../lib/canvas";
import { FIELDS } from "../lib/fields";
import { Icon, NODE_ICON } from "./Icons";
import { Badge, Button, Field, Spinner, Textarea } from "./ui";

const STATUS: Record<CNode["status"], { label: string; tone: "neutral" | "gold" | "accent" | "teal" | "danger" }> = {
  idle: { label: "未开始", tone: "neutral" },
  queued: { label: "已入队", tone: "gold" },
  running: { label: "生成中", tone: "accent" },
  done: { label: "完成", tone: "teal" },
  error: { label: "失败", tone: "danger" },
};

export function Inspector({
  selected,
  graph,
  aspect,
  globalVideoLabel,
  modelOptions,
  promptPreview,
  width,
  rerunning,
  onResizeStart,
  onResizeReset,
  onClose,
  onUpdateNode,
  onDeleteNode,
  onDeleteEdge,
  onRerun,
  onCopyPrompt,
}: {
  selected: CNode;
  graph: Graph;
  aspect: string;
  globalVideoLabel: string | null;
  modelOptions: string[];
  promptPreview: string;
  width: number;
  rerunning: boolean;
  onResizeStart: (e: React.PointerEvent) => void;
  onResizeReset: () => void;
  onClose: () => void;
  onUpdateNode: (
    id: string,
    patch: Partial<CNode>,
    opts?: { coalesce?: string; silent?: boolean }
  ) => void;
  onDeleteNode: (id: string) => void;
  onDeleteEdge: (id: string) => void;
  onRerun: (node: CNode) => void;
  onCopyPrompt: () => void;
}) {
  const meta = TYPE_META[selected.type];
  const status = STATUS[selected.status];
  const edges = graph.edges.filter((e) => e.from === selected.id || e.to === selected.id);

  return (
    <aside
      aria-label="节点属性"
      className="fixed inset-y-0 right-0 z-[60] flex w-[90vw] max-w-[390px] flex-col border-l border-[var(--line-strong)] bg-[var(--panel)] shadow-[-24px_0_70px_rgba(0,0,0,.5)] sm:static sm:z-auto sm:w-[var(--insp-w)] sm:shrink-0 sm:shadow-none"
      style={{ "--insp-w": `${width}px` } as CSSProperties}
    >
      <div
        role="separator"
        aria-label="拖动调整属性面板宽度"
        aria-orientation="vertical"
        title="拖动调整属性面板宽度 · 双击恢复默认"
        onPointerDown={onResizeStart}
        onDoubleClick={onResizeReset}
        className="absolute inset-y-0 left-0 hidden w-1.5 cursor-ew-resize touch-none bg-transparent transition hover:bg-[var(--accent-soft)] sm:block"
      />

      <div className="flex shrink-0 items-start gap-2.5 border-b border-[var(--line)] px-3 py-3">
        <span
          className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-[10px]"
          style={{ background: `${meta.color}18`, color: meta.color }}
        >
          <Icon name={NODE_ICON[selected.type]} size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em]" style={{ color: meta.color }}>
              {meta.label}
            </span>
            <Badge tone={status.tone}>{status.label}</Badge>
          </div>
          <h2 className="mt-0.5 truncate text-[14px] font-semibold text-[var(--text)]">{selected.title}</h2>
        </div>
        <button
          type="button"
          aria-label="关闭节点属性"
          onClick={onClose}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] text-[var(--text-3)] transition hover:bg-[var(--panel-2)] hover:text-[var(--text)]"
        >
          <Icon name="x" size={15} />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 py-3">
        <section>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-3)]">节点内容</p>
          <Field label="标题">
            <input
              {...FIELDS.completeTaskWithResult.title}
              aria-label="节点标题"
              value={selected.title}
              onChange={(e) =>
                onUpdateNode(selected.id, { title: e.target.value }, { coalesce: `node:${selected.id}:title` })
              }
              className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--panel-2)] px-3 py-2 text-[13px] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
            />
          </Field>
          <Field label="内容 / 提示词" className="mt-2.5">
            <Textarea
              aria-label="节点内容"
              value={selected.content}
              onChange={(e) =>
                onUpdateNode(selected.id, { content: e.target.value }, { coalesce: `node:${selected.id}:content` })
              }
              rows={5}
            />
          </Field>
        </section>

        <section>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-3)]">生成设置</p>
          <Field label="生成模型" hint="可混搭">
            <select
              aria-label="节点生成模型"
              value={selected.model ?? ""}
              onChange={(e) => onUpdateNode(selected.id, { model: e.target.value || undefined })}
              className="w-full cursor-pointer rounded-[10px] border border-[var(--line)] bg-[var(--panel-2)] px-3 py-2 text-[12px] text-[var(--text)] outline-none focus:border-[var(--accent)]"
            >
              <option value="">
                {selected.type === "video" && globalVideoLabel
                  ? `默认 · 全局视频模型（${globalVideoLabel}）`
                  : `默认 · ${DEFAULT_MODEL}`}
              </option>
              {modelOptions.map((model) => (
                <option key={model} value={model}>
                  {model}
                </option>
              ))}
            </select>
          </Field>
          <Field label="节点画幅" hint={`默认跟随项目 ${aspect}`} className="mt-2.5">
            <select
              aria-label="节点画幅"
              value={selected.aspect ?? ""}
              onChange={(e) => onUpdateNode(selected.id, { aspect: e.target.value || undefined })}
              className="w-full cursor-pointer rounded-[10px] border border-[var(--line)] bg-[var(--panel-2)] px-3 py-2 text-[12px] text-[var(--text)] outline-none focus:border-[var(--accent)]"
            >
              <option value="">跟随项目（{aspect}）</option>
              {ASPECT_PRESETS.map((preset) => (
                <option key={preset} value={preset}>
                  {preset}
                </option>
              ))}
              {!ASPECT_PRESETS.includes(aspect) ? <option value={aspect}>{aspect}（项目自定义）</option> : null}
            </select>
          </Field>
          {!selected.model ? (
            <p className="mt-1.5 flex items-start gap-1 text-[9.5px] leading-4 text-[var(--text-3)]">
              <Icon name="info" size={10} className="mt-0.5 shrink-0" />
              默认走草稿/预览通道；成片请挂支持参考图锁定的外部模型。
            </p>
          ) : null}
        </section>

        <section className="rounded-[11px] border border-[var(--line)] bg-[var(--panel-2)] p-2.5">
          <div className="flex items-center gap-1.5 text-[10.5px] text-[var(--text-3)]">
            <Icon name="layers" size={12} />
            <span>
              位置 x {Math.round(selected.x)} · y {Math.round(selected.y)}
            </span>
            <span className="ml-auto">{edges.length} 条连线</span>
          </div>
          <details className="mt-2">
            <summary className="cursor-pointer list-none text-[10.5px] font-semibold text-[var(--text-2)] hover:text-[var(--text)]">
              查看完整提示词包
            </summary>
            <pre className="mt-2 max-h-[180px] overflow-y-auto whitespace-pre-wrap rounded-[8px] bg-[var(--canvas)] p-2 text-[10px] leading-4 text-[var(--text-2)]">
              {promptPreview}
            </pre>
            <Button variant="secondary" size="sm" className="mt-2 w-full" onClick={onCopyPrompt}>
              <Icon name="copy" size={11} />
              复制提示词包
            </Button>
          </details>
        </section>

        {edges.length > 0 ? (
          <section>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-3)]">相关连线</p>
            <div className="space-y-1">
              {edges.map((edge) => {
                const other = graph.nodes.find((n) => n.id === (edge.from === selected.id ? edge.to : edge.from));
                return (
                  <div
                    key={edge.id}
                    className="flex items-center gap-1.5 rounded-[8px] bg-[var(--panel-2)] px-2 py-1.5 text-[11px]"
                  >
                    <Icon name="arrowRight" size={11} className="shrink-0 text-[var(--text-3)]" />
                    <span className="min-w-0 flex-1 truncate text-[var(--text-2)]">
                      {edge.from === selected.id ? "连出 → " : "← 连入 "}
                      {other?.title ?? "?"}
                    </span>
                    <button
                      type="button"
                      aria-label="删除这条连线"
                      onClick={() => onDeleteEdge(edge.id)}
                      className="grid h-5 w-5 shrink-0 place-items-center rounded-[5px] text-[var(--text-3)] hover:bg-[rgba(251,113,133,.1)] hover:text-[#fda4af]"
                    >
                      <Icon name="x" size={10} />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}
      </div>

      <div className="shrink-0 space-y-1.5 border-t border-[var(--line)] bg-[var(--panel)] p-2.5">
        <div className="flex gap-1.5">
          <Button variant="primary" size="sm" className="flex-1" disabled={rerunning} onClick={() => onRerun(selected)}>
            {rerunning ? <Spinner size={12} /> : <Icon name="refresh" size={12} />}
            重跑此节点
          </Button>
          <Button variant="secondary" size="sm" className="flex-1" onClick={onCopyPrompt}>
            <Icon name="copy" size={12} />
            复制提示词
          </Button>
        </div>
        <div className="flex gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            className="flex-1"
            onClick={() =>
              onUpdateNode(selected.id, { status: selected.status === "done" ? "idle" : "done" })
            }
          >
            <Icon name="check" size={12} />
            {selected.status === "done" ? "取消完成" : "标记完成"}
          </Button>
          <Button variant="danger" size="sm" className="flex-1" onClick={() => onDeleteNode(selected.id)}>
            <Icon name="trash" size={12} />
            删除节点
          </Button>
        </div>
      </div>
    </aside>
  );
}
