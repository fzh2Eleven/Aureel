import type { CSSProperties } from "react";
import { NODE_W, TYPE_META, shortModel, type CNode } from "../lib/canvas";
import { Icon, NODE_ICON } from "./Icons";

const STATUS_LABEL: Record<CNode["status"], string> = {
  idle: "",
  queued: "已入队",
  running: "生成中",
  done: "完成",
  error: "失败",
};

export function NodeCard({
  node,
  selected,
  pendingFrom,
  spaceDown,
  modelLabel,
  aspectLabel,
  onPort,
}: {
  node: CNode;
  selected: boolean;
  pendingFrom: boolean;
  spaceDown: boolean;
  modelLabel: string;
  aspectLabel: string;
  onPort: (nodeId: string, side: "in" | "out") => void;
}) {
  const meta = TYPE_META[node.type];
  const statusColor =
    node.status === "done"
      ? "var(--teal)"
      : node.status === "running"
        ? "var(--accent)"
        : node.status === "error"
          ? "var(--danger)"
          : node.status === "queued"
            ? "var(--gold)"
            : "var(--text-3)";

  return (
    <article
      data-node-id={node.id}
      className={`node-card group absolute rounded-[15px] ${selected ? "node-card-selected" : ""}`}
      style={
        {
          left: node.x,
          top: node.y,
          width: NODE_W,
          "--node-color": meta.color,
          cursor: spaceDown ? "grab" : "move",
        } as CSSProperties
      }
      aria-label={`${meta.label}节点：${node.title}`}
    >
      <div className="flex items-start gap-2.5 px-3 pt-3">
        <span
          className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-[10px]"
          style={{ background: `${meta.color}18`, color: meta.color }}
        >
          <Icon name={NODE_ICON[node.type]} size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              className="truncate text-[10px] font-bold uppercase tracking-[0.12em]"
              style={{ color: meta.color }}
            >
              {meta.label}
            </span>
            {node.status !== "idle" ? (
              <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-medium" style={{ color: statusColor }}>
                <span
                  className={`h-1.5 w-1.5 rounded-full ${node.status === "running" ? "animate-pulse" : ""}`}
                  style={{ background: statusColor }}
                />
                {STATUS_LABEL[node.status]}
              </span>
            ) : null}
          </div>
          <h3 className="mt-0.5 truncate text-[14px] font-semibold leading-5 text-[var(--text)]">
            {node.title}
          </h3>
        </div>
      </div>

      <p className="node-card-copy mt-2 px-3 text-[12px] leading-[18px] text-[var(--text-2)]">
        {node.content || "点击右侧属性面板补充内容与提示词。"}
      </p>

      <div className="mx-3 mt-3 flex h-7 items-center gap-1.5 border-t border-[var(--line)] text-[10px] text-[var(--text-3)]">
        <span className="inline-flex items-center gap-1">
          <Icon name="ratio" size={11} />
          {aspectLabel}
        </span>
        <span className="text-[var(--line-strong)]">/</span>
        <span className="truncate">{shortModel(modelLabel)}</span>
        {node.status === "running" ? (
          <span className="ml-auto flex items-center gap-1 text-[var(--accent)]">
            <Icon name="loader" size={11} className="animate-spin" />
            正在组装
          </span>
        ) : null}
      </div>

      {node.status === "queued" || node.status === "running" ? (
        <div className="mx-3 mb-3 h-[3px] overflow-hidden rounded-full bg-[var(--panel-3)]">
          <div
            className={`h-full rounded-full ${node.status === "queued" ? "w-1/3" : "w-2/3 animate-pulse"}`}
            style={{ background: node.status === "queued" ? "var(--gold)" : "var(--accent)" }}
          />
        </div>
      ) : (
        <div className="h-3" />
      )}

      <button
        data-port
        type="button"
        aria-label={`从 ${node.title} 连出`}
        title="从该节点连出"
        onClick={(ev) => {
          ev.stopPropagation();
          onPort(node.id, "out");
        }}
        className={`node-port node-port-out ${pendingFrom ? "node-port-pending" : ""}`}
      >
        <Icon name="plus" size={12} strokeWidth={2.4} />
      </button>
      <button
        data-port
        type="button"
        aria-label={`连入 ${node.title}`}
        title="连入该节点"
        onClick={(ev) => {
          ev.stopPropagation();
          onPort(node.id, "in");
        }}
        className="node-port node-port-in"
      >
        <Icon name="arrowRight" size={11} strokeWidth={2.2} />
      </button>
    </article>
  );
}
