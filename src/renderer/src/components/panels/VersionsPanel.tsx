import { useState } from "react";
import type { VersionRow } from "../../lib/canvas";
import { FIELDS } from "../../lib/fields";
import { formatDateTime } from "../../lib/format";
import { Icon } from "../Icons";
import { Badge, Button, EmptyState, Spinner } from "../ui";

export function VersionsPanel({
  versions,
  activeId,
  restoredFrom,
  creating,
  onCreate,
  onRestore,
  onDelete,
}: {
  versions: VersionRow[];
  activeId: number | null;
  restoredFrom: number | null;
  creating: boolean;
  onCreate: (input: { label: string; note: string }) => Promise<boolean>;
  onRestore: (version: VersionRow) => void;
  onDelete: (id: number) => void;
}) {
  const [label, setLabel] = useState("");
  const [note, setNote] = useState("");

  async function submit() {
    if (creating) return;
    const ok = await onCreate({ label: label.trim(), note: note.trim() });
    if (!ok) return;
    setLabel("");
    setNote("");
  }

  if (activeId === null) {
    return (
      <EmptyState
        icon="history"
        title="先创建项目"
        hint="版本树按项目保存；创建项目后可以把当前画布快照留档。"
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="space-y-2 rounded-[12px] border border-[var(--line)] bg-[var(--panel-2)] p-2.5">
        <div className="flex items-center gap-1.5">
          <span className="grid h-7 w-7 place-items-center rounded-[8px] bg-[var(--accent-soft)] text-[#ff9b6d]">
            <Icon name="save" size={14} />
          </span>
          <p className="text-[12px] font-semibold text-[var(--text)]">保存当前画布为版本</p>
        </div>
        <input
          {...FIELDS.createVersion.label}
          aria-label="版本名称"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={`版本名（默认：版本 ${versions.length + 1}）`}
          className="w-full rounded-[9px] border border-[var(--line)] bg-[var(--panel)] px-2.5 py-2 text-[12px] outline-none placeholder:text-[var(--text-3)] focus:border-[var(--accent)]"
        />
        <input
          {...FIELDS.createVersion.note}
          aria-label="版本备注"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="备注：这版改了什么"
          className="w-full rounded-[9px] border border-[var(--line)] bg-[var(--panel)] px-2.5 py-2 text-[12px] outline-none placeholder:text-[var(--text-3)] focus:border-[var(--accent)]"
        />
        <Button variant="teal" size="sm" className="w-full" disabled={creating} onClick={() => void submit()}>
          {creating ? <Spinner size={12} /> : <Icon name="plus" size={12} />}
          存为新版本
        </Button>
      </div>

      {versions.length === 0 ? (
        <EmptyState
          icon="history"
          title="还没有版本快照"
          hint="回退到任意版本后继续编辑再存，就会形成分支。"
        />
      ) : (
        <div className="relative space-y-2 pl-4">
          <span className="absolute bottom-2 left-[5px] top-2 w-px bg-[var(--line)]" />
          {versions.map((version) => {
            const restored = restoredFrom === version.id;
            return (
              <article
                key={version.id}
                className={`relative rounded-[11px] border p-2.5 ${
                  restored
                    ? "border-[rgba(255,92,26,.4)] bg-[var(--accent-soft)]"
                    : "border-[var(--line)] bg-[var(--panel-2)]"
                }`}
              >
                <span
                  className={`absolute -left-[16px] top-4 h-2.5 w-2.5 rounded-full border-2 ${
                    restored
                      ? "border-[var(--accent)] bg-[var(--panel)]"
                      : "border-[var(--line-strong)] bg-[var(--panel)]"
                  }`}
                />
                <div className="flex items-start gap-1.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-[12px] font-semibold text-[var(--text)]">{version.label}</span>
                      {restored ? <Badge tone="accent">本次回退</Badge> : null}
                      {version.parentId !== null ? <Badge tone="neutral">分支 #{version.parentId}</Badge> : null}
                    </div>
                    {version.note ? (
                      <p className="mt-0.5 line-clamp-2 text-[10.5px] leading-4 text-[var(--text-3)]">{version.note}</p>
                    ) : null}
                    <p className="mt-1 text-[9.5px] tabular-nums text-[var(--text-3)]">
                      {formatDateTime(version.created_at)}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`删除版本 ${version.label}`}
                    title="删除版本"
                    onClick={() => onDelete(version.id)}
                    className="grid h-6 w-6 shrink-0 place-items-center rounded-[6px] text-[var(--text-3)] hover:bg-[rgba(251,113,133,.1)] hover:text-[#fda4af]"
                  >
                    <Icon name="trash" size={12} />
                  </button>
                </div>
                <Button variant="secondary" size="sm" className="mt-2 w-full" onClick={() => onRestore(version)}>
                  <Icon name="history" size={11} />
                  回退到此版
                </Button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
