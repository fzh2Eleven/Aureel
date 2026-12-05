import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, fileToBase64 } from "./api";
import {
  DEFAULT_MODEL,
  buildPromptPackage,
  cloneGraph,
  parseGraph,
  resolveModel,
  templateGraph,
  type CNode,
  type FeatureRow,
  type Graph,
  type PanelTab,
  type ProjectRow,
  type VersionRow,
} from "./lib/canvas";
import { clamp } from "./lib/format";
import { CanvasWorkspace } from "./components/CanvasWorkspace";
import { HelpModal } from "./components/HelpModal";
import { Inspector } from "./components/Inspector";
import { LeftRail, MobileDock } from "./components/LeftRail";
import { LibraryPanel } from "./components/LibraryPanel";
import { Toast } from "./components/Toast";
import { TopBar } from "./components/TopBar";
import { AssetsPanel } from "./components/panels/AssetsPanel";
import { FeaturesPanel, type FeatureCreateInput } from "./components/panels/FeaturesPanel";
import { GenerationPanel } from "./components/panels/GenerationPanel";
import { ModelsPanel, type ModelCreateInput } from "./components/panels/ModelsPanel";
import {
  SettingsPanel,
  type AiSettings,
  type AiSettingsSaveInput,
  type AppInfo,
} from "./components/panels/SettingsPanel";
import { TasksPanel } from "./components/panels/TasksPanel";
import { VersionsPanel } from "./components/panels/VersionsPanel";

type GraphHistory = { past: Graph[]; future: Graph[] };
type GraphPatchOptions = { silent?: boolean; coalesce?: string; base?: Graph; keepDirty?: boolean };

export function App() {
  const queryClient = useQueryClient();
  const projectsQ = useQuery({ queryKey: ["projects"], queryFn: () => api.listProjects({ limit: 50 }) });
  const projects = (projectsQ.data?.projects ?? []) as ProjectRow[];

  const [activeId, setActiveId] = useState<number | null>(null);
  const [graph, setGraphState] = useState<Graph>(() => templateGraph());
  const graphRef = useRef(graph);
  const [title, setTitle] = useState("未命名视频项目");
  const [topic, setTopic] = useState("");
  const [aspect, setAspect] = useState("9:16");
  const [styleLock, setStyleLock] = useState(true);
  const [dirty, setDirty] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pendingFrom, setPendingFrom] = useState<string | null>(null);
  const [spaceDown, setSpaceDown] = useState(false);
  const [panel, setPanel] = useState<PanelTab | null>(() =>
    typeof window !== "undefined" && window.innerWidth >= 1024 ? "features" : null
  );
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [canvasMax, setCanvasMax] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [notice, setNotice] = useState("");
  const [running, setRunning] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [expandedTask, setExpandedTask] = useState<number | null>(null);
  const [restoredFrom, setRestoredFrom] = useState<number | null>(null);
  const [featureModel, setFeatureModel] = useState(DEFAULT_MODEL);
  const [libW, setLibW] = useState(304);
  const [inspW, setInspW] = useState(320);
  const [historyTick, setHistoryTick] = useState(0);

  const historyRef = useRef<GraphHistory>({ past: [], future: [] });
  const lastCommitRef = useRef<{ key: string; at: number } | null>(null);
  const undoRef = useRef<() => void>(() => {});
  const redoRef = useRef<() => void>(() => {});
  const deleteRef = useRef<() => void>(() => {});
  const saveRef = useRef<() => void>(() => {});
  const pendingFromRef = useRef<string | null>(null);
  const inspectorOpenRef = useRef(false);
  const canvasMaxRef = useRef(false);

  const featuresQ = useQuery({
    queryKey: ["features", activeId],
    queryFn: () => api.listFeatures({ projectId: activeId, limit: 100 }),
  });
  const features = (featuresQ.data?.features ?? []) as FeatureRow[];
  const assetsQ = useQuery({
    queryKey: ["assets", activeId],
    queryFn: () => api.listAssets({ projectId: activeId, limit: 100 }),
  });
  const assets = assetsQ.data?.assets ?? [];
  const profilesQ = useQuery({ queryKey: ["modelProfiles"], queryFn: () => api.listModelProfiles({ limit: 50 }) });
  const profiles = profilesQ.data?.profiles ?? [];
  const settingsQ = useQuery({ queryKey: ["settings"], queryFn: () => api.getSettings({}) });
  const aiSettingsQ = useQuery({
    queryKey: ["aiSettings"],
    queryFn: () => api.getAiSettings({}),
  });
  const appInfoQ = useQuery({
    queryKey: ["appInfo"],
    queryFn: async () => (window.aureel ? window.aureel.appInfo() : null),
    staleTime: Infinity,
  });
  const globalVideoProfile = profiles.find((p) => p.id === settingsQ.data?.globalVideoModelId) ?? null;
  const globalVideoLabel = globalVideoProfile
    ? `${globalVideoProfile.name}（${globalVideoProfile.modelName || globalVideoProfile.provider}）`
    : null;
  const tasksQ = useQuery({
    queryKey: ["tasks", activeId],
    queryFn: () => api.listTasks({ projectId: activeId, limit: 100 }),
    enabled: activeId !== null,
  });
  const tasks = tasksQ.data?.tasks ?? [];
  const versionsQ = useQuery({
    queryKey: ["versions", activeId],
    queryFn: () => api.listVersions({ projectId: activeId ?? 0, limit: 50 }),
    enabled: activeId !== null,
  });
  const versions = (versionsQ.data?.versions ?? []) as VersionRow[];
  const pendingTaskCount = tasks.filter((task) => task.status === "pending").length;
  const modelOptions = useMemo(
    () => [DEFAULT_MODEL, ...profiles.map((profile) => `${profile.name}（${profile.modelName || profile.provider}）`)],
    [profiles]
  );

  useEffect(() => {
    graphRef.current = graph;
  }, [graph]);
  useEffect(() => {
    pendingFromRef.current = pendingFrom;
  }, [pendingFrom]);
  useEffect(() => {
    inspectorOpenRef.current = inspectorOpen;
  }, [inspectorOpen]);
  useEffect(() => {
    canvasMaxRef.current = canvasMax;
  }, [canvasMax]);

  useEffect(() => {
    if (activeId === null && projects.length > 0) {
      const first = projects[0]!;
      setActiveId(first.id);
      setTitle(first.title);
      setTopic(first.topic);
      setAspect(first.aspectRatio || "9:16");
      setGraphBoth(parseGraph(first.graphJson));
      resetHistory();
      setDirty(false);
    }
  }, [projects, activeId]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 6500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function notify(message: string) {
    setNotice(message);
  }

  function setGraphBoth(next: Graph) {
    graphRef.current = next;
    setGraphState(next);
  }

  function resetHistory() {
    historyRef.current = { past: [], future: [] };
    lastCommitRef.current = null;
    setHistoryTick((value) => value + 1);
  }

  function recordHistory(base: Graph, coalesceKey?: string) {
    const history = historyRef.current;
    const now = Date.now();
    const last = lastCommitRef.current;
    const coalesce = !!coalesceKey && !!last && last.key === coalesceKey && now - last.at < 900;
    if (!coalesce) {
      history.past.push(cloneGraph(base));
      if (history.past.length > 80) history.past.shift();
    }
    history.future = [];
    lastCommitRef.current = coalesceKey ? { key: coalesceKey, at: now } : null;
    setHistoryTick((value) => value + 1);
  }

  function pushHistory() {
    recordHistory(graphRef.current);
  }

  function patchGraph(next: Graph, opts?: GraphPatchOptions) {
    if (!opts?.silent) recordHistory(opts?.base ?? graphRef.current, opts?.coalesce);
    setGraphBoth(next);
    if (!opts?.keepDirty) setDirty(true);
  }

  function undo() {
    const history = historyRef.current;
    const previous = history.past.pop();
    if (!previous) return;
    history.future.push(cloneGraph(graphRef.current));
    lastCommitRef.current = null;
    setGraphBoth(previous);
    setDirty(true);
    const ids = new Set(previous.nodes.map((node) => node.id));
    setSelectedId((current) => (current && ids.has(current) ? current : null));
    setSelectedIds((current) => current.filter((id) => ids.has(id)));
    setPendingFrom(null);
    notify("已撤销上一步画布操作。");
    setHistoryTick((value) => value + 1);
  }

  function redo() {
    const history = historyRef.current;
    const next = history.future.pop();
    if (!next) return;
    history.past.push(cloneGraph(graphRef.current));
    lastCommitRef.current = null;
    setGraphBoth(next);
    setDirty(true);
    const ids = new Set(next.nodes.map((node) => node.id));
    setSelectedId((current) => (current && ids.has(current) ? current : null));
    setSelectedIds((current) => current.filter((id) => ids.has(id)));
    setPendingFrom(null);
    notify("已重做画布操作。");
    setHistoryTick((value) => value + 1);
  }

  useEffect(() => {
    undoRef.current = undo;
    redoRef.current = redo;
  });

  const createMut = useMutation({
    mutationFn: async (input: { title: string; topic: string; graph: Graph }) =>
      api.createProject({
        title: input.title,
        topic: input.topic,
        aspectRatio: aspect,
        graphJson: JSON.stringify(input.graph),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      setActiveId(res.project.id);
      setTitle(res.project.title);
      setDirty(false);
      notify("项目已创建并保存。");
    },
    onError: (error) => notify(`创建失败：${error instanceof Error ? error.message : String(error)}`),
  });

  const saveMut = useMutation({
    mutationFn: async () => {
      if (activeId === null) throw new Error("no-active-project");
      return api.updateProject({
        id: activeId,
        title: title.trim() || "未命名视频项目",
        topic,
        aspectRatio: aspect,
        graphJson: JSON.stringify(graphRef.current),
      });
    },
    onSuccess: () => {
      setDirty(false);
      notify("画布已保存。");
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
    onError: (error) => notify(`保存失败：${error instanceof Error ? error.message : String(error)}`),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: number) => api.deleteProject({ id }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["projects"] }),
    onError: (error) => notify(`删除失败：${error instanceof Error ? error.message : String(error)}`),
  });

  function newProject() {
    const nextGraph = templateGraph(topic);
    const nextTitle =
      title.trim() && title !== "未命名视频项目"
        ? title.trim()
        : `视频项目 ${new Date().toLocaleDateString("zh-CN")}`;
    setGraphBoth(nextGraph);
    resetHistory();
    setTitle(nextTitle);
    setSelectedId(null);
    setSelectedIds([]);
    setPendingFrom(null);
    setInspectorOpen(false);
    setRestoredFrom(null);
    setDirty(false);
    createMut.mutate({ title: nextTitle, topic, graph: nextGraph });
  }

  function openProject(id: number) {
    const project = projects.find((value) => value.id === id);
    if (!project) return;
    setActiveId(project.id);
    setTitle(project.title);
    setTopic(project.topic);
    setAspect(project.aspectRatio || "9:16");
    setGraphBoth(parseGraph(project.graphJson));
    resetHistory();
    setSelectedId(null);
    setSelectedIds([]);
    setPendingFrom(null);
    setInspectorOpen(false);
    setDirty(false);
    setRestoredFrom(null);
  }

  function deleteProject(id: number) {
    if (id === activeId) {
      setActiveId(null);
      setGraphBoth(templateGraph());
      resetHistory();
      setTitle("未命名视频项目");
      setTopic("");
      setAspect("9:16");
      setSelectedId(null);
      setSelectedIds([]);
      setPendingFrom(null);
      setInspectorOpen(false);
      setDirty(false);
      setRestoredFrom(null);
    }
    queryClient.setQueryData<{ projects: ProjectRow[] }>(["projects"], (old) =>
      old ? { ...old, projects: old.projects.filter((project) => project.id !== id) } : old
    );
    deleteMut.mutate(id);
  }

  function saveProject() {
    if (activeId === null) {
      newProject();
      return;
    }
    saveMut.mutate();
  }
  useEffect(() => {
    saveRef.current = saveProject;
  });

  const createFeatureMut = useMutation({
    mutationFn: async (input: FeatureCreateInput) => {
      const file = input.file ? await fileToBase64(input.file) : null;
      return api.createFeature({
        projectId: activeId,
        kind: input.kind,
        name: input.name.trim(),
        description: input.description.trim(),
        promptText: input.promptText.trim(),
        file: file
          ? { dataBase64: file.dataBase64, mimeType: file.mimeType, filename: input.file?.name ?? "ref" }
          : null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["features"] });
      notify("特征已注册；之后每个节点的提示词包都会带上它。");
    },
    onError: (error) => notify(`特征注册失败：${error instanceof Error ? error.message : String(error)}`),
  });

  const updateFeatureMut = useMutation({
    mutationFn: async (input: { id: number; file: File }) => {
      const file = await fileToBase64(input.file);
      return api.updateFeature({
        id: input.id,
        file: { dataBase64: file.dataBase64, mimeType: file.mimeType, filename: input.file.name },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["features"] });
      notify("参考图已挂到该特征；之后的生成任务会带上这张图。");
    },
    onError: (error) => notify(`参考图保存失败：${error instanceof Error ? error.message : String(error)}`),
  });

  const deleteFeatureMut = useMutation({
    mutationFn: async (id: number) => api.deleteFeature({ id }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["features"] }),
    onError: (error) => notify(`删除特征失败：${error instanceof Error ? error.message : String(error)}`),
  });

  const createAssetMut = useMutation({
    mutationFn: async (input: { kind: "image" | "video" | "audio" | "doc"; title: string; url: string; file: File | null }) => {
      const file = input.file ? await fileToBase64(input.file) : null;
      return api.createAsset({
        projectId: activeId,
        kind: input.kind,
        title: input.title.trim() || "未命名资产",
        note: "",
        nodeId: null,
        url: input.url.trim() || null,
        file: file
          ? { dataBase64: file.dataBase64, mimeType: file.mimeType, filename: input.file?.name ?? "asset" }
          : null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assets"] });
      notify("资产已存入资产库。");
    },
    onError: (error) => notify(`资产保存失败：${error instanceof Error ? error.message : String(error)}`),
  });

  const deleteAssetMut = useMutation({
    mutationFn: async (id: number) => api.deleteAsset({ id }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["assets"] }),
    onError: (error) => notify(`删除资产失败：${error instanceof Error ? error.message : String(error)}`),
  });

  const createProfileMut = useMutation({
    mutationFn: async (input: ModelCreateInput) =>
      api.createModelProfile({
        name: input.name.trim(),
        provider: input.provider.trim() || "external",
        capability: input.capability,
        modelName: input.modelName.trim(),
        endpoint: input.endpoint.trim(),
        apiKey: input.apiKey.trim(),
        note: input.note.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["modelProfiles"] });
      notify("模型已注册；节点属性面板里可以按节点挂载。");
    },
    onError: (error) => notify(`模型注册失败：${error instanceof Error ? error.message : String(error)}`),
  });

  const setModelKeyMut = useMutation({
    mutationFn: async (input: { id: number; apiKey: string; clear: boolean }) => api.setModelApiKey(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["modelProfiles"] });
      notify("模型密钥已更新；敏感值只保存在系统安全存储中。");
    },
    onError: (error) => notify(`模型密钥保存失败：${error instanceof Error ? error.message : String(error)}`),
  });

  async function setModelKey(id: number, apiKey: string, clear: boolean): Promise<boolean> {
    try {
      await setModelKeyMut.mutateAsync({ id, apiKey, clear });
      return true;
    } catch {
      return false;
    }
  }

  const deleteProfileMut = useMutation({
    mutationFn: async (id: number) => api.deleteModelProfile({ id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["modelProfiles"] });
      queryClient.invalidateQueries({ queryKey: ["settings"] });
    },
    onError: (error) => notify(`删除模型失败：${error instanceof Error ? error.message : String(error)}`),
  });

  const setGlobalModelMut = useMutation({
    mutationFn: async (profileId: number | null) => api.setGlobalVideoModel({ profileId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      notify("全局视频模型已更新；视频节点默认走它，单节点挂载优先。");
    },
    onError: (error) => notify(`设置失败：${error instanceof Error ? error.message : String(error)}`),
  });

  const saveAiSettingsMut = useMutation({
    mutationFn: async (input: AiSettingsSaveInput) => api.saveAiSettings(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["aiSettings"] });
    },
  });

  async function saveAiSettings(input: AiSettingsSaveInput) {
    try {
      await saveAiSettingsMut.mutateAsync(input);
      notify("AI 配置已保存；API Key 已通过系统安全存储保护。");
      return true;
    } catch (error) {
      notify(`AI 配置保存失败：${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  }

  const createVersionMut = useMutation({
    mutationFn: async (input: { label: string; note: string }) => {
      if (activeId === null) throw new Error("先创建项目，才能保存版本");
      return api.createVersion({
        projectId: activeId,
        label: input.label.trim() || `版本 ${versions.length + 1}`,
        note: input.note.trim(),
        parentId: restoredFrom,
        graphJson: JSON.stringify(graphRef.current),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["versions"] });
      notify("版本快照已保存；回退后再存会形成分支。");
    },
    onError: (error) => notify(`版本保存失败：${error instanceof Error ? error.message : String(error)}`),
  });

  const deleteVersionMut = useMutation({
    mutationFn: async (id: number) => api.deleteVersion({ id }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["versions"] }),
    onError: (error) => notify(`删除版本失败：${error instanceof Error ? error.message : String(error)}`),
  });

  const taskStatusMut = useMutation({
    mutationFn: async (input: { id: number; status: "pending" | "done" | "failed" }) =>
      api.updateTaskStatus({ id: input.id, status: input.status, resultAssetId: null }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tasks"] }),
    onError: (error) => notify(`任务更新失败：${error instanceof Error ? error.message : String(error)}`),
  });

  const deleteTaskMut = useMutation({
    mutationFn: async (id: number) => api.deleteTask({ id }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tasks"] }),
    onError: (error) => notify(`删除任务失败：${error instanceof Error ? error.message : String(error)}`),
  });

  const completeTaskWithResultMut = useMutation({
    mutationFn: async (input: { taskId: number; file?: File | null; url?: string | null }) => {
      const file = input.file ? await fileToBase64(input.file) : null;
      return api.completeTaskWithResult({
        id: input.taskId,
        resultUrl: input.url?.trim() || null,
        file: file
          ? { dataBase64: file.dataBase64, mimeType: file.mimeType, filename: input.file?.name ?? "result" }
          : null,
      });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["assets"] });
      if (res.featureId !== null) queryClient.invalidateQueries({ queryKey: ["features"] });
      notify(
        res.featureImageUpdated
          ? "产出已回填：已登记资产库，并自动设为该特征的参考图。"
          : res.warning ?? "产出已回填资产库，任务标记完成。"
      );
    },
    onError: (error) => notify(`回填失败：${error instanceof Error ? error.message : String(error)}`),
  });

  const createTaskMut = useMutation({
    mutationFn: async (input: { node: CNode; modelLabel: string }) =>
      api.createTask({
        projectId: activeId,
        nodeId: input.node.id,
        nodeTitle: input.node.title,
        nodeType: input.node.type,
        promptPackage: buildPromptPackage({
          node: { ...input.node, model: input.modelLabel },
          topic,
          projectAspect: aspect,
          features,
          styleLock,
        }),
        aspect: input.node.aspect || aspect,
        modelLabel: input.modelLabel,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tasks"] }),
    onError: (error) => notify(`任务创建失败：${error instanceof Error ? error.message : String(error)}`),
  });

  const createFeatureImageTaskMut = useMutation({
    mutationFn: async (input: { feature: FeatureRow; modelLabel: string }) =>
      api.createFeatureImageTask({
        featureId: input.feature.id,
        projectId: activeId,
        aspect,
        modelLabel: input.modelLabel,
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      setPanel("tasks");
      setInspectorOpen(false);
      setExpandedTask(res.id);
      notify(
        `已为「${res.featureName}」创建特征出图任务 #${res.id}（${res.modelLabel} · ${res.aspect}）。执行后上传产出图回填，会自动设为参考图并登记资产库。`
      );
    },
    onError: (error) => notify(`特征出图任务创建失败：${error instanceof Error ? error.message : String(error)}`),
  });

  async function createFeature(input: FeatureCreateInput): Promise<boolean> {
    try {
      await createFeatureMut.mutateAsync(input);
      return true;
    } catch {
      return false;
    }
  }

  async function updateFeatureImage(id: number, file: File): Promise<void> {
    try {
      await updateFeatureMut.mutateAsync({ id, file });
    } catch {
      /* notice already shown by the mutation */
    }
  }

  async function createAsset(input: {
    kind: "image" | "video" | "audio" | "doc";
    title: string;
    url: string;
    file: File | null;
  }): Promise<boolean> {
    try {
      await createAssetMut.mutateAsync(input);
      return true;
    } catch {
      return false;
    }
  }

  async function createModel(input: ModelCreateInput): Promise<boolean> {
    try {
      await createProfileMut.mutateAsync(input);
      return true;
    } catch {
      return false;
    }
  }

  async function createVersion(input: { label: string; note: string }): Promise<boolean> {
    try {
      await createVersionMut.mutateAsync(input);
      return true;
    } catch {
      return false;
    }
  }

  async function completeTask(input: { taskId: number; file?: File | null; url?: string | null }): Promise<boolean> {
    try {
      await completeTaskWithResultMut.mutateAsync(input);
      return true;
    } catch {
      return false;
    }
  }

  function promptForNode(node: CNode): string {
    return buildPromptPackage({
      node: { ...node, model: resolveModel(node, globalVideoLabel) },
      topic,
      projectAspect: aspect,
      features,
      styleLock,
    });
  }

  function updateNode(id: string, patch: Partial<CNode>, opts?: { coalesce?: string; silent?: boolean }) {
    const current = graphRef.current;
    patchGraph({ ...current, nodes: current.nodes.map((node) => (node.id === id ? { ...node, ...patch } : node)) }, opts);
  }

  function deleteSelectedNodes() {
    const ids = new Set(selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : []);
    if (ids.size === 0) return;
    const current = graphRef.current;
    patchGraph({
      nodes: current.nodes.filter((node) => !ids.has(node.id)),
      edges: current.edges.filter((edge) => !ids.has(edge.from) && !ids.has(edge.to)),
      viewport: current.viewport,
    });
    setSelectedIds([]);
    setSelectedId(null);
    setPendingFrom(null);
    setInspectorOpen(false);
    notify(`已删除 ${ids.size} 个节点（连线一并移除，记得保存画布）。`);
  }
  useEffect(() => {
    deleteRef.current = deleteSelectedNodes;
  });

  function deleteNode(id: string) {
    const current = graphRef.current;
    patchGraph({
      nodes: current.nodes.filter((node) => node.id !== id),
      edges: current.edges.filter((edge) => edge.from !== id && edge.to !== id),
      viewport: current.viewport,
    });
    setSelectedId(null);
    setSelectedIds((ids) => ids.filter((value) => value !== id));
    setPendingFrom(null);
    setInspectorOpen(false);
    notify("节点已删除（连线一并移除）。");
  }

  function deleteEdge(id: string) {
    const current = graphRef.current;
    patchGraph({ ...current, edges: current.edges.filter((edge) => edge.id !== id) });
    notify("连线已删除。");
  }

  function rerunNode(node: CNode) {
    if (activeId === null) {
      notify("先创建/保存项目，再重跑节点（任务需要归属项目）。");
      return;
    }
    const modelLabel = resolveModel(node, globalVideoLabel);
    createTaskMut.mutate({ node, modelLabel });
    updateNode(node.id, { status: "queued" }, { silent: true });
    setPanel("tasks");
    notify(`已为「${node.title}」创建重跑任务；去任务队列复制提示词包交给外部模型执行。`);
  }

  async function runPipeline() {
    if (running || graphRef.current.nodes.length === 0) return;
    if (activeId === null) {
      notify("先创建项目，再执行流水线（任务需要归属项目）。");
      return;
    }
    setRunning(true);
    pushHistory();
    const nodes = [...graphRef.current.nodes].sort((a, b) => a.x - b.x);
    patchGraph(
      {
        ...graphRef.current,
        nodes: graphRef.current.nodes.map((node) => ({ ...node, status: "queued" as const })),
      },
      { silent: true }
    );
    let failed = 0;
    for (const node of nodes) {
      try {
        await createTaskMut.mutateAsync({ node, modelLabel: resolveModel(node, globalVideoLabel) });
        patchGraph(
          {
            ...graphRef.current,
            nodes: graphRef.current.nodes.map((value) =>
              value.id === node.id ? { ...value, status: "done" as const } : value
            ),
          },
          { silent: true }
        );
      } catch {
        failed += 1;
        patchGraph(
          {
            ...graphRef.current,
            nodes: graphRef.current.nodes.map((value) =>
              value.id === node.id ? { ...value, status: "error" as const } : value
            ),
          },
          { silent: true }
        );
      }
    }
    setRunning(false);
    setPanel("tasks");
    notify(
      failed > 0
        ? `流水线已跑完：${nodes.length - failed} 个节点入队，${failed} 个失败。去任务队列查看。`
        : `全部 ${nodes.length} 个节点任务已进入队列；在任务队列逐个复制提示词包执行，产出回填资产库。`
    );
  }

  async function aiGenerate() {
    const source = topic.trim() || title.trim();
    if (source.length < 2) {
      notify("先在顶部填写视频主题（至少 2 个字），再点 AI 分镜。");
      return;
    }
    setAiBusy(true);
    notify("AI 正在生成脚本与分镜…");
    try {
      const plan = await api.generatePlan({ topic: source, style: "口播带货", durationSec: 30 });
      const base = templateGraph(source);
      const sceneText = plan.scenes
        .map((scene, index) => `镜头${index + 1}《${scene.title}》${scene.duration}s｜旁白：${scene.narration}｜画面：${scene.visual}`)
        .join("\n");
      const nodes = base.nodes.map((node) => {
        if (node.type === "idea") return { ...node, content: `${plan.title}｜钩子：${plan.hook}` };
        if (node.type === "script") return { ...node, content: plan.voiceText };
        if (node.type === "storyboard") return { ...node, content: sceneText };
        if (node.type === "voice") return { ...node, content: plan.voiceText.slice(0, 120) };
        if (node.type === "subtitle") return { ...node, content: plan.subtitleNotes };
        return node;
      });
      patchGraph({ ...base, nodes });
      setSelectedId(null);
      setSelectedIds([]);
      setInspectorOpen(false);
      notify(`AI 已生成《${plan.title}》，共 ${plan.scenes.length} 个分镜，已填入画布。`);
    } catch (error) {
      notify(`AI 生成失败：${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setAiBusy(false);
    }
  }

  async function copyText(text: string, message: string) {
    try {
      await navigator.clipboard.writeText(text);
      notify(message);
    } catch {
      notify("复制失败：浏览器未授权剪贴板，可展开任务手动复制。");
    }
  }

  function restoreVersion(version: VersionRow) {
    patchGraph(parseGraph(version.graphJson));
    setSelectedId(null);
    setSelectedIds([]);
    setInspectorOpen(false);
    setRestoredFrom(version.id);
    notify(`已回退到「${version.label}」（尚未保存；点保存写入，或再存一个新版本形成分支）。`);
  }

  function startLibResize(e: React.PointerEvent) {
    e.preventDefault();
    const startX = e.clientX;
    const startW = libW;
    const onMove = (event: PointerEvent) => setLibW(clamp(startW + (event.clientX - startX), 250, 430));
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  function startInspectorResize(e: React.PointerEvent) {
    e.preventDefault();
    const startX = e.clientX;
    const startW = inspW;
    const onMove = (event: PointerEvent) => setInspW(clamp(startW + (startX - event.clientX), 280, 520));
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  useEffect(() => {
    const isInteractive = (target: EventTarget | null) =>
      target instanceof HTMLElement && !!target.closest("input, textarea, select, [contenteditable]");
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (canvasMaxRef.current) {
          setCanvasMax(false);
          return;
        }
        if (pendingFromRef.current) {
          setPendingFrom(null);
          return;
        }
        if (inspectorOpenRef.current) {
          setInspectorOpen(false);
        }
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        saveRef.current();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && !isInteractive(event.target)) {
        const key = event.key.toLowerCase();
        if (key === "z") {
          event.preventDefault();
          if (event.shiftKey) redoRef.current();
          else undoRef.current();
          return;
        }
        if (key === "y") {
          event.preventDefault();
          redoRef.current();
          return;
        }
      }
      if (event.code === "Space") {
        if (isInteractive(event.target)) return;
        event.preventDefault();
        if (!event.repeat) setSpaceDown(true);
        return;
      }
      if ((event.key === "Backspace" || event.key === "Delete") && !isInteractive(event.target)) {
        event.preventDefault();
        deleteRef.current();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") setSpaceDown(false);
    };
    const onBlur = () => setSpaceDown(false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  const selected = graph.nodes.find((node) => node.id === selectedId) ?? null;
  const promptPreview = selected ? promptForNode(selected) : "";
  const canUndo = historyTick >= 0 && historyRef.current.past.length > 0;
  const canRedo = historyTick >= 0 && historyRef.current.future.length > 0;
  const doneCount = graph.nodes.filter((node) => node.status === "done").length;
  const counts: Partial<Record<PanelTab, number>> = {
    features: features.length,
    models: profiles.length,
    tasks: pendingTaskCount,
    versions: versions.length,
    assets: assets.length,
  };
  const completingTaskId = completeTaskWithResultMut.isPending
    ? completeTaskWithResultMut.variables?.taskId ?? null
    : null;

  function togglePanel(tab: PanelTab) {
    setPanel((current) => (current === tab ? null : tab));
    setInspectorOpen(false);
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      {!canvasMax ? (
        <TopBar
          activeId={activeId}
          title={title}
          topic={topic}
          aspect={aspect}
          dirty={dirty}
          saving={saveMut.isPending || createMut.isPending}
          projects={projects}
          canUndo={canUndo}
          canRedo={canRedo}
          running={running}
          doneCount={doneCount}
          totalCount={graph.nodes.length}
          aiBusy={aiBusy}
          onTitleChange={(next) => {
            setTitle(next);
            setDirty(true);
          }}
          onTopicChange={(next) => {
            setTopic(next);
            setDirty(true);
          }}
          onAspectChange={(next) => {
            setAspect(next);
            setDirty(true);
          }}
          onOpenProject={openProject}
          onDeleteProject={deleteProject}
          onNewProject={newProject}
          onSave={saveProject}
          onUndo={undo}
          onRedo={redo}
          onAiGenerate={() => void aiGenerate()}
          onRun={() => void runPipeline()}
          onOpenHelp={() => setShowHelp(true)}
          onToggleFocus={() => setCanvasMax(true)}
        />
      ) : null}

      <div className="relative flex min-h-0 flex-1">
        {!canvasMax ? (
          <LeftRail
            panel={panel}
            counts={counts}
            onTogglePanel={togglePanel}
            onOpenHelp={() => setShowHelp(true)}
            onToggleFocus={() => setCanvasMax(true)}
          />
        ) : null}

        {!canvasMax && panel ? (
          <LibraryPanel
            tab={panel}
            width={libW}
            count={counts[panel]}
            onClose={() => setPanel(null)}
            onResizeStart={startLibResize}
            onResizeReset={() => setLibW(304)}
          >
            {panel === "features" ? (
              <FeaturesPanel
                features={features}
                activeId={activeId}
                styleLock={styleLock}
                modelOptions={modelOptions}
                featureModel={featureModel}
                creating={createFeatureMut.isPending}
                updatingImage={updateFeatureMut.isPending}
                creatingTask={createFeatureImageTaskMut.isPending}
                onStyleLockChange={setStyleLock}
                onFeatureModelChange={setFeatureModel}
                onCreate={createFeature}
                onCreateTask={(feature, modelLabel) =>
                  createFeatureImageTaskMut.mutate({ feature, modelLabel })
                }
                onUpdateImage={updateFeatureImage}
                onDelete={(id) => deleteFeatureMut.mutate(id)}
              />
            ) : null}

            {panel === "threeView" ? (
              <GenerationPanel
                mode="character"
                projectId={activeId}
                profiles={profiles}
                onOpenModels={() => setPanel("models")}
                onNotice={notify}
              />
            ) : null}

            {panel === "sceneView" ? (
              <GenerationPanel
                mode="scene"
                projectId={activeId}
                profiles={profiles}
                onOpenModels={() => setPanel("models")}
                onNotice={notify}
              />
            ) : null}

            {panel === "models" ? (
              <ModelsPanel
                profiles={profiles}
                globalVideoModelId={settingsQ.data?.globalVideoModelId ?? null}
                creating={createProfileMut.isPending}
                settingKey={setModelKeyMut.isPending}
                onSetGlobal={(id) => setGlobalModelMut.mutate(id)}
                onDelete={(id) => deleteProfileMut.mutate(id)}
                onCreate={createModel}
                onSetKey={setModelKey}
              />
            ) : null}

            {panel === "tasks" ? (
              <TasksPanel
                tasks={tasks}
                features={features}
                activeId={activeId}
                expandedTask={expandedTask}
                completingTaskId={completingTaskId}
                onExpand={setExpandedTask}
                onCopy={(text, message) => void copyText(text, message)}
                onStatus={(id, status) => taskStatusMut.mutate({ id, status })}
                onDelete={(id) => deleteTaskMut.mutate(id)}
                onComplete={completeTask}
              />
            ) : null}

            {panel === "versions" ? (
              <VersionsPanel
                versions={versions}
                activeId={activeId}
                restoredFrom={restoredFrom}
                creating={createVersionMut.isPending}
                onCreate={createVersion}
                onRestore={restoreVersion}
                onDelete={(id) => deleteVersionMut.mutate(id)}
              />
            ) : null}

            {panel === "assets" ? (
              <AssetsPanel
                assets={assets}
                creating={createAssetMut.isPending}
                onCreate={createAsset}
                onDelete={(id) => deleteAssetMut.mutate(id)}
              />
            ) : null}

            {panel === "settings" ? (
              <SettingsPanel
                settings={(aiSettingsQ.data ?? null) as AiSettings | null}
                appInfo={(appInfoQ.data ?? null) as AppInfo | null}
                saving={saveAiSettingsMut.isPending}
                onSave={saveAiSettings}
                onOpenDataFolder={() => void window.aureel?.openDataFolder()}
              />
            ) : null}
          </LibraryPanel>
        ) : null}

        <CanvasWorkspace
          graph={graph}
          activeId={activeId}
          aspect={aspect}
          globalVideoLabel={globalVideoLabel}
          selectedId={selectedId}
          selectedIds={selectedIds}
          pendingFrom={pendingFrom}
          spaceDown={spaceDown}
          focusMode={canvasMax}
          canUndo={canUndo}
          canRedo={canRedo}
          onPatchGraph={patchGraph}
          onPushHistory={pushHistory}
          onSelect={setSelectedId}
          onSelectionChange={setSelectedIds}
          onPendingFromChange={setPendingFrom}
          onInspectChange={(open) => {
            setInspectorOpen(open);
            if (open && window.innerWidth < 640) setPanel(null);
          }}
          onDeleteSelected={deleteSelectedNodes}
          onUndo={undo}
          onRedo={redo}
          onNotice={notify}
          onExitFocus={() => setCanvasMax(false)}
        />

        {!canvasMax && inspectorOpen && selected ? (
          <Inspector
            selected={selected}
            graph={graph}
            aspect={aspect}
            globalVideoLabel={globalVideoLabel}
            modelOptions={modelOptions}
            promptPreview={promptPreview}
            width={inspW}
            rerunning={createTaskMut.isPending}
            onResizeStart={startInspectorResize}
            onResizeReset={() => setInspW(320)}
            onClose={() => {
              setInspectorOpen(false);
              setSelectedId(null);
              setSelectedIds([]);
            }}
            onUpdateNode={updateNode}
            onDeleteNode={deleteNode}
            onDeleteEdge={deleteEdge}
            onRerun={rerunNode}
            onCopyPrompt={() => {
              if (selected) void copyText(promptForNode(selected), "提示词包已复制（含特征池锁定项）。");
            }}
          />
        ) : null}
      </div>

      {!canvasMax ? (
        <MobileDock panel={panel} counts={counts} onTogglePanel={togglePanel} onOpenHelp={() => setShowHelp(true)} />
      ) : null}

      <Toast message={notice} onClose={() => setNotice("")} />
      <HelpModal open={showHelp} onClose={() => setShowHelp(false)} />
    </div>
  );
}
