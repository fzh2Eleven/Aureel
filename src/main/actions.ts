import { defineAction, z, type ActionsModule } from "./define";
import { desc, eq } from "drizzle-orm";
import * as schema from "./schema";

/* ---------- shared shapes ---------- */
const projectShape = z.object({
  id: z.number(),
  title: z.string(),
  topic: z.string(),
  aspectRatio: z.string(),
  graphJson: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

function toProject(row: typeof schema.projects.$inferSelect) {
  return {
    id: row.id,
    title: row.title,
    topic: row.topic,
    aspectRatio: row.aspectRatio,
    graphJson: row.graphJson,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

const fileInput = z.object({
  dataBase64: z.string().max(20_000_000),
  mimeType: z.string().max(120),
  filename: z.string().max(200).default("file"),
});

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

const okResponse = z.object({ ok: z.literal(true) });

/* ---------- feature-image task helpers ---------- */
const MAX_RESULT_IMAGE_BYTES = 20_000_000;
const FEATURE_KIND_LABEL: Record<string, string> = {
  character: "角色",
  scene: "场景",
  product: "产品",
  tone: "色调",
  style: "风格",
};
const FEATURE_IMAGE_TEMPLATE: Record<string, string> = {
  character:
    "同一角色的三视图定妆拼图：左正面、中侧面、右背面同框，等比例全身站姿；同一套服装、发型、配饰、道具与配色，不得换脸/换冠/换袍色；中性浅灰纯色背景，均匀柔光，无文字、无边框、无水印、无多人。若项目画幅为竖屏，三视图横向排列在画面中部并适当留白；若为横屏，三视图等距铺满画面。",
  scene:
    "场景定妆图：广角或中景展示空间结构、主光方向、时间氛围、关键道具与材质；同一场景不得出现风格漂移；画面以环境为主，不出现主要人物；真实电影感，无文字、无水印、无多余装饰。",
  product:
    "产品多角度定妆图：同一产品的正面、45°侧面、背面（必要时补顶视）多格同框，等比例；同一配色、材质、logo 位置与包装细节；纯色棚拍背景，柔和均匀布光，轻微接触阴影；无文字、无水印、无多余道具。",
  tone:
    "色调参考板：同一主体的四格氛围示例，分别展示主光、阴影、高光与色彩倾向；统一后期风格与质感，作为后续镜头的调色参考；无文字、无水印。",
  style:
    "风格参考板：同一主体的四格示例，分别展示构图、光比、材质与后期质感；统一画风与色彩语言，作为后续镜头的风格参考；无文字、无水印。",
};

function safeFileName(name: string) {
  const cleaned = name.replace(/[^\w.\-]+/g, "_").slice(0, 120);
  return cleaned || "file";
}

function extForMime(mime: string | null | undefined) {
  const m = (mime ?? "").toLowerCase();
  if (m.includes("png")) return "png";
  if (m.includes("jpeg") || m.includes("jpg")) return "jpg";
  if (m.includes("webp")) return "webp";
  if (m.includes("gif")) return "gif";
  if (m.includes("avif")) return "avif";
  if (m.includes("svg")) return "svg";
  return "bin";
}

function isBlockedFetchHost(hostname: string) {
  const h = hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local")) return true;
  if (h === "::1" || h === "0.0.0.0") return true;
  if (h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80") || h.startsWith("::ffff:")) return true;
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) return true;
  const m = h.match(/^172\.(\d+)\./);
  return !!m && Number(m[1]) >= 16 && Number(m[1]) <= 31;
}

function assertFetchableImageUrl(raw: string) {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("产出链接格式不正确");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("只支持 http/https 产出链接");
  if (isBlockedFetchHost(url.hostname)) {
    throw new Error("出于安全考虑，不能从本机/内网地址拉取产出图，请改用「上传图片并回填」");
  }
  return url;
}

async function fetchImageBytes(raw: string): Promise<{ bytes: Uint8Array; mime: string; filename: string }> {
  const url = assertFetchableImageUrl(raw);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: { accept: "image/*,*/*;q=0.8" },
    });
    if (!res.ok) throw new Error(`拉取产出图失败：HTTP ${res.status}`);
    const finalUrl = new URL(res.url || url.href);
    if (isBlockedFetchHost(finalUrl.hostname)) {
      throw new Error("产出链接重定向到了本机/内网地址，已拒绝；请改用「上传图片并回填」");
    }
    const declared = Number(res.headers.get("content-length") ?? "0");
    if (declared > MAX_RESULT_IMAGE_BYTES) throw new Error("产出图超过 20MB，请压缩后上传");
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength === 0) throw new Error("产出图为空");
    if (bytes.byteLength > MAX_RESULT_IMAGE_BYTES) throw new Error("产出图超过 20MB，请压缩后上传");
    const mime = ((res.headers.get("content-type") ?? "").split(";")[0] ?? "").trim().toLowerCase();
    if (!mime.startsWith("image/")) throw new Error(`产出链接不是图片（${mime || "未知类型"}）`);
    if (mime.includes("svg")) throw new Error("不支持 SVG 产出图，请上传 PNG/JPG/WEBP");
    const last = url.pathname.split("/").pop() ?? "";
    const filename = (() => {
      try {
        return decodeURIComponent(last) || `result.${extForMime(mime)}`;
      } catch {
        return last || `result.${extForMime(mime)}`;
      }
    })();
    return { bytes, mime, filename };
  } finally {
    clearTimeout(timer);
  }
}

function featureImagePrompt(
  feature: typeof schema.features.$inferSelect,
  project: typeof schema.projects.$inferSelect | null,
  aspect: string,
  modelLabel: string
) {
  const kindLabel = FEATURE_KIND_LABEL[feature.kind] ?? feature.kind;
  const template = FEATURE_IMAGE_TEMPLATE[feature.kind] ?? FEATURE_IMAGE_TEMPLATE.style!;
  const lines = [
    `特征出图任务 · ${kindLabel}「${feature.name}」`,
    `项目：${project?.title ?? "（未归属项目）"}`,
    `项目主题：${project?.topic || "（未填写）"}`,
    `画幅：${aspect}`,
    `模型通道：${modelLabel}`,
    "",
    "输出模板：",
    template,
    "",
    "特征锁定（必须严格复用，不得改动）：",
    `- 类型：${kindLabel}`,
    `- 名称：${feature.name}`,
  ];
  if (feature.description) lines.push(`- 描述：${feature.description}`);
  if (feature.promptText) lines.push(`- 锁定描述：${feature.promptText}`);
  lines.push(`- 参考图：${feature.imageBlobKey ? "已挂载（见特征池）" : "未挂载（本任务产出回填后自动挂载）"}`);
  lines.push("");
  lines.push("执行与回填：用上述模型通道生成图片；完成后在任务队列上传产出图（或填写可访问的图片链接）回填，系统会自动把该图设为该特征的参考图并登记资产库。");
  lines.push("边界：本任务只在 Aureel 内组装提示词包和回填流程，不在本地直出图片；实际生成由外部模型按各自能力执行。");
  return lines.join("\n");
}

function referenceImagePrompt(
  kind: "character" | "scene",
  name: string,
  description: string,
  styleNotes: string
) {
  const template = FEATURE_IMAGE_TEMPLATE[kind]!;
  return [
    `为影视/短视频项目生成一张${kind === "character" ? "角色三视图" : "场景定妆图"}参考图。`,
    `名称：${name}`,
    `设定：${description || "按名称与通用影视质感合理补全"}`,
    `统一风格与限制：${styleNotes || "真实电影感，统一材质、光线和色彩语言"}`,
    "",
    "输出模板：",
    template,
    "",
    "防漂移要求：",
    "- 所有视角必须是同一角色/同一场景，不得换脸、换发型、换服装结构或改变空间布局。",
    "- 画面干净，无文字、无边框、无水印、无拼贴感。",
    "- 该图将作为后续生成的特征参考图，优先保证一致性而不是炫技。",
  ].join("\n");
}

export const Actions = {
  /* ================= projects ================= */
  listProjects: defineAction({
    description: "List all canvas projects, newest updated first.",
    request: z.object({ limit: z.number().int().positive().max(100).default(50) }),
    response: z.object({ projects: z.array(projectShape) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.projects).orderBy(desc(schema.projects.updatedAt)).limit(args.limit);
      return { projects: rows.map(toProject) };
    },
  }),

  createProject: defineAction({
    description: "Create a new infinite-canvas video project.",
    request: z.object({
      title: z.string().trim().min(1).max(80),
      topic: z.string().trim().max(200).default(""),
      aspectRatio: z.string().trim().max(20).default("9:16"),
      graphJson: z.string().max(200000).default("{}"),
    }),
    response: z.object({ project: projectShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const [row] = await db.insert(schema.projects).values({
        title: args.title,
        topic: args.topic,
        aspectRatio: args.aspectRatio,
        graphJson: args.graphJson,
        createdAt: now,
        updatedAt: now,
      }).returning();
      if (!row) throw new Error("创建失败");
      ctx.invalidateQueries();
      return { project: toProject(row) };
    },
  }),

  updateProject: defineAction({
    description: "Save canvas graph (nodes, edges, viewport) and project settings for a project.",
    request: z.object({
      id: z.number().int().positive(),
      title: z.string().trim().min(1).max(80).optional(),
      topic: z.string().trim().max(200).optional(),
      aspectRatio: z.string().trim().max(20).optional(),
      graphJson: z.string().max(300000),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.update(schema.projects).set({
        ...(args.title ? { title: args.title } : {}),
        ...(args.topic !== undefined ? { topic: args.topic } : {}),
        ...(args.aspectRatio !== undefined ? { aspectRatio: args.aspectRatio } : {}),
        graphJson: args.graphJson,
        updatedAt: new Date(),
      }).where(eq(schema.projects.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  deleteProject: defineAction({
    description: "Delete a canvas project.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.projects).where(eq(schema.projects.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  /* ================= assets （资产库） ================= */
  listAssets: defineAction({
    description: "List assets in the asset library, optionally for one project, newest first. Uploaded files resolve to playable blob URLs.",
    request: z.object({ projectId: z.number().int().positive().nullable().default(null), limit: z.number().int().positive().max(200).default(100) }),
    response: z.object({
      assets: z.array(z.object({
        id: z.number(), projectId: z.number().nullable(), kind: z.string(), title: z.string(),
        source: z.string(), url: z.string().nullable(), mime: z.string().nullable(),
        nodeId: z.string().nullable(), note: z.string(), created_at: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.assets).orderBy(desc(schema.assets.createdAt)).limit(args.limit);
      const filtered = args.projectId === null ? rows : rows.filter((r: any) => r.projectId === args.projectId || r.projectId === null);
      const out = [];
      for (const r of filtered) {
        let url: string | null = r.url;
        if (r.blobKey) { try { url = await ctx.blobs.getUrl(r.blobKey); } catch { url = r.url; } }
        out.push({
          id: r.id, projectId: r.projectId, kind: r.kind, title: r.title, source: r.source,
          url, mime: r.mime, nodeId: r.nodeId, note: r.note, created_at: r.createdAt.toISOString(),
        });
      }
      return { assets: out };
    },
  }),

  createAsset: defineAction({
    description: "Add an asset to the library: either an uploaded file (stored as an owned blob) or an external URL.",
    request: z.object({
      projectId: z.number().int().positive().nullable().default(null),
      kind: z.enum(["image", "video", "audio", "doc"]),
      title: z.string().trim().min(1).max(120),
      note: z.string().trim().max(300).default(""),
      nodeId: z.string().max(80).nullable().default(null),
      url: z.string().trim().max(2000).nullable().default(null),
      file: fileInput.nullable().default(null),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      let blobKey: string | null = null;
      let mime: string | null = null;
      if (args.file) {
        blobKey = `assets/${Date.now()}-${args.file.filename.replace(/[^\w.\-]+/g, "_")}`;
        await ctx.blobs.put(blobKey, base64ToBytes(args.file.dataBase64), { contentType: args.file.mimeType });
        mime = args.file.mimeType;
      }
      const [row] = await db.insert(schema.assets).values({
        projectId: args.projectId, kind: args.kind, title: args.title,
        source: args.file ? "upload" : "url", blobKey, url: args.url, mime,
        nodeId: args.nodeId, note: args.note, createdAt: new Date(),
      }).returning();
      if (!row) throw new Error("资产保存失败");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteAsset: defineAction({
    description: "Delete an asset from the library.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.assets).where(eq(schema.assets.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  /* ================= features （特征池 / 全局风格锁定） ================= */
  listFeatures: defineAction({
    description: "List feature-pool entries (characters, scenes, products, tones, styles) with resolved reference image URLs.",
    request: z.object({ projectId: z.number().int().positive().nullable().default(null), limit: z.number().int().positive().max(200).default(100) }),
    response: z.object({
      features: z.array(z.object({
        id: z.number(), projectId: z.number().nullable(), kind: z.string(), name: z.string(),
        description: z.string(), promptText: z.string(), imageUrl: z.string().nullable(), created_at: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.features).orderBy(desc(schema.features.createdAt)).limit(args.limit);
      const filtered = args.projectId === null ? rows : rows.filter((r: any) => r.projectId === args.projectId || r.projectId === null);
      const out = [];
      for (const r of filtered) {
        let imageUrl: string | null = null;
        if (r.imageBlobKey) { try { imageUrl = await ctx.blobs.getUrl(r.imageBlobKey); } catch { imageUrl = null; } }
        out.push({
          id: r.id, projectId: r.projectId, kind: r.kind, name: r.name, description: r.description,
          promptText: r.promptText, imageUrl, created_at: r.createdAt.toISOString(),
        });
      }
      return { features: out };
    },
  }),

  createFeature: defineAction({
    description: "Register a feature-pool entry (character three-view, scene, product, tone or style) with an optional reference image upload, for global style locking.",
    request: z.object({
      projectId: z.number().int().positive().nullable().default(null),
      kind: z.enum(["character", "scene", "product", "tone", "style"]),
      name: z.string().trim().min(1).max(80),
      description: z.string().trim().max(500).default(""),
      promptText: z.string().trim().max(1500).default(""),
      file: fileInput.nullable().default(null),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      let imageBlobKey: string | null = null;
      if (args.file) {
        imageBlobKey = `features/${Date.now()}-${args.file.filename.replace(/[^\w.\-]+/g, "_")}`;
        await ctx.blobs.put(imageBlobKey, base64ToBytes(args.file.dataBase64), { contentType: args.file.mimeType });
      }
      const [row] = await db.insert(schema.features).values({
        projectId: args.projectId, kind: args.kind, name: args.name,
        description: args.description, promptText: args.promptText,
        imageBlobKey, createdAt: new Date(),
      }).returning();
      if (!row) throw new Error("特征保存失败");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  updateFeature: defineAction({
    description: "Update an existing feature-pool entry: edit its name/description/lock text and/or attach or replace its reference image (uploaded file stored as an owned blob). When expectedName is given, the write only proceeds if the stored entry's name matches it.",
    request: z.object({
      id: z.number().int().positive(),
      expectedName: z.string().trim().max(80).optional(),
      name: z.string().trim().min(1).max(80).optional(),
      description: z.string().trim().max(500).optional(),
      promptText: z.string().trim().max(1500).optional(),
      file: fileInput.nullable().default(null),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.features).where(eq(schema.features.id, args.id)).limit(1);
      const row = rows[0];
      if (!row) throw new Error("特征不存在");
      if (args.expectedName !== undefined && row.name !== args.expectedName) {
        throw new Error(`特征名称不匹配：期望「${args.expectedName}」，实际为「${row.name}」，已取消写入`);
      }
      let imageBlobKey: string | null = null;
      if (args.file) {
        imageBlobKey = `features/${Date.now()}-${args.file.filename.replace(/[^\w.\-]+/g, "_")}`;
        await ctx.blobs.put(imageBlobKey, base64ToBytes(args.file.dataBase64), { contentType: args.file.mimeType });
      }
      await db.update(schema.features).set({
        ...(args.name !== undefined ? { name: args.name } : {}),
        ...(args.description !== undefined ? { description: args.description } : {}),
        ...(args.promptText !== undefined ? { promptText: args.promptText } : {}),
        ...(imageBlobKey ? { imageBlobKey } : {}),
      }).where(eq(schema.features.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  deleteFeature: defineAction({
    description: "Remove a feature-pool entry.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.features).where(eq(schema.features.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  /* ================= model profiles （多模型混搭） ================= */
  listModelProfiles: defineAction({
    description: "List user-configured external model profiles, including capability and whether an encrypted API key is stored. The key is never returned.",
    request: z.object({ limit: z.number().int().positive().max(100).default(50) }),
    response: z.object({
      profiles: z.array(z.object({
        id: z.number(), name: z.string(), provider: z.string(), modelName: z.string(),
        capability: z.string(), endpoint: z.string(), hasApiKey: z.boolean(),
        note: z.string(), created_at: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.modelProfiles).orderBy(desc(schema.modelProfiles.createdAt)).limit(args.limit);
      return {
        profiles: rows.map((r: any) => ({
          id: r.id, name: r.name, provider: r.provider, modelName: r.modelName,
          capability: r.capability, endpoint: r.endpoint, hasApiKey: Boolean(r.apiKeyEncrypted),
          note: r.note, created_at: r.createdAt.toISOString(),
        })),
      };
    },
  }),

  createModelProfile: defineAction({
    description: "Register an external model profile for routing or direct image generation. An optional API key is encrypted with the operating system credential store.",
    request: z.object({
      name: z.string().trim().min(1).max(80),
      provider: z.string().trim().max(60).default("external"),
      capability: z.enum(["image", "video", "text", "audio", "multimodal"]).default("image"),
      modelName: z.string().trim().max(120).default(""),
      endpoint: z.string().trim().max(500).default(""),
      apiKey: z.string().max(20000).default(""),
      note: z.string().trim().max(300).default(""),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const apiKeyEncrypted = args.apiKey.trim() ? ctx.inference.encryptSecret(args.apiKey.trim()) : null;
      const [row] = await db.insert(schema.modelProfiles).values({
        name: args.name, provider: args.provider, capability: args.capability,
        modelName: args.modelName, endpoint: args.endpoint, apiKeyEncrypted,
        note: args.note, createdAt: new Date(),
      }).returning();
      if (!row) throw new Error("模型保存失败");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  setModelApiKey: defineAction({
    description: "Attach or clear the encrypted API key for one external model profile.",
    request: z.object({
      id: z.number().int().positive(),
      apiKey: z.string().max(20000).default(""),
      clear: z.boolean().default(false),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.modelProfiles).where(eq(schema.modelProfiles.id, args.id)).limit(1);
      if (!rows[0]) throw new Error("模型档案不存在");
      const apiKeyEncrypted = args.clear
        ? null
        : args.apiKey.trim()
          ? ctx.inference.encryptSecret(args.apiKey.trim())
          : rows[0].apiKeyEncrypted;
      await db.update(schema.modelProfiles).set({ apiKeyEncrypted }).where(eq(schema.modelProfiles.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  deleteModelProfile: defineAction({
    description: "Delete a model profile.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.modelProfiles).where(eq(schema.modelProfiles.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  /* ================= global settings （全局外部模型） ================= */
  getSettings: defineAction({
    description: "Read global workspace settings, including the single global external video model profile id (null when none is set).",
    request: z.object({}),
    response: z.object({ globalVideoModelId: z.number().nullable() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.settings).where(eq(schema.settings.key, "global_video_model_id"));
      const raw = rows[0]?.value ?? "";
      const id = raw ? Number(raw) : NaN;
      return { globalVideoModelId: Number.isFinite(id) && id > 0 ? id : null };
    },
  }),

  setGlobalVideoModel: defineAction({
    description: "Set (or clear, with null) the one global external video model profile that all video-generation nodes use by default unless a node overrides it.",
    request: z.object({ profileId: z.number().int().positive().nullable() }),
    response: okResponse,
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      const value = args.profileId === null ? "" : String(args.profileId);
      await db.insert(schema.settings).values({ key: "global_video_model_id", value })
        .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  /* ================= versions （版本树） ================= */
  listVersions: defineAction({
    description: "List saved canvas snapshots (version tree) for a project, newest first.",
    request: z.object({ projectId: z.number().int().positive(), limit: z.number().int().positive().max(100).default(50) }),
    response: z.object({
      versions: z.array(z.object({
        id: z.number(), projectId: z.number(), label: z.string(), note: z.string(),
        parentId: z.number().nullable(), graphJson: z.string(), created_at: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.versions)
        .where(eq(schema.versions.projectId, args.projectId))
        .orderBy(desc(schema.versions.createdAt)).limit(args.limit);
      return {
        versions: rows.map((r: any) => ({
          id: r.id, projectId: r.projectId, label: r.label, note: r.note,
          parentId: r.parentId, graphJson: r.graphJson, created_at: r.createdAt.toISOString(),
        })),
      };
    },
  }),

  createVersion: defineAction({
    description: "Snapshot the current canvas graph as a named version that can be restored later.",
    request: z.object({
      projectId: z.number().int().positive(),
      label: z.string().trim().min(1).max(80),
      note: z.string().trim().max(300).default(""),
      parentId: z.number().int().positive().nullable().default(null),
      graphJson: z.string().max(300000),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db.insert(schema.versions).values({
        projectId: args.projectId, label: args.label, note: args.note,
        parentId: args.parentId, graphJson: args.graphJson, createdAt: new Date(),
      }).returning();
      if (!row) throw new Error("版本保存失败");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteVersion: defineAction({
    description: "Delete a saved version snapshot.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.versions).where(eq(schema.versions.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  /* ================= generation tasks （生成任务队列 / 局部重渲染） ================= */
  listTasks: defineAction({
    description: "List generation tasks in the queue (per-node run / rerun jobs with full prompt packages), newest first.",
    request: z.object({ projectId: z.number().int().positive().nullable().default(null), limit: z.number().int().positive().max(200).default(100) }),
    response: z.object({
      tasks: z.array(z.object({
        id: z.number(), projectId: z.number().nullable(), nodeId: z.string(), nodeTitle: z.string(),
        nodeType: z.string(), promptPackage: z.string(), aspect: z.string(), modelLabel: z.string(),
        status: z.string(), resultAssetId: z.number().nullable(), targetFeatureId: z.number().nullable(),
        created_at: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.tasks).orderBy(desc(schema.tasks.createdAt)).limit(args.limit);
      const filtered = args.projectId === null ? rows : rows.filter((r: any) => r.projectId === args.projectId);
      return {
        tasks: filtered.map((r: any) => ({
          id: r.id, projectId: r.projectId, nodeId: r.nodeId, nodeTitle: r.nodeTitle, nodeType: r.nodeType,
          promptPackage: r.promptPackage, aspect: r.aspect, modelLabel: r.modelLabel, status: r.status,
          resultAssetId: r.resultAssetId, targetFeatureId: r.targetFeatureId, created_at: r.createdAt.toISOString(),
        })),
      };
    },
  }),

  createTask: defineAction({
    description: "Queue a generation task for one node (single-node run or rerun) with its assembled prompt package, aspect ratio and model routing.",
    request: z.object({
      projectId: z.number().int().positive().nullable().default(null),
      nodeId: z.string().max(80).default(""),
      nodeTitle: z.string().trim().max(120).default(""),
      nodeType: z.string().max(40).default(""),
      promptPackage: z.string().max(20000),
      aspect: z.string().trim().max(20).default("9:16"),
      modelLabel: z.string().trim().max(160).default("Aureel 外部执行"),
      targetFeatureId: z.number().int().positive().nullable().default(null),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const [row] = await db.insert(schema.tasks).values({
        projectId: args.projectId, nodeId: args.nodeId, nodeTitle: args.nodeTitle, nodeType: args.nodeType,
        promptPackage: args.promptPackage, aspect: args.aspect, modelLabel: args.modelLabel,
        status: "pending", targetFeatureId: args.targetFeatureId, createdAt: now, updatedAt: now,
      }).returning();
      if (!row) throw new Error("任务创建失败");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  createFeatureImageTask: defineAction({
    description:
      "Create a traceable image-generation task for one feature (character three-view, scene lock or product multi-angle) with the project aspect, that feature's lock text and the chosen model route. Execution happens outside the space; completing the task can attach the result as the feature's reference image.",
    request: z.object({
      featureId: z.number().int().positive(),
      projectId: z.number().int().positive().nullable().default(null),
      aspect: z.string().trim().max(20).optional(),
      modelLabel: z.string().trim().max(160).default("Aureel 外部执行"),
    }),
    response: z.object({
      id: z.number(),
      featureId: z.number(),
      featureName: z.string(),
      featureKind: z.string(),
      aspect: z.string(),
      modelLabel: z.string(),
      promptPackage: z.string(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const featureRows = await db.select().from(schema.features).where(eq(schema.features.id, args.featureId)).limit(1);
      const feature = featureRows[0];
      if (!feature) throw new Error("特征不存在");
      let project: typeof schema.projects.$inferSelect | null = null;
      if (args.projectId !== null) {
        const projectRows = await db.select().from(schema.projects).where(eq(schema.projects.id, args.projectId)).limit(1);
        project = projectRows[0] ?? null;
      }
      const aspect = args.aspect?.trim() || project?.aspectRatio || "9:16";
      const modelLabel = args.modelLabel.trim() || "Aureel 外部执行";
      const promptPackage = featureImagePrompt(feature, project, aspect, modelLabel);
      const now = new Date();
      const [row] = await db.insert(schema.tasks).values({
        projectId: args.projectId,
        nodeId: `feature:${feature.id}`,
        nodeTitle: `特征出图 · ${feature.name}`,
        nodeType: "image",
        promptPackage,
        aspect,
        modelLabel,
        status: "pending",
        targetFeatureId: feature.id,
        createdAt: now,
        updatedAt: now,
      }).returning();
      if (!row) throw new Error("特征出图任务创建失败");
      ctx.invalidateQueries();
      return {
        id: row.id,
        featureId: feature.id,
        featureName: feature.name,
        featureKind: feature.kind,
        aspect,
        modelLabel,
        promptPackage,
      };
    },
  }),

  updateTaskStatus: defineAction({
    description: "Update a generation task's status, optionally linking the asset produced for it.",
    request: z.object({
      id: z.number().int().positive(),
      status: z.enum(["pending", "done", "failed"]),
      resultAssetId: z.number().int().positive().nullable().default(null),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.update(schema.tasks).set({
        status: args.status,
        ...(args.resultAssetId !== null ? { resultAssetId: args.resultAssetId } : {}),
        updatedAt: new Date(),
      }).where(eq(schema.tasks.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  completeTaskWithResult: defineAction({
    description:
      "Backfill a generation task from an uploaded file or a public image URL: create the asset, mark the task done, and when the task targets a feature automatically attach the result as that feature's reference image.",
    request: z.object({
      id: z.number().int().positive(),
      resultUrl: z.string().trim().max(2000).nullable().default(null),
      file: fileInput.nullable().default(null),
      title: z.string().trim().max(120).optional(),
    }),
    response: z.object({
      ok: z.literal(true),
      assetId: z.number(),
      featureId: z.number().nullable(),
      featureImageUpdated: z.boolean(),
      warning: z.string().nullable(),
    }),
    async handler(ctx, args): Promise<{
      ok: true;
      assetId: number;
      featureId: number | null;
      featureImageUpdated: boolean;
      warning: string | null;
    }> {
      const db = ctx.db<typeof schema>();
      const taskRows = await db.select().from(schema.tasks).where(eq(schema.tasks.id, args.id)).limit(1);
      const task = taskRows[0];
      if (!task) throw new Error("任务不存在");

      const isFeatureTask = task.targetFeatureId !== null;
      const assetKind =
        task.nodeType === "video" ? "video" :
        task.nodeType === "voice" || task.nodeType === "music" ? "audio" :
        task.nodeType === "image" ? "image" : "doc";
      const assetTitle = args.title?.trim() || `${task.nodeTitle || "节点"} 产出`;

      /* URL-only backfill for ordinary tasks keeps the existing lightweight behavior. */
      if (!isFeatureTask && !args.file && args.resultUrl) {
        const [asset] = await db.insert(schema.assets).values({
          projectId: task.projectId,
          kind: assetKind,
          title: assetTitle,
          source: "url",
          blobKey: null,
          url: args.resultUrl,
          mime: null,
          nodeId: task.nodeId,
          note: `任务 #${task.id}`,
          createdAt: new Date(),
        }).returning();
        if (!asset) throw new Error("产出资产保存失败");
        await db.update(schema.tasks).set({
          status: "done",
          resultAssetId: asset.id,
          updatedAt: new Date(),
        }).where(eq(schema.tasks.id, task.id));
        ctx.invalidateQueries();
        return { ok: true as const, assetId: asset.id, featureId: null, featureImageUpdated: false, warning: null };
      }

      let bytes: Uint8Array;
      let mime: string;
      let filename: string;
      let sourceUrl: string | null = null;
      if (args.file) {
        bytes = base64ToBytes(args.file.dataBase64);
        if (bytes.byteLength === 0) throw new Error("上传文件为空");
        if (bytes.byteLength > MAX_RESULT_IMAGE_BYTES) throw new Error("文件超过 20MB，请压缩后上传");
        mime = args.file.mimeType || "application/octet-stream";
        filename = args.file.filename || "result";
        if (isFeatureTask && !mime.toLowerCase().startsWith("image/")) {
          throw new Error("特征参考图必须是图片文件（PNG/JPG/WEBP/AVIF）");
        }
      } else if (args.resultUrl) {
        sourceUrl = args.resultUrl;
        const fetched = await fetchImageBytes(args.resultUrl);
        bytes = fetched.bytes;
        mime = fetched.mime;
        filename = fetched.filename;
      } else {
        throw new Error("请上传产出文件或填写产出链接");
      }

      const ext = extForMime(mime);
      const storedName = safeFileName(/\.\w{1,6}$/.test(filename) ? filename : `${filename}.${ext}`);
      const blobKey = `assets/${Date.now()}-${storedName}`;
      await ctx.blobs.put(blobKey, bytes, { contentType: mime });
      const [asset] = await db.insert(schema.assets).values({
        projectId: task.projectId,
        kind: assetKind,
        title: assetTitle,
        source: "upload",
        blobKey,
        url: null,
        mime,
        nodeId: task.nodeId,
        note: `任务 #${task.id}${sourceUrl ? ` · 来源 ${sourceUrl}` : ""}`.slice(0, 300),
        createdAt: new Date(),
      }).returning();
      if (!asset) throw new Error("产出资产保存失败");

      let featureImageUpdated = false;
      let warning: string | null = null;
      if (task.targetFeatureId !== null) {
        const featureRows = await db.select().from(schema.features).where(eq(schema.features.id, task.targetFeatureId)).limit(1);
        const feature = featureRows[0];
        if (!feature) {
          warning = `原特征 #${task.targetFeatureId} 已不存在，产出只登记了资产`;
        } else {
          await db.update(schema.features).set({ imageBlobKey: blobKey }).where(eq(schema.features.id, feature.id));
          featureImageUpdated = true;
        }
      }

      await db.update(schema.tasks).set({
        status: "done",
        resultAssetId: asset.id,
        updatedAt: new Date(),
      }).where(eq(schema.tasks.id, task.id));
      ctx.invalidateQueries();
      return {
        ok: true as const,
        assetId: asset.id,
        featureId: task.targetFeatureId,
        featureImageUpdated,
        warning,
      };
    },
  }),

  deleteTask: defineAction({
    description: "Delete a generation task from the queue.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.tasks).where(eq(schema.tasks.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  /* ================= reference-image generation ================= */
  generateReferenceImage: defineAction({
    description: "Generate a character three-view or scene reference image with an OpenAI-compatible image model, store it as a temporary blob, and return a preview for explicit accept/discard.",
    request: z.object({
      kind: z.enum(["character", "scene"]),
      projectId: z.number().int().positive().nullable().default(null),
      name: z.string().trim().min(1).max(80),
      description: z.string().trim().max(500).default(""),
      styleNotes: z.string().trim().max(800).default(""),
      modelProfileId: z.number().int().positive(),
      size: z.string().trim().max(20).default("1024x1024"),
    }),
    response: z.object({
      blobKey: z.string(),
      url: z.string(),
      mime: z.string(),
      promptText: z.string(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.modelProfiles)
        .where(eq(schema.modelProfiles.id, args.modelProfileId)).limit(1);
      const profile = rows[0];
      if (!profile) throw new Error("图像模型档案不存在");
      if (profile.capability !== "image" && profile.capability !== "multimodal") {
        throw new Error("所选模型不具备图像能力，请在「模型」中注册图像或综合模型");
      }
      if (!profile.modelName.trim()) throw new Error("该模型档案缺少模型 ID");
      if (!profile.apiKeyEncrypted) throw new Error("该模型档案尚未保存 API Key");
      const apiKey = ctx.inference.decryptSecret(profile.apiKeyEncrypted);
      if (!apiKey) throw new Error("API Key 解密失败，请在「模型」中重新配置");

      const promptText = referenceImagePrompt(args.kind, args.name, args.description, args.styleNotes);
      const generated = await ctx.inference.generateImage({
        prompt: promptText,
        baseUrl: profile.endpoint.trim() || "https://api.openai.com/v1",
        model: profile.modelName.trim(),
        apiKey,
        size: args.size,
      });
      const ext = generated.mime.includes("jpeg") ? "jpg" : generated.mime.includes("webp") ? "webp" : "png";
      const blobKey = `generated/${args.kind}-${Date.now()}-${safeFileName(args.name)}.${ext}`;
      await ctx.blobs.put(blobKey, generated.bytes, { contentType: generated.mime });
      const url = await ctx.blobs.getUrl(blobKey);
      return { blobKey, url, mime: generated.mime, promptText };
    },
  }),

  commitGeneratedImage: defineAction({
    description: "Accept a generated reference image and optionally create a feature-pool entry and/or an asset-library entry. Unaccepted temporary blobs remain discardable.",
    request: z.object({
      blobKey: z.string().trim().min(1).max(500),
      kind: z.enum(["character", "scene"]),
      projectId: z.number().int().positive().nullable().default(null),
      name: z.string().trim().min(1).max(80),
      description: z.string().trim().max(500).default(""),
      promptText: z.string().trim().max(2000).default(""),
      target: z.enum(["feature", "asset", "both"]),
    }),
    response: z.object({
      featureId: z.number().nullable(),
      assetId: z.number().nullable(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const blob = await ctx.blobs.get(args.blobKey);
      if (!blob.mime.startsWith("image/")) throw new Error("只能接受图片类型的生成结果");
      let featureId: number | null = null;
      let assetId: number | null = null;
      if (args.target === "feature" || args.target === "both") {
        const [feature] = await db.insert(schema.features).values({
          projectId: args.projectId,
          kind: args.kind,
          name: args.name,
          description: args.description,
          promptText: args.promptText,
          imageBlobKey: args.blobKey,
          createdAt: new Date(),
        }).returning();
        if (!feature) throw new Error("特征保存失败");
        featureId = feature.id;
      }
      if (args.target === "asset" || args.target === "both") {
        const [asset] = await db.insert(schema.assets).values({
          projectId: args.projectId,
          kind: "image",
          title: args.name,
          source: "generated",
          blobKey: args.blobKey,
          url: null,
          mime: blob.mime,
          nodeId: null,
          note: `AI 生成${args.kind === "character" ? "角色三视图" : "场景定妆图"}`,
          createdAt: new Date(),
        }).returning();
        if (!asset) throw new Error("资产保存失败");
        assetId = asset.id;
      }
      ctx.invalidateQueries();
      return { featureId, assetId };
    },
  }),

  discardGeneratedImage: defineAction({
    description: "Discard a temporary generated image blob that the user chose not to add to the feature pool or asset library.",
    request: z.object({ blobKey: z.string().trim().min(1).max(500) }),
    response: okResponse,
    async handler(ctx, args): Promise<{ ok: true }> {
      if (!args.blobKey.startsWith("generated/")) throw new Error("只能废弃临时生成图");
      await ctx.blobs.delete(args.blobKey);
      return { ok: true as const };
    },
  }),

  /* ================= desktop AI settings ================= */
  getAiSettings: defineAction({
    description: "Read the desktop AI connection settings. The API key itself is never returned.",
    request: z.object({}),
    response: z.object({
      baseUrl: z.string(),
      model: z.string(),
      hasApiKey: z.boolean(),
      keySource: z.enum(["stored", "environment", "none"]),
      encryptionAvailable: z.boolean(),
      configPath: z.string(),
    }),
    async handler(ctx) {
      return ctx.inference.getSettings();
    },
  }),

  saveAiSettings: defineAction({
    description: "Save an OpenAI-compatible endpoint and model for local AI storyboard generation. The API key is encrypted with the operating system credential store.",
    request: z.object({
      baseUrl: z.string().trim().max(500).default(""),
      model: z.string().trim().max(160).default(""),
      apiKey: z.string().max(20000).default(""),
      clearApiKey: z.boolean().default(false),
    }),
    response: z.object({
      baseUrl: z.string(),
      model: z.string(),
      hasApiKey: z.boolean(),
      keySource: z.enum(["stored", "environment", "none"]),
      encryptionAvailable: z.boolean(),
      configPath: z.string(),
    }),
    async handler(ctx, args) {
      const saved = ctx.inference.saveSettings(args);
      ctx.invalidateQueries();
      return saved;
    },
  }),

  /* ================= AI plan ================= */
  generatePlan: defineAction({
    description: "Use AI to generate a video script and storyboard breakdown from a topic, to populate canvas nodes.",
    request: z.object({
      topic: z.string().trim().min(2).max(200),
      style: z.string().trim().max(60).default("口播带货"),
      durationSec: z.number().int().min(10).max(180).default(30),
    }),
    response: z.object({
      title: z.string(),
      hook: z.string(),
      scenes: z.array(z.object({
        title: z.string(),
        narration: z.string(),
        visual: z.string(),
        duration: z.number(),
      })),
      voiceText: z.string(),
      subtitleNotes: z.string(),
    }),
    async handler(ctx, args) {
      const outSchema = z.object({
        title: z.string().describe("视频标题，12字以内"),
        hook: z.string().describe("前3秒钩子文案"),
        scenes: z.array(z.object({
          title: z.string(),
          narration: z.string(),
          visual: z.string(),
          duration: z.number(),
        })).min(3).max(6),
        voiceText: z.string().describe("完整口播稿，拼合所有分镜旁白"),
        subtitleNotes: z.string().describe("字幕样式建议"),
      });
      const result = await ctx.inference.complete(
        `你是一位短视频编导。围绕主题「${args.topic}」，风格「${args.style}」，总时长约 ${args.durationSec} 秒，创作一个自动化生成视频的完整方案。要求：故事/信息完整，没看过背景的人也能看懂；分镜之间有逻辑衔接；visual 描述要具体到画面主体、动作、镜头。`,
        { schema: outSchema }
      );
      return result;
    },
  }),
} satisfies ActionsModule;
