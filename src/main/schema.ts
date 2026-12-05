import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const entries = sqliteTable("entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  text: text("text").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const projects = sqliteTable("projects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  topic: text("topic").notNull().default(""),
  aspectRatio: text("aspect_ratio").notNull().default("9:16"),
  graphJson: text("graph_json").notNull().default("{}"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

const ts = () =>
  integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date());

export const assets = sqliteTable("assets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: integer("project_id"),
  kind: text("kind").notNull().default("image"),
  title: text("title").notNull(),
  source: text("source").notNull().default("upload"),
  blobKey: text("blob_key"),
  url: text("url"),
  mime: text("mime"),
  nodeId: text("node_id"),
  note: text("note").notNull().default(""),
  createdAt: ts(),
});

export const features = sqliteTable("features", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: integer("project_id"),
  kind: text("kind").notNull().default("character"),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  promptText: text("prompt_text").notNull().default(""),
  imageBlobKey: text("image_blob_key"),
  createdAt: ts(),
});

export const modelProfiles = sqliteTable("model_profiles", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  provider: text("provider").notNull().default("external"),
  capability: text("capability").notNull().default("video"),
  modelName: text("model_name").notNull().default(""),
  endpoint: text("endpoint").notNull().default(""),
  apiKeyEncrypted: text("api_key_encrypted"),
  note: text("note").notNull().default(""),
  createdAt: ts(),
});

export const versions = sqliteTable("versions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: integer("project_id").notNull(),
  label: text("label").notNull(),
  note: text("note").notNull().default(""),
  parentId: integer("parent_id"),
  graphJson: text("graph_json").notNull().default("{}"),
  createdAt: ts(),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull().default(""),
});

export const tasks = sqliteTable("tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: integer("project_id"),
  nodeId: text("node_id").notNull().default(""),
  nodeTitle: text("node_title").notNull().default(""),
  nodeType: text("node_type").notNull().default(""),
  promptPackage: text("prompt_package").notNull().default(""),
  aspect: text("aspect").notNull().default("9:16"),
  modelLabel: text("model_label").notNull().default("Aureel 外部执行"),
  status: text("status").notNull().default("pending"),
  resultAssetId: integer("result_asset_id"),
  targetFeatureId: integer("target_feature_id"),
  createdAt: ts(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
