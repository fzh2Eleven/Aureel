import type { CSSProperties, ReactNode } from "react";
import type { PanelTab } from "../lib/canvas";
import { Icon } from "./Icons";
import { PANEL_META } from "./panelMeta";

export function LibraryPanel({
  tab,
  width,
  count,
  onClose,
  onResizeStart,
  onResizeReset,
  children,
}: {
  tab: PanelTab;
  width: number;
  count?: number;
  onClose: () => void;
  onResizeStart: (e: React.PointerEvent) => void;
  onResizeReset: () => void;
  children: ReactNode;
}) {
  const meta = PANEL_META[tab];

  return (
    <>
      <button
        type="button"
        aria-label="关闭资源面板"
        onClick={onClose}
        className="fixed inset-0 z-30 bg-black/45 backdrop-blur-[2px] sm:hidden"
      />
      <aside
        aria-label={meta.title}
        className="fixed inset-x-0 bottom-[calc(54px_+_env(safe-area-inset-bottom))] z-40 flex max-h-[72dvh] flex-col overflow-hidden rounded-t-[18px] border-t border-[var(--line-strong)] bg-[var(--panel)] shadow-[0_-20px_60px_rgba(0,0,0,.5)] sm:static sm:z-auto sm:max-h-none sm:w-[var(--lib-w)] sm:shrink-0 sm:rounded-none sm:border-r sm:border-t-0 sm:shadow-none"
        style={{ "--lib-w": `${width}px` } as CSSProperties}
      >
        <div className="mx-auto mt-1.5 h-1 w-10 shrink-0 rounded-full bg-[var(--line-strong)] sm:hidden" />

        <div className="flex shrink-0 items-start gap-2.5 border-b border-[var(--line)] px-3 py-3">
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-[var(--panel-2)] text-[var(--text-2)]">
            <Icon name={meta.icon} size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-[13px] font-bold text-[var(--text)]">{meta.title}</h2>
              {typeof count === "number" && count > 0 ? (
                <span className="rounded-full bg-[var(--panel-3)] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--text-3)]">
                  {count}
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 line-clamp-2 text-[10.5px] leading-4 text-[var(--text-3)]">{meta.subtitle}</p>
          </div>
          <button
            type="button"
            aria-label="收起资源面板"
            onClick={onClose}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] text-[var(--text-3)] transition hover:bg-[var(--panel-2)] hover:text-[var(--text)]"
          >
            <Icon name="x" size={15} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 pb-6">{children}</div>

        <div
          role="separator"
          aria-label="拖动调整资源面板宽度"
          aria-orientation="vertical"
          title="拖动调整面板宽度 · 双击恢复默认"
          onPointerDown={onResizeStart}
          onDoubleClick={onResizeReset}
          className="absolute inset-y-0 right-0 hidden w-1.5 cursor-ew-resize touch-none bg-transparent transition hover:bg-[var(--accent-soft)] sm:block"
        />
      </aside>
    </>
  );
}
