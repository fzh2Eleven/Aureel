import { useEffect, useMemo, useRef, useState } from "react";
import {
  MINIMAP_H,
  MINIMAP_PAD,
  MINIMAP_W,
  NODE_ESTIMATED_H,
  NODE_W,
  TYPE_META,
  edgePath,
  resolveModel,
  uid,
  type CNode,
  type Graph,
  type NodeType,
  type Viewport,
} from "../lib/canvas";
import { clamp } from "../lib/format";
import { Icon, NODE_ICON } from "./Icons";
import { NodeCard } from "./NodeCard";
import { Button, IconButton } from "./ui";

type DragState =
  | { kind: "pan"; startX: number; startY: number; vp: Viewport }
  | { kind: "node"; startX: number; startY: number; origins: { id: string; x: number; y: number }[]; moved?: boolean }
  | { kind: "marquee"; startX: number; startY: number; base: string[] }
  | { kind: "pinch"; dist: number; vp: Viewport; cx: number; cy: number }
  | null;

type Tool = "select" | "hand";

export function CanvasWorkspace({
  graph,
  activeId,
  aspect,
  globalVideoLabel,
  selectedId,
  selectedIds,
  pendingFrom,
  spaceDown,
  focusMode,
  canUndo,
  canRedo,
  onPatchGraph,
  onPushHistory,
  onSelect,
  onSelectionChange,
  onPendingFromChange,
  onInspectChange,
  onDeleteSelected,
  onUndo,
  onRedo,
  onNotice,
  onExitFocus,
}: {
  graph: Graph;
  activeId: number | null;
  aspect: string;
  globalVideoLabel: string | null;
  selectedId: string | null;
  selectedIds: string[];
  pendingFrom: string | null;
  spaceDown: boolean;
  focusMode: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onPatchGraph: (g: Graph, opts?: { silent?: boolean; coalesce?: string; base?: Graph; keepDirty?: boolean }) => void;
  onPushHistory: () => void;
  onSelect: (id: string | null) => void;
  onSelectionChange: (ids: string[]) => void;
  onPendingFromChange: (id: string | null) => void;
  onInspectChange: (open: boolean) => void;
  onDeleteSelected: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onNotice: (message: string) => void;
  onExitFocus: () => void;
}) {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const graphRef = useRef(graph);
  const [canvasSize, setCanvasSize] = useState({ w: 0, h: 0 });
  const [marquee, setMarquee] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [tool, setTool] = useState<Tool>("select");
  const [addMenu, setAddMenu] = useState(false);
  const [minimapOpen, setMinimapOpen] = useState(() => typeof window !== "undefined" && window.innerWidth >= 640);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const dragRef = useRef<DragState>(null);
  const marqueeHitsRef = useRef<string[]>([]);
  const fittedForRef = useRef("__unset__");
  const minimapRef = useRef<SVGSVGElement | null>(null);
  const minimapDragRef = useRef(false);

  const vp = graph.viewport;

  useEffect(() => {
    graphRef.current = graph;
  }, [graph]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setCanvasSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setCanvasSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    /* Fit once per opened project, not on every panel resize: opening the
     * inspector should reveal a smaller canvas without re-framing the board. */
    const key = String(activeId ?? "new");
    if (fittedForRef.current === key) return;
    if (canvasSize.w === 0 || canvasSize.h === 0) return;
    fittedForRef.current = key;
    if (graph.nodes.length === 0) return;
    const minX = Math.min(...graph.nodes.map((n) => n.x));
    const maxX = Math.max(...graph.nodes.map((n) => n.x + NODE_W));
    const minY = Math.min(...graph.nodes.map((n) => n.y));
    const maxY = Math.max(...graph.nodes.map((n) => n.y + NODE_ESTIMATED_H));
    const needK = Math.min(canvasSize.w / (maxX - minX + 100), canvasSize.h / (maxY - minY + 100));
    if (needK < graphRef.current.viewport.k) {
      const k = clamp(needK, 0.15, 1.1);
      onPatchGraph(
        {
          ...graphRef.current,
          viewport: {
            k,
            x: (canvasSize.w - (maxX - minX) * k) / 2 - minX * k,
            y: (canvasSize.h - (maxY - minY) * k) / 2 - minY * k,
          },
        },
        { silent: true, keepDirty: true }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, canvasSize.w, canvasSize.h]);

  useEffect(() => {
    const isInteractive = (target: EventTarget | null) =>
      target instanceof HTMLElement && !!target.closest("input, textarea, select, [contenteditable]");
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAddMenu(false);
        setTool("select");
        return;
      }
      if (isInteractive(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() === "v") setTool("select");
      if (e.key.toLowerCase() === "h") setTool("hand");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function screenToWorld(sx: number, sy: number): { x: number; y: number } {
    const rect = canvasRef.current?.getBoundingClientRect();
    const px = sx - (rect?.left ?? 0);
    const py = sy - (rect?.top ?? 0);
    const current = graphRef.current.viewport;
    return { x: (px - current.x) / current.k, y: (py - current.y) / current.k };
  }

  function zoomAt(clientX: number, clientY: number, factor: number) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const current = graphRef.current.viewport;
    const k = clamp(current.k * factor, 0.15, 2.5);
    const wx = (px - current.x) / current.k;
    const wy = (py - current.y) / current.k;
    onPatchGraph(
      { ...graphRef.current, viewport: { k, x: px - wx * k, y: py - wy * k } },
      { silent: true }
    );
  }

  function fitView() {
    const el = canvasRef.current;
    if (!el || graphRef.current.nodes.length === 0) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    const nodes = graphRef.current.nodes;
    const minX = Math.min(...nodes.map((n) => n.x));
    const maxX = Math.max(...nodes.map((n) => n.x + NODE_W));
    const minY = Math.min(...nodes.map((n) => n.y));
    const maxY = Math.max(...nodes.map((n) => n.y + NODE_ESTIMATED_H));
    const k = clamp(Math.min(w / (maxX - minX + 130), h / (maxY - minY + 130)), 0.15, 1.1);
    onPatchGraph(
      {
        ...graphRef.current,
        viewport: {
          k,
          x: (w - (maxX - minX) * k) / 2 - minX * k,
          y: (h - (maxY - minY) * k) / 2 - minY * k,
        },
      },
      { silent: true }
    );
  }

  function addNode(type: NodeType) {
    const rect = canvasRef.current?.getBoundingClientRect();
    const center = screenToWorld(
      (rect?.left ?? 0) + (canvasRef.current?.clientWidth ?? 700) / 2,
      (rect?.top ?? 0) + (canvasRef.current?.clientHeight ?? 460) / 2
    );
    const node: CNode = {
      id: uid(),
      type,
      x: Math.round(center.x - NODE_W / 2 + (Math.random() * 48 - 24)),
      y: Math.round(center.y - 70 + (Math.random() * 48 - 24)),
      title: TYPE_META[type].label,
      content: TYPE_META[type].hint,
      status: "idle",
    };
    onPatchGraph({ ...graphRef.current, nodes: [...graphRef.current.nodes, node] });
    onSelect(node.id);
    onSelectionChange([node.id]);
    onInspectChange(true);
    setAddMenu(false);
    setTool("select");
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      const [p1, p2] = [...pointersRef.current.values()] as [
        { x: number; y: number },
        { x: number; y: number },
      ];
      dragRef.current = {
        kind: "pinch",
        dist: Math.hypot(p1.x - p2.x, p1.y - p2.y),
        vp: { ...graphRef.current.viewport },
        cx: (p1.x + p2.x) / 2,
        cy: (p1.y + p2.y) / 2,
      };
      setMarquee(null);
      return;
    }

    if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 1) return;
    const target = e.target as HTMLElement;
    if (target.closest("[data-ui]") || target.closest("button, input, select, textarea, a")) return;

    if (spaceDown || tool === "hand" || (e.pointerType === "mouse" && e.button === 1)) {
      e.preventDefault();
      dragRef.current = {
        kind: "pan",
        startX: e.clientX,
        startY: e.clientY,
        vp: { ...graphRef.current.viewport },
      };
      return;
    }

    const nodeEl = target.closest<HTMLElement>("[data-node-id]");
    if (nodeEl && !target.closest("[data-port]")) {
      const id = nodeEl.dataset.nodeId;
      if (!id) return;
      const node = graphRef.current.nodes.find((n) => n.id === id);
      if (!node) return;
      let selection: string[];
      if (e.shiftKey) {
        if (selectedIds.includes(id)) {
          selection = selectedIds.filter((value) => value !== id);
          onSelectionChange(selection);
          if (selectedId === id) onSelect(null);
          return;
        }
        selection = [...selectedIds, id];
        onSelectionChange(selection);
      } else if (selectedIds.includes(id)) {
        selection = selectedIds;
      } else {
        selection = [id];
        onSelectionChange(selection);
      }
      onSelect(id);
      onInspectChange(true);
      dragRef.current = {
        kind: "node",
        startX: e.clientX,
        startY: e.clientY,
        origins: graphRef.current.nodes
          .filter((n) => selection.includes(n.id))
          .map((n) => ({ id: n.id, x: n.x, y: n.y })),
      };
      return;
    }

    const rect = canvasRef.current?.getBoundingClientRect();
    dragRef.current = {
      kind: "marquee",
      startX: e.clientX,
      startY: e.clientY,
      base: e.shiftKey ? [...selectedIds] : [],
    };
    marqueeHitsRef.current = e.shiftKey ? [...selectedIds] : [];
    if (!e.shiftKey) {
      onSelectionChange([]);
      onSelect(null);
      onInspectChange(false);
    }
    if (rect) setMarquee({ left: e.clientX - rect.left, top: e.clientY - rect.top, width: 0, height: 0 });
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const drag = dragRef.current;
    if (!drag) return;

    if (drag.kind === "pinch" && pointersRef.current.size === 2) {
      const [p1, p2] = [...pointersRef.current.values()] as [
        { x: number; y: number },
        { x: number; y: number },
      ];
      const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const cx = (p1.x + p2.x) / 2 - rect.left;
      const cy = (p1.y + p2.y) / 2 - rect.top;
      const k = clamp(drag.vp.k * (dist / Math.max(1, drag.dist)), 0.15, 2.5);
      const wx = (cx - drag.vp.x) / drag.vp.k;
      const wy = (cy - drag.vp.y) / drag.vp.k;
      onPatchGraph(
        { ...graphRef.current, viewport: { k, x: cx - wx * k, y: cy - wy * k } },
        { silent: true }
      );
      return;
    }

    if (drag.kind === "pan") {
      onPatchGraph(
        {
          ...graphRef.current,
          viewport: {
            ...drag.vp,
            x: drag.vp.x + (e.clientX - drag.startX),
            y: drag.vp.y + (e.clientY - drag.startY),
          },
        },
        { silent: true }
      );
      return;
    }

    if (drag.kind === "node") {
      const current = graphRef.current.viewport;
      const dx = (e.clientX - drag.startX) / current.k;
      const dy = (e.clientY - drag.startY) / current.k;
      if (!drag.moved) {
        drag.moved = true;
        onPushHistory();
      }
      const origins = new Map(drag.origins.map((origin) => [origin.id, origin]));
      onPatchGraph(
        {
          ...graphRef.current,
          nodes: graphRef.current.nodes.map((node) => {
            const origin = origins.get(node.id);
            return origin ? { ...node, x: Math.round(origin.x + dx), y: Math.round(origin.y + dy) } : node;
          }),
        },
        { silent: true }
      );
      return;
    }

    if (drag.kind === "marquee") {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const left = Math.min(drag.startX, e.clientX) - rect.left;
      const right = Math.max(drag.startX, e.clientX) - rect.left;
      const top = Math.min(drag.startY, e.clientY) - rect.top;
      const bottom = Math.max(drag.startY, e.clientY) - rect.top;
      setMarquee({ left, top, width: right - left, height: bottom - top });
      const current = graphRef.current.viewport;
      const wx0 = (left - current.x) / current.k;
      const wx1 = (right - current.x) / current.k;
      const wy0 = (top - current.y) / current.k;
      const wy1 = (bottom - current.y) / current.k;
      const hits = graphRef.current.nodes
        .filter((node) => node.x < wx1 && node.x + NODE_W > wx0 && node.y < wy1 && node.y + NODE_ESTIMATED_H > wy0)
        .map((node) => node.id);
      const merged = [...new Set([...drag.base, ...hits])];
      marqueeHitsRef.current = merged;
      onSelectionChange(merged);
    }
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size !== 0) return;
    const drag = dragRef.current;
    if (drag?.kind === "marquee") {
      setMarquee(null);
      const hits = marqueeHitsRef.current;
      if (hits.length === 1) {
        onSelect(hits[0]!);
        onInspectChange(true);
      } else if (hits.length > 1) {
        onSelect(null);
        onNotice(`已框选 ${hits.length} 个节点：拖动任意一个可整组移动，按 Backspace / Delete 批量删除。`);
      }
    }
    dragRef.current = null;
  }

  function onWheel(e: React.WheelEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("[data-ui]")) return;
    e.preventDefault();
    zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.09 : 0.92);
  }

  function handlePort(nodeId: string, side: "in" | "out") {
    if (side === "out") {
      onPendingFromChange(nodeId);
      onNotice("已选中输出端，再点另一个节点左侧的 → 完成连线。");
      return;
    }
    if (pendingFrom && pendingFrom !== nodeId) {
      if (!graphRef.current.edges.some((edge) => edge.from === pendingFrom && edge.to === nodeId)) {
        onPatchGraph({
          ...graphRef.current,
          edges: [...graphRef.current.edges, { id: uid("e"), from: pendingFrom, to: nodeId }],
        });
      }
      onPendingFromChange(null);
      onNotice("连线完成。");
    }
  }

  const minimap = useMemo(() => {
    if (graph.nodes.length === 0) return null;
    const minX = Math.min(...graph.nodes.map((n) => n.x));
    const maxX = Math.max(...graph.nodes.map((n) => n.x + NODE_W));
    const minY = Math.min(...graph.nodes.map((n) => n.y));
    const maxY = Math.max(...graph.nodes.map((n) => n.y + NODE_ESTIMATED_H));
    const s = Math.min(
      (MINIMAP_W - MINIMAP_PAD * 2) / Math.max(1, maxX - minX),
      (MINIMAP_H - MINIMAP_PAD * 2) / Math.max(1, maxY - minY)
    );
    return { minX, minY, maxX, maxY, s, W: MINIMAP_W, H: MINIMAP_H, pad: MINIMAP_PAD };
  }, [graph.nodes]);

  const miniView = useMemo(() => {
    if (!minimap || canvasSize.w === 0 || canvasSize.h === 0) return null;
    const k = vp.k;
    const wx0 = -vp.x / k;
    const wy0 = -vp.y / k;
    const wx1 = (canvasSize.w - vp.x) / k;
    const wy1 = (canvasSize.h - vp.y) / k;
    const x0 = minimap.pad + (wx0 - minimap.minX) * minimap.s;
    const y0 = minimap.pad + (wy0 - minimap.minY) * minimap.s;
    const x1 = minimap.pad + (wx1 - minimap.minX) * minimap.s;
    const y1 = minimap.pad + (wy1 - minimap.minY) * minimap.s;
    const x = clamp(x0, 0, minimap.W);
    const y = clamp(y0, 0, minimap.H);
    return {
      x,
      y,
      width: Math.max(4, clamp(x1, 0, minimap.W) - x),
      height: Math.max(4, clamp(y1, 0, minimap.H) - y),
    };
  }, [minimap, canvasSize, vp]);

  function minimapJump(clientX: number, clientY: number) {
    const svg = minimapRef.current;
    const canvas = canvasRef.current;
    if (!svg || !canvas || !minimap) return;
    const rect = svg.getBoundingClientRect();
    const worldX = minimap.minX + (clientX - rect.left - minimap.pad) / minimap.s;
    const worldY = minimap.minY + (clientY - rect.top - minimap.pad) / minimap.s;
    const k = graphRef.current.viewport.k;
    onPatchGraph(
      {
        ...graphRef.current,
        viewport: {
          k,
          x: canvas.clientWidth / 2 - worldX * k,
          y: canvas.clientHeight / 2 - worldY * k,
        },
      },
      { silent: true }
    );
  }

  const cursor = spaceDown || tool === "hand" ? (dragRef.current?.kind === "pan" ? "grabbing" : "grab") : "crosshair";
  const nodeCount = graph.nodes.length;
  const edgeCount = graph.edges.length;

  return (
    <div
      ref={canvasRef}
      aria-label="无限画布"
      className="relative min-w-0 flex-1 touch-none select-none overflow-hidden"
      style={{
        background: "var(--canvas)",
        backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,.085) 1px, transparent 0)",
        backgroundSize: `${26 * vp.k}px ${26 * vp.k}px`,
        backgroundPosition: `${vp.x}px ${vp.y}px`,
        cursor,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(900px 520px at 50% -8%, rgba(255,92,26,.055), transparent 70%), radial-gradient(700px 500px at 100% 100%, rgba(45,212,191,.04), transparent 70%)",
        }}
      />

      <div className="pointer-events-none absolute left-3 top-3 z-10 hidden items-center gap-2 rounded-full border border-[var(--line)] bg-[rgba(17,18,22,.76)] px-2.5 py-1 text-[10.5px] text-[var(--text-3)] backdrop-blur-md sm:flex">
        <Icon name="layers" size={12} />
        主画布
        <span className="text-[var(--line-strong)]">/</span>
        <span>{nodeCount} 节点</span>
        <span>·</span>
        <span>{edgeCount} 连线</span>
      </div>

      <div
        className="absolute left-0 top-0"
        style={{
          transform: `translate(${vp.x}px, ${vp.y}px) scale(${vp.k})`,
          transformOrigin: "0 0",
          width: 1,
          height: 1,
        }}
      >
        <svg
          className="absolute overflow-visible"
          style={{ left: 0, top: 0 }}
          width="1"
          height="1"
          aria-hidden
          pointerEvents="none"
        >
          {graph.edges.map((edge) => {
            const from = graph.nodes.find((n) => n.id === edge.from);
            const to = graph.nodes.find((n) => n.id === edge.to);
            if (!from || !to) return null;
            const active = edge.from === selectedId || edge.to === selectedId || selectedIds.includes(edge.from) || selectedIds.includes(edge.to);
            return (
              <path
                key={edge.id}
                d={edgePath(from, to)}
                fill="none"
                stroke={active ? "#FF8A4C" : "#2DD4BF"}
                strokeWidth={(active ? 3 : 2.2) / vp.k}
                opacity={active ? 0.9 : 0.55}
                strokeLinecap="round"
              />
            );
          })}
        </svg>

        {graph.nodes.map((node) => (
          <NodeCard
            key={node.id}
            node={node}
            selected={node.id === selectedId || selectedIds.includes(node.id)}
            pendingFrom={pendingFrom === node.id}
            spaceDown={spaceDown || tool === "hand"}
            modelLabel={resolveModel(node, globalVideoLabel)}
            aspectLabel={node.aspect || aspect}
            onPort={handlePort}
          />
        ))}
      </div>

      {marquee ? (
        <div
          aria-hidden
          className="pointer-events-none absolute z-20 rounded-[2px] border border-[var(--accent)] bg-[rgba(255,92,26,.12)]"
          style={{ left: marquee.left, top: marquee.top, width: marquee.width, height: marquee.height }}
        />
      ) : null}

      {nodeCount === 0 ? (
        <div data-ui className="absolute inset-0 z-10 flex items-center justify-center p-6">
          <div className="flex max-w-[360px] flex-col items-center rounded-[18px] border border-dashed border-[var(--line-strong)] bg-[rgba(17,18,22,.72)] px-6 py-8 text-center backdrop-blur-md">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-[var(--panel-2)] text-[var(--text-2)]">
              <Icon name="layoutGrid" size={22} />
            </span>
            <h2 className="mt-3 text-[15px] font-bold text-[var(--text)]">空白画布</h2>
            <p className="mt-1 text-[11.5px] leading-5 text-[var(--text-3)]">
              从底部工具栏添加节点，或回到项目列表打开已有画布。
            </p>
            <Button variant="primary" size="sm" className="mt-3" onClick={() => setAddMenu(true)}>
              <Icon name="plus" size={13} />
              添加第一个节点
            </Button>
          </div>
        </div>
      ) : null}

      {selectedIds.length > 1 ? (
        <div
          data-ui
          className="absolute left-3 top-12 z-20 flex items-center gap-2 rounded-full border border-[rgba(255,92,26,.35)] bg-[rgba(22,24,29,.94)] py-1.5 pl-3.5 pr-1.5 text-[11px] font-semibold text-[var(--text)] shadow-lg backdrop-blur-md sm:top-12"
        >
          已选 {selectedIds.length} 个节点
          <button
            type="button"
            aria-label="删除所选节点"
            onClick={onDeleteSelected}
            className="rounded-full bg-[rgba(251,113,133,.12)] px-2.5 py-1 font-bold text-[#fda4af] hover:bg-[rgba(251,113,133,.18)]"
          >
            删除所选
          </button>
          <button
            type="button"
            aria-label="清除选择"
            onClick={() => {
              onSelectionChange([]);
              onSelect(null);
            }}
            className="rounded-full px-2 py-1 text-[var(--text-3)] hover:text-[var(--text)]"
          >
            清除
          </button>
        </div>
      ) : null}

      {pendingFrom ? (
        <div
          data-ui
          className="absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[rgba(255,92,26,.4)] bg-[rgba(255,92,26,.95)] px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-lg"
        >
          连线模式：点目标节点左侧的 →
          <button type="button" aria-label="取消连线" onClick={() => onPendingFromChange(null)} className="underline underline-offset-2">
            取消
          </button>
        </div>
      ) : null}

      <div
        data-ui
        className="absolute bottom-[122px] left-3 z-20 flex flex-col gap-2 sm:bottom-4"
      >
        {minimap && minimapOpen ? (
          <div className="w-[214px] overflow-hidden rounded-[13px] border border-[var(--line-strong)] bg-[rgba(22,24,29,.94)] p-2 shadow-[0_16px_44px_rgba(0,0,0,.45)] backdrop-blur-xl">
            <div className="mb-1.5 flex items-center gap-1.5 px-0.5">
              <Icon name="map" size={11} className="text-[var(--text-3)]" />
              <span className="text-[10px] font-semibold text-[var(--text-2)]">小地图</span>
              <span className="ml-auto text-[9px] tabular-nums text-[var(--text-3)]">
                {Math.round(vp.k * 100)}%
              </span>
              <button
                type="button"
                aria-label="收起小地图"
                onClick={() => setMinimapOpen(false)}
                className="grid h-5 w-5 place-items-center rounded-[5px] text-[var(--text-3)] hover:bg-[var(--panel-3)] hover:text-[var(--text)]"
              >
                <Icon name="x" size={10} />
              </button>
            </div>
            <svg
              ref={minimapRef}
              width={MINIMAP_W}
              height={MINIMAP_H}
              role="button"
              aria-label="小地图，点击或拖动跳转视口"
              className="mx-auto block h-auto cursor-crosshair touch-none rounded-[8px] bg-[var(--canvas)]"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                minimapDragRef.current = true;
                e.currentTarget.setPointerCapture?.(e.pointerId);
                minimapJump(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (!minimapDragRef.current) return;
                e.preventDefault();
                e.stopPropagation();
                minimapJump(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                minimapDragRef.current = false;
                e.stopPropagation();
                try {
                  e.currentTarget.releasePointerCapture?.(e.pointerId);
                } catch {
                  /* ignore */
                }
              }}
              onPointerCancel={(e) => {
                minimapDragRef.current = false;
                e.stopPropagation();
              }}
            >
              {graph.nodes.map((node) => (
                <rect
                  key={node.id}
                  x={minimap.pad + (node.x - minimap.minX) * minimap.s}
                  y={minimap.pad + (node.y - minimap.minY) * minimap.s}
                  width={Math.max(6, NODE_W * minimap.s)}
                  height={Math.max(4, NODE_ESTIMATED_H * minimap.s)}
                  rx={2}
                  fill={TYPE_META[node.type].color}
                  opacity={node.id === selectedId || selectedIds.includes(node.id) ? 1 : 0.6}
                  pointerEvents="none"
                />
              ))}
              {miniView ? (
                <rect
                  x={miniView.x}
                  y={miniView.y}
                  width={miniView.width}
                  height={miniView.height}
                  rx={2}
                  fill="rgba(255,92,26,.12)"
                  stroke="var(--accent)"
                  strokeWidth={1.2}
                  pointerEvents="none"
                />
              ) : null}
            </svg>
            <div className="mt-1 flex items-center justify-between px-0.5 text-[9px] text-[var(--text-3)]">
              <span>点 / 拖跳转</span>
              <span>{nodeCount} 节点 · {edgeCount} 连线</span>
            </div>
          </div>
        ) : null}

        <div className="flex w-fit items-center gap-0.5 rounded-[11px] border border-[var(--line-strong)] bg-[rgba(22,24,29,.94)] p-1 shadow-[0_12px_34px_rgba(0,0,0,.38)] backdrop-blur-xl">
          <IconButton
            icon="zoomOut"
            label="缩小"
            size={30}
            onClick={(e) => {
              const rect = canvasRef.current?.getBoundingClientRect();
              if (rect) zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 0.8);
              e.stopPropagation();
            }}
          />
          <button
            type="button"
            aria-label="重置缩放到 80%"
            onClick={() => onPatchGraph({ ...graphRef.current, viewport: { ...graphRef.current.viewport, k: 0.8 } }, { silent: true })}
            className="h-[30px] min-w-[48px] rounded-[8px] px-1 text-[10.5px] font-semibold tabular-nums text-[var(--text-2)] hover:bg-[var(--panel-2)]"
          >
            {Math.round(vp.k * 100)}%
          </button>
          <IconButton
            icon="plus"
            label="放大"
            size={30}
            onClick={(e) => {
              const rect = canvasRef.current?.getBoundingClientRect();
              if (rect) zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 1.25);
              e.stopPropagation();
            }}
          />
          <span className="mx-0.5 h-4 w-px bg-[var(--line)]" />
          <IconButton icon="fit" label="适应全部节点" size={30} onClick={fitView} />
          {minimap ? (
            <IconButton
              icon="map"
              label={minimapOpen ? "收起小地图" : "打开小地图"}
              size={30}
              active={minimapOpen}
              onClick={() => setMinimapOpen((v) => !v)}
            />
          ) : null}
        </div>
      </div>

      <div
        data-ui
        className="absolute bottom-[70px] left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-[13px] border border-[var(--line-strong)] bg-[rgba(22,24,29,.94)] p-1 shadow-[0_18px_50px_rgba(0,0,0,.45)] backdrop-blur-xl sm:bottom-4"
      >
        <IconButton icon="cursor" label="选择工具 (V)" size={34} active={tool === "select"} onClick={() => setTool("select")} />
        <IconButton icon="hand" label="抓手工具 (H) · 也可按住空格" size={34} active={tool === "hand"} onClick={() => setTool("hand")} />
        <span className="mx-0.5 h-5 w-px bg-[var(--line)]" />
        <button
          type="button"
          aria-label="添加节点"
          title="添加节点"
          onClick={() => setAddMenu((v) => !v)}
          className="flex h-[34px] items-center gap-1 rounded-[9px] bg-[var(--accent)] px-2.5 text-[11px] font-bold text-white transition hover:bg-[#ff7a42]"
        >
          <Icon name="plus" size={14} />
          节点
        </button>
        <span className="mx-0.5 h-5 w-px bg-[var(--line)]" />
        <IconButton icon="undo" label="撤销 (Ctrl+Z)" size={34} disabled={!canUndo} onClick={onUndo} />
        <IconButton icon="redo" label="重做 (Ctrl+Shift+Z / Ctrl+Y)" size={34} disabled={!canRedo} onClick={onRedo} />
      </div>

      {addMenu ? (
        <div
          data-ui
          className="absolute bottom-[124px] left-1/2 z-30 w-[318px] -translate-x-1/2 overflow-hidden rounded-[14px] border border-[var(--line-strong)] bg-[var(--panel)] shadow-[0_24px_70px_rgba(0,0,0,.58)] sm:bottom-[68px]"
        >
          <div className="flex items-center justify-between border-b border-[var(--line)] px-3 py-2.5">
            <div>
              <p className="text-[12px] font-semibold text-[var(--text)]">添加节点</p>
              <p className="text-[10px] text-[var(--text-3)]">节点落在当前视口中心</p>
            </div>
            <button
              type="button"
              aria-label="关闭添加节点菜单"
              onClick={() => setAddMenu(false)}
              className="grid h-6 w-6 place-items-center rounded-[6px] text-[var(--text-3)] hover:bg-[var(--panel-2)]"
            >
              <Icon name="x" size={12} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1 p-1.5">
            {(Object.keys(TYPE_META) as NodeType[]).map((type) => {
              const meta = TYPE_META[type];
              return (
                <button
                  key={type}
                  type="button"
                  aria-label={`添加${meta.label}节点`}
                  onClick={() => addNode(type)}
                  className="flex items-center gap-2 rounded-[9px] px-2 py-2 text-left transition hover:bg-[var(--panel-2)]"
                >
                  <span
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px]"
                    style={{ background: `${meta.color}18`, color: meta.color }}
                  >
                    <Icon name={NODE_ICON[type]} size={14} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[11px] font-semibold text-[var(--text)]">{meta.label}</span>
                    <span className="block truncate text-[9px] text-[var(--text-3)]">{meta.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {focusMode ? (
        <button
          data-ui
          type="button"
          onClick={onExitFocus}
          className="absolute right-3 top-3 z-30 flex items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[rgba(22,24,29,.94)] px-3 py-2 text-[11px] font-semibold text-[var(--text-2)] shadow-lg backdrop-blur-xl hover:text-[var(--text)]"
        >
          <Icon name="minimize" size={13} />
          退出专注
          <kbd className="rounded-[4px] border border-[var(--line)] px-1 text-[9px] text-[var(--text-3)]">Esc</kbd>
        </button>
      ) : null}
    </div>
  );
}
