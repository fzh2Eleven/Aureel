import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createClient, type Client } from "@libsql/client";

const BLOB_SCHEMA = `CREATE TABLE IF NOT EXISTS blobs (
  key TEXT PRIMARY KEY NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  etag TEXT NOT NULL,
  visibility TEXT NOT NULL CHECK (visibility IN ('private', 'public')),
  created_at_ms INTEGER NOT NULL,
  updated_at_ms INTEGER NOT NULL,
  object_id TEXT
)`;

export type StoredBlob = {
  bytes: Uint8Array;
  mime: string;
};

export class LocalBlobStore {
  private readonly index: Client;

  constructor(private readonly root: string) {
    mkdirSync(root, { recursive: true });
    this.index = createClient({ url: `file:${join(root, "index.sqlite").replaceAll("\\", "/")}` });
  }

  async init() {
    await this.index.execute(BLOB_SCHEMA);
  }

  private objectPath(objectId: string) {
    return join(this.root, "objects", objectId.slice(0, 2), objectId);
  }

  async put(key: string, bytes: Uint8Array, options: { contentType: string }) {
    const objectId = createHash("sha256").update(Buffer.from(bytes)).digest("hex");
    const objectPath = this.objectPath(objectId);
    if (!existsSync(objectPath)) {
      mkdirSync(dirname(objectPath), { recursive: true });
      writeFileSync(objectPath, bytes);
    }
    const now = Date.now();
    await this.index.execute({
      sql: `INSERT INTO blobs
        (key, content_type, size_bytes, etag, visibility, created_at_ms, updated_at_ms, object_id)
        VALUES (?, ?, ?, ?, 'private', ?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET
          content_type = excluded.content_type,
          size_bytes = excluded.size_bytes,
          etag = excluded.etag,
          updated_at_ms = excluded.updated_at_ms,
          object_id = excluded.object_id`,
      args: [key, options.contentType, bytes.byteLength, objectId, now, now, objectId],
    });
    return objectId;
  }

  async getUrl(key: string) {
    const result = await this.index.execute({
      sql: "SELECT object_id FROM blobs WHERE key = ? LIMIT 1",
      args: [key],
    });
    if (!result.rows[0]) throw new Error(`Blob 不存在：${key}`);
    return `aureel://blob/${encodeURIComponent(key)}`;
  }

  async get(key: string): Promise<StoredBlob> {
    const result = await this.index.execute({
      sql: "SELECT content_type, object_id FROM blobs WHERE key = ? LIMIT 1",
      args: [key],
    });
    const row = result.rows[0] as Record<string, unknown> | undefined;
    if (!row?.object_id) throw new Error(`Blob 不存在：${key}`);
    const objectId = String(row.object_id);
    const path = this.objectPath(objectId);
    if (!existsSync(path)) throw new Error(`Blob 对象缺失：${objectId}`);
    return {
      bytes: readFileSync(path),
      mime: String(row.content_type || "application/octet-stream"),
    };
  }

  async delete(key: string) {
    const result = await this.index.execute({
      sql: "SELECT object_id FROM blobs WHERE key = ? LIMIT 1",
      args: [key],
    });
    const objectId = result.rows[0]?.object_id ? String(result.rows[0].object_id) : "";
    await this.index.execute({ sql: "DELETE FROM blobs WHERE key = ?", args: [key] });
    if (!objectId) return;
    const remaining = await this.index.execute({
      sql: "SELECT COUNT(*) AS count FROM blobs WHERE object_id = ?",
      args: [objectId],
    });
    if (Number(remaining.rows[0]?.count ?? 0) === 0) {
      const path = this.objectPath(objectId);
      if (existsSync(path)) unlinkSync(path);
    }
  }

  close() {
    this.index.close();
  }
}
