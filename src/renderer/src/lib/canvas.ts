/* Shared canvas model and pure helpers. Keep this module free of React and
 * network code so the graph format stays easy to reason about and test. */

export type NodeType =
  | "idea"
  | "script"
  | "storyboard"
  | "image"
  | "video"
  | "voice"
  | "subtitle"
  | "music"
  | "compose"
  | "note";

export type NodeStatus = "idle" | "queued" | "running" | "done" | "error";

export type CNode = {
  id: string;
  type: NodeType;
  x: number;
  y: number;
  title: string;
  content: string;
  status: NodeStatus;
  model?: string;
  aspect?: string;
};

export type CEdge = { id: string; from: string; to: string };
export type Viewport = { x: number; y: number; k: number };
export type Graph = { nodes: CNode[]; edges: CEdge[]; viewport: Viewport };
export type PanelTab =
  | "features"
  | "threeView"
  | "sceneView"
  | "models"
  | "tasks"
  | "versions"
  | "assets"
  | "settings";
export type FeatureKind = "character" | "scene" | "product" | "tone" | "style";

export type ProjectRow = {
  id: number;
  title: string;
  topic: string;
  aspectRatio: string;
  graphJson: string;
  created_at: string;
  updated_at: string;
};

export type FeatureRow = {
  id: number;
  projectId: number | null;
  kind: string;
  name: string;
  description: string;
  promptText: string;
  imageUrl: string | null;
  created_at: string;
};

export type AssetRow = {
  id: number;
  projectId: number | null;
  kind: string;
  title: string;
  source: string;
  url: string | null;
  mime: string | null;
  nodeId: string | null;
  note: string;
  created_at: string;
};

export type ModelProfileRow = {
  id: number;
  name: string;
  provider: string;
  capability: string;
  modelName: string;
  endpoint: string;
  hasApiKey: boolean;
  note: string;
  created_at: string;
};

export type VersionRow = {
  id: number;
  projectId: number;
  label: string;
  note: string;
  parentId: number | null;
  graphJson: string;
  created_at: string;
};

export type TaskRow = {
  id: number;
  projectId: number | null;
  nodeId: string;
  nodeTitle: string;
  nodeType: string;
  promptPackage: string;
  aspect: string;
  modelLabel: string;
  status: string;
  resultAssetId: number | null;
  targetFeatureId: number | null;
  created_at: string;
};

export type NodeMeta = { label: string; color: string; hint: string };

export const TYPE_META: Record<NodeType, NodeMeta> = {
  idea: { label: "主题创意", color: "#F5C542", hint: "一句话主题 / 卖点" },
  script: { label: "脚本生成", color: "#FF6B2C", hint: "钩子 + 口播稿" },
  storyboard: { label: "分镜", color: "#FF9A6C", hint: "镜头拆分与画面描述" },
  image: { label: "画面生成", color: "#2DD4BF", hint: "文生图 / 参考图" },
  video: { label: "视频生成", color: "#38BDF8", hint: "图生视频 / 文生视频" },
  voice: { label: "配音", color: "#A78BFA", hint: "TTS 音色与语速" },
  subtitle: { label: "字幕", color: "#F472B6", hint: "自动断句 / 样式" },
  music: { label: "音乐音效", color: "#4ADE80", hint: "BGM / 音效" },
  compose: { label: "合成导出", color: "#D8DCE4", hint: "拼接 · 转场 · 导出 MP4" },
  note: { label: "便签", color: "#8A8F9C", hint: "备注 / 链接 / 想法" },
};

export const FEATURE_META: Record<FeatureKind, { label: string; color: string }> = {
  character: { label: "角色", color: "#F5C542" },
  scene: { label: "场景", color: "#38BDF8" },
  product: { label: "产品", color: "#FF6B2C" },
  tone: { label: "色调", color: "#F472B6" },
  style: { label: "风格", color: "#2DD4BF" },
};

export const NODE_W = 236;
export const NODE_ESTIMATED_H = 164;
export const DEFAULT_MODEL = "Aureel 外部执行";
export const ASPECT_PRESETS = ["9:16", "16:9", "1:1", "4:5", "3:4", "4:3", "3:1", "21:9", "2:1"];
export const MINIMAP_W = 190;
export const MINIMAP_H = 118;
export const MINIMAP_PAD = 10;

let uidCounter = 0;

export function uid(prefix = "n") {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
}

export function templateGraph(topic = ""): Graph {
  const t = Date.now();
  const mk = (
    type: NodeType,
    x: number,
    y: number,
    title: string,
    content: string,
    i: number
  ): CNode => ({ id: `n${t}_${i}`, type, x, y, title, content, status: "idle" });

  const nodes: CNode[] = [
    mk("idea", 60, 220, "主题创意", topic || "例如：30 秒介绍一款日式微波炉蒸笼，主打不用开火、蒸包子不湿底", 0),
    mk("script", 356, 220, "脚本生成", "前 3 秒钩子 → 痛点 → 产品演示 → 效果对比 → 行动号召", 1),
    mk("storyboard", 652, 220, "分镜", "镜头1 开盖特写 / 镜头2 上蒸盘 / 镜头3 微波炉计时 / 镜头4 出锅掰开", 2),
    mk("image", 948, 120, "画面生成", "按分镜逐张生成画面，注入特征池参考图锁定角色/产品/场景", 3),
    mk("video", 1244, 120, "视频生成", "图生视频：先确认关键帧不飘，再逐镜头生成 3–5 秒", 4),
    mk("voice", 948, 372, "配音", "女声 · 亲切带货语气 · 语速 1.05", 5),
    mk("subtitle", 1244, 372, "字幕", "逐字字幕 · 关键词橙色高亮 · 底部安全区", 6),
    mk("compose", 1540, 220, "合成导出", "拼接 + 转场 + BGM 压低至 -18dB → 按项目画幅导出 MP4", 7),
  ];

  const edges: CEdge[] = [
    { id: `e${t}_0`, from: nodes[0]!.id, to: nodes[1]!.id },
    { id: `e${t}_1`, from: nodes[1]!.id, to: nodes[2]!.id },
    { id: `e${t}_2`, from: nodes[2]!.id, to: nodes[3]!.id },
    { id: `e${t}_3`, from: nodes[3]!.id, to: nodes[4]!.id },
    { id: `e${t}_4`, from: nodes[1]!.id, to: nodes[5]!.id },
    { id: `e${t}_5`, from: nodes[5]!.id, to: nodes[6]!.id },
    { id: `e${t}_6`, from: nodes[4]!.id, to: nodes[7]!.id },
    { id: `e${t}_7`, from: nodes[6]!.id, to: nodes[7]!.id },
  ];

  return { nodes, edges, viewport: { x: 36, y: 72, k: 0.66 } };
}

export function parseGraph(json: string): Graph {
  try {
    const g = JSON.parse(json) as Graph;
    if (Array.isArray(g.nodes) && Array.isArray(g.edges) && g.viewport) {
      return {
        nodes: g.nodes.map((n) => ({ ...n, status: n.status ?? "idle" })),
        edges: g.edges,
        viewport: {
          x: Number.isFinite(g.viewport.x) ? g.viewport.x : 0,
          y: Number.isFinite(g.viewport.y) ? g.viewport.y : 0,
          k: Number.isFinite(g.viewport.k) ? g.viewport.k : 0.8,
        },
      };
    }
  } catch {
    /* fall through to the template */
  }
  return templateGraph();
}

export function cloneGraph(g: Graph): Graph {
  return {
    nodes: g.nodes.map((n) => ({ ...n })),
    edges: g.edges.map((e) => ({ ...e })),
    viewport: { ...g.viewport },
  };
}

export function edgePath(a: CNode, b: CNode): string {
  const x1 = a.x + NODE_W;
  const y1 = a.y + 54;
  const x2 = b.x;
  const y2 = b.y + 54;
  const dx = Math.max(64, Math.abs(x2 - x1) * 0.46);
  if (x2 >= x1) return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  const loop = Math.max(120, Math.abs(y2 - y1) * 0.4 + 80);
  return `M ${x1} ${y1} C ${x1 + loop} ${y1}, ${x2 - loop} ${y2}, ${x2} ${y2}`;
}

export function resolveModel(node: CNode, globalVideoLabel: string | null): string {
  if (node.model) return node.model;
  if (node.type === "video" && globalVideoLabel) return globalVideoLabel;
  return DEFAULT_MODEL;
}

export function shortModel(label: string): string {
  return label.replace(DEFAULT_MODEL, "Aureel 任务").split("（")[0] ?? label;
}

/** Assemble the full prompt package for one node: node content + aspect + model + feature locks. */
export function buildPromptPackage(opts: {
  node: CNode;
  topic: string;
  projectAspect: string;
  features: FeatureRow[];
  styleLock: boolean;
}): string {
  const { node, topic, projectAspect, features, styleLock } = opts;
  const aspect = node.aspect || projectAspect;
  const lines: string[] = [
    `${TYPE_META[node.type].label}节点「${node.title}」`,
    `项目主题：${topic || "（未填写）"}`,
    `画幅：${aspect}`,
    `模型通道：${node.model || DEFAULT_MODEL}`,
    "",
    node.content || "（空）",
  ];

  if (styleLock && features.length > 0) {
    lines.push("", "以下特征为硬性锁定项，每次生成必须严格复用，不得改动：");
    for (const f of features) {
      const meta = FEATURE_META[f.kind as FeatureKind];
      lines.push(
        `- [${meta ? meta.label : f.kind}] ${f.name}${f.description ? `：${f.description}` : ""}${
          f.promptText ? `｜锁定描述：${f.promptText}` : ""
        }${f.imageUrl ? "｜附参考图（见资产/特征池）" : ""}`
      );
    }
    lines.push("一致性流程：先用参考图生成关键帧静图 → 人工确认不飘 → 再用关键帧图生视频；近景/转身镜头优先用参考图约束。");
  } else if (styleLock) {
    lines.push("", "已开启，但特征池为空：请先在特征池注册角色/场景/产品/色调，锁定才会生效。");
  }

  if ((node.model || DEFAULT_MODEL) === DEFAULT_MODEL) {
    lines.push(
      "",
      "Aureel 默认任务通道只负责组装提示词包和回填流程；实际生成由外部模型执行，不承诺角色/场景硬锁定。"
    );
  }
  return lines.join("\n");
}
