import { copyFileSync, cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

const SCHEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    topic TEXT NOT NULL DEFAULT '',
    graph_json TEXT NOT NULL DEFAULT '{}',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    aspect_ratio TEXT NOT NULL DEFAULT '9:16'
  )`,
  `CREATE TABLE IF NOT EXISTS assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER,
    kind TEXT NOT NULL DEFAULT 'image',
    title TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'upload',
    blob_key TEXT,
    url TEXT,
    mime TEXT,
    node_id TEXT,
    note TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS features (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER,
    kind TEXT NOT NULL DEFAULT 'character',
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    prompt_text TEXT NOT NULL DEFAULT '',
    image_blob_key TEXT,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS model_profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    provider TEXT NOT NULL DEFAULT 'external',
    capability TEXT NOT NULL DEFAULT 'video',
    model_name TEXT NOT NULL DEFAULT '',
    endpoint TEXT NOT NULL DEFAULT '',
    api_key_encrypted TEXT,
    note TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS versions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    label TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    parent_id INTEGER,
    graph_json TEXT NOT NULL DEFAULT '{}',
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER,
    node_id TEXT NOT NULL DEFAULT '',
    node_title TEXT NOT NULL DEFAULT '',
    node_type TEXT NOT NULL DEFAULT '',
    prompt_package TEXT NOT NULL DEFAULT '',
    aspect TEXT NOT NULL DEFAULT '9:16',
    model_label TEXT NOT NULL DEFAULT 'Aureel 外部执行',
    status TEXT NOT NULL DEFAULT 'pending',
    result_asset_id INTEGER,
    target_feature_id INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
];

async function hasColumn(client: Client, table: string, column: string) {
  const result = await client.execute(`PRAGMA table_info(${table})`);
  return result.rows.some((row) => String((row as Record<string, unknown>).name) === column);
}

async function ensureSchema(client: Client) {
  for (const statement of SCHEMA_SQL) {
    await client.execute(statement);
  }
  if (!(await hasColumn(client, "projects", "aspect_ratio"))) {
    await client.execute("ALTER TABLE projects ADD COLUMN aspect_ratio TEXT NOT NULL DEFAULT '9:16'");
  }
  if (!(await hasColumn(client, "tasks", "target_feature_id"))) {
    await client.execute("ALTER TABLE tasks ADD COLUMN target_feature_id INTEGER");
  }
  if (!(await hasColumn(client, "model_profiles", "capability"))) {
    await client.execute("ALTER TABLE model_profiles ADD COLUMN capability TEXT NOT NULL DEFAULT 'video'");
  }
  if (!(await hasColumn(client, "model_profiles", "api_key_encrypted"))) {
    await client.execute("ALTER TABLE model_profiles ADD COLUMN api_key_encrypted TEXT");
  }
  await client.execute("CREATE INDEX IF NOT EXISTS idx_tasks_target_feature ON tasks(target_feature_id)");
}

function seedDatabase(dbPath: string, seedDir: string, blobRoot: string) {
  const seedDb = join(seedDir, "app.db");
  if (!existsSync(dbPath) && existsSync(seedDb)) {
    copyFileSync(seedDb, dbPath);
    for (const suffix of ["-wal", "-shm"]) {
      const source = `${seedDb}${suffix}`;
      if (existsSync(source)) copyFileSync(source, `${dbPath}${suffix}`);
    }
  }
  const seedBlobs = join(seedDir, "blobs");
  if (!existsSync(blobRoot) && existsSync(seedBlobs)) {
    cpSync(seedBlobs, blobRoot, { recursive: true });
  }
}

export type AppDatabase = LibSQLDatabase<typeof schema>;

export async function createDatabase(dbPath: string, seedDir: string, blobRoot: string) {
  mkdirSync(dirname(dbPath), { recursive: true });
  seedDatabase(dbPath, seedDir, blobRoot);
  const client = createClient({ url: `file:${dbPath.replaceAll("\\", "/")}` });
  await client.execute("PRAGMA journal_mode = WAL");
  await ensureSchema(client);
  const db = drizzle(client, { schema });
  return { client, db };
}
