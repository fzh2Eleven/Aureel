import type { PanelTab } from "../lib/canvas";
import { Icon } from "./Icons";
import { PANEL_META } from "./panelMeta";

const ORDER: PanelTab[] = [
  "features",
  "threeView",
  "sceneView",
  "models",
  "tasks",
  "versions",
  "assets",
  "settings",
];

export function LeftRail({
  panel,
  counts,
  onTogglePanel,
  onOpenHelp,
  onToggleFocus,
}: {
  panel: PanelTab | null;
  counts: Partial<Record<PanelTab, number>>;
  onTogglePanel: (tab: PanelTab) => void;
  onOpenHelp: () => void;
  onToggleFocus: () => void;
}) {
  return (
    <nav
      aria-label="资源面板"
      className="hidden w-[58px] shrink-0 flex-col items-center gap-1 border-r border-[var(--line)] bg-[var(--panel)] py-2 sm:flex"
    >
      {ORDER.map((tab) => {
        const meta = PANEL_META[tab];
        const active = panel === tab;
        const count = counts[tab] ?? 0;
        return (
          <button
            key={tab}
            type="button"
            aria-label={`打开${meta.label}面板`}
            aria-pressed={active}
            title={meta.label}
            onClick={() => onTogglePanel(tab)}
            className={`group relative flex h-[52px] w-[46px] flex-col items-center justify-center gap-1 rounded-[11px] transition ${
              active
                ? "bg-[var(--accent-soft)] text-[#ff9b6d]"
                : "text-[var(--text-3)] hover:bg-[var(--panel-2)] hover:text-[var(--text-2)]"
            }`}
          >
            {active ? (
              <span className="absolute left-0 top-1/2 h-5 w-[2.5px] -translate-y-1/2 rounded-r-full bg-[var(--accent)]" />
            ) : null}
            <span className="relative">
              <Icon name={meta.icon} size={19} />
              {count > 0 ? (
                <span
                  className={`absolute -right-2 -top-1.5 grid h-3.5 min-w-3.5 place-items-center rounded-full px-1 text-[8.5px] font-bold tabular-nums ${
                    tab === "tasks"
                      ? "bg-[var(--gold)] text-[#2a1d00]"
                      : "bg-[var(--panel-3)] text-[var(--text-2)]"
                  }`}
                >
                  {count > 99 ? "99+" : count}
                </span>
              ) : null}
            </span>
            <span className="text-[9.5px] font-semibold leading-none">{meta.label}</span>
          </button>
        );
      })}

      <div className="mt-auto flex flex-col items-center gap-1 border-t border-[var(--line)] pt-2">
        <button
          type="button"
          aria-label="工作流说明与快捷键"
          title="说明与快捷键"
          onClick={onOpenHelp}
          className="grid h-9 w-9 place-items-center rounded-[9px] text-[var(--text-3)] transition hover:bg-[var(--panel-2)] hover:text-[var(--text)]"
        >
          <Icon name="help" size={17} />
        </button>
        <button
          type="button"
          aria-label="进入专注画布"
          title="专注画布"
          onClick={onToggleFocus}
          className="grid h-9 w-9 place-items-center rounded-[9px] text-[var(--text-3)] transition hover:bg-[var(--panel-2)] hover:text-[var(--text)]"
        >
          <Icon name="maximize" size={17} />
        </button>
      </div>
    </nav>
  );
}

export function MobileDock({
  panel,
  counts,
  onTogglePanel,
  onOpenHelp,
}: {
  panel: PanelTab | null;
  counts: Partial<Record<PanelTab, number>>;
  onTogglePanel: (tab: PanelTab) => void;
  onOpenHelp: () => void;
}) {
  return (
    <nav
      aria-label="移动端资源导航"
      className="fixed inset-x-0 bottom-0 z-50 flex h-[calc(54px_+_env(safe-area-inset-bottom))] items-stretch justify-around border-t border-[var(--line)] bg-[rgba(17,18,22,.96)] px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden"
    >
      {ORDER.map((tab) => {
        const meta = PANEL_META[tab];
        const active = panel === tab;
        const count = counts[tab] ?? 0;
        return (
          <button
            key={tab}
            type="button"
            aria-label={`打开${meta.label}面板`}
            aria-pressed={active}
            onClick={() => onTogglePanel(tab)}
            className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 ${
              active ? "text-[#ff9b6d]" : "text-[var(--text-3)]"
            }`}
          >
            <Icon name={meta.icon} size={19} />
            <span className="text-[9.5px] font-semibold">{meta.label}</span>
            {count > 0 && tab === "tasks" ? (
              <span className="absolute right-[24%] top-1.5 h-1.5 w-1.5 rounded-full bg-[var(--gold)]" />
            ) : null}
          </button>
        );
      })}
      <button
        type="button"
        aria-label="工作流说明与快捷键"
        onClick={onOpenHelp}
        className="flex w-11 flex-col items-center justify-center gap-0.5 text-[var(--text-3)]"
      >
        <Icon name="help" size={19} />
        <span className="text-[9.5px] font-semibold">帮助</span>
      </button>
    </nav>
  );
}
