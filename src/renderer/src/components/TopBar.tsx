import { useState } from "react";
import { ASPECT_PRESETS, type ProjectRow } from "../lib/canvas";
import { FIELDS } from "../lib/fields";
import { formatWhen } from "../lib/format";
import { Icon, LogoMark } from "./Icons";
import { Button, IconButton, Spinner } from "./ui";

function AspectControl({ aspect, onChange }: { aspect: string; onChange: (next: string) => void }) {
  const custom = !ASPECT_PRESETS.includes(aspect);
  return (
    <div className="hidden h-9 items-center gap-1 rounded-[10px] border border-[var(--line)] bg-[var(--panel-2)] pl-2 pr-1 lg:flex">
      <Icon name="ratio" size={14} className="text-[var(--text-3)]" />
      <select
        aria-label="项目画幅"
        value={custom ? "custom" : aspect}
        onChange={(e) => {
          if (e.target.value === "custom") onChange(custom ? aspect : "3:1");
          else onChange(e.target.value);
        }}
        className="h-8 cursor-pointer bg-transparent pr-1 text-[12px] font-semibold text-[var(--text-2)] outline-none"
      >
        {ASPECT_PRESETS.map((preset) => (
          <option key={preset} value={preset} className="bg-[var(--panel-2)] text-[var(--text)]">
            {preset}
          </option>
        ))}
        <option value="custom" className="bg-[var(--panel-2)] text-[var(--text)]">
          自定义
        </option>
      </select>
      {custom ? (
        <input
          {...FIELDS.updateProject.aspectRatio}
          aria-label="自定义画幅，格式如 5:4"
          value={aspect}
          onChange={(e) => onChange(e.target.value)}
          placeholder="5:4"
          className="h-7 w-14 rounded-[7px] border border-[var(--line)] bg-[var(--panel)] px-1.5 text-center text-[11px] font-semibold text-[var(--text)] outline-none focus:border-[var(--accent)]"
        />
      ) : null}
    </div>
  );
}

export function TopBar({
  activeId,
  title,
  topic,
  aspect,
  dirty,
  saving,
  projects,
  canUndo,
  canRedo,
  running,
  doneCount,
  totalCount,
  aiBusy,
  onTitleChange,
  onTopicChange,
  onAspectChange,
  onOpenProject,
  onDeleteProject,
  onNewProject,
  onSave,
  onUndo,
  onRedo,
  onAiGenerate,
  onRun,
  onOpenHelp,
  onToggleFocus,
}: {
  activeId: number | null;
  title: string;
  topic: string;
  aspect: string;
  dirty: boolean;
  saving: boolean;
  projects: ProjectRow[];
  canUndo: boolean;
  canRedo: boolean;
  running: boolean;
  doneCount: number;
  totalCount: number;
  aiBusy: boolean;
  onTitleChange: (next: string) => void;
  onTopicChange: (next: string) => void;
  onAspectChange: (next: string) => void;
  onOpenProject: (id: number) => void;
  onDeleteProject: (id: number) => void;
  onNewProject: () => void;
  onSave: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onAiGenerate: () => void;
  onRun: () => void;
  onOpenHelp: () => void;
  onToggleFocus: () => void;
}) {
  const [projectOpen, setProjectOpen] = useState(false);

  return (
    <header className="relative z-40 flex min-h-[56px] flex-wrap items-center gap-x-2 gap-y-1.5 border-b border-[var(--line)] bg-[var(--panel)] px-2.5 py-2 sm:px-3">
      <div className="flex shrink-0 items-center gap-2">
        <span className="grid h-9 w-9 place-items-center">
          <LogoMark size={28} />
        </span>

        <div className="relative flex h-9 min-w-0 items-center gap-1 rounded-[10px] border border-[var(--line)] bg-[var(--panel-2)] pl-2.5 pr-1">
          <Icon name="folder" size={14} className="shrink-0 text-[var(--text-3)]" />
          <input
            {...FIELDS.updateProject.title}
            aria-label="项目标题"
            value={title}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => onTitleChange(e.target.value)}
            className="h-8 w-[128px] min-w-0 bg-transparent text-[13px] font-semibold text-[var(--text)] outline-none sm:w-[168px]"
          />
          {dirty ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" title="有未保存修改" /> : null}
          <button
            type="button"
            aria-label="打开项目列表"
            title="项目列表"
            onClick={() => setProjectOpen((v) => !v)}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-[7px] text-[var(--text-3)] transition hover:bg-[var(--panel-3)] hover:text-[var(--text)]"
          >
            <Icon name="chevronDown" size={14} />
          </button>

          {projectOpen ? (
            <>
              <button
                type="button"
                aria-label="关闭项目列表"
                className="fixed inset-0 z-40 cursor-default"
                onClick={() => setProjectOpen(false)}
              />
              <div className="absolute left-0 top-[calc(100%_+_8px)] z-50 w-[320px] overflow-hidden rounded-[14px] border border-[var(--line-strong)] bg-[var(--panel)] shadow-[0_24px_70px_rgba(0,0,0,.55)]">
                <div className="flex items-center justify-between border-b border-[var(--line)] px-3 py-2.5">
                  <div>
                    <p className="text-[12px] font-semibold text-[var(--text)]">项目</p>
                    <p className="text-[10.5px] text-[var(--text-3)]">{projects.length} 个画布</p>
                  </div>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      setProjectOpen(false);
                      onNewProject();
                    }}
                  >
                    <Icon name="plus" size={13} />
                    新建
                  </Button>
                </div>
                <div className="max-h-[320px] overflow-y-auto p-1.5">
                  {projects.length === 0 ? (
                    <p className="px-3 py-6 text-center text-[12px] leading-5 text-[var(--text-3)]">
                      还没有保存的项目。当前画布是模板，点「新建」即可保存。
                    </p>
                  ) : (
                    projects.map((project) => (
                      <div
                        key={project.id}
                        className={`group flex items-center gap-1 rounded-[10px] px-1.5 py-1.5 transition ${
                          project.id === activeId ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--panel-2)]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onOpenProject(project.id);
                            setProjectOpen(false);
                          }}
                          className="min-w-0 flex-1 rounded-[7px] px-1.5 py-1 text-left"
                        >
                          <span className="flex items-center gap-1.5">
                            <span
                              className={`truncate text-[12.5px] font-semibold ${
                                project.id === activeId ? "text-[#ffb28f]" : "text-[var(--text)]"
                              }`}
                            >
                              {project.title}
                            </span>
                            {project.id === activeId ? (
                              <Icon name="check" size={12} className="shrink-0 text-[var(--accent)]" />
                            ) : null}
                          </span>
                          <span className="mt-0.5 block truncate text-[10.5px] text-[var(--text-3)]">
                            {project.aspectRatio} · {formatWhen(project.updated_at)}
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-label={`删除项目 ${project.title}`}
                          title="删除项目"
                          onClick={() => onDeleteProject(project.id)}
                          className="grid h-7 w-7 shrink-0 place-items-center rounded-[7px] text-[var(--text-3)] opacity-100 transition hover:bg-[rgba(251,113,133,.1)] hover:text-[#fda4af] sm:opacity-0 sm:group-hover:opacity-100"
                        >
                          <Icon name="trash" size={13} />
                        </button>
                      </div>
                    ))
                  )}
                </div>
                <div className="border-t border-[var(--line)] px-3 py-2 text-[10.5px] leading-4 text-[var(--text-3)]">
                  画布自动保存在当前项目中；「运行」只把节点任务加入队列，不站内直出。
                </div>
              </div>
            </>
          ) : null}
        </div>

        <span className="hidden items-center gap-1 text-[10.5px] font-medium text-[var(--text-3)] xl:flex">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              saving ? "bg-[var(--gold)]" : dirty ? "bg-[var(--accent)]" : "bg-[var(--teal)]"
            }`}
          />
          {saving ? "保存中" : dirty ? "未保存" : activeId === null ? "模板画布" : "已保存"}
        </span>
      </div>

      <div className="order-last flex h-9 min-w-0 flex-1 items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--panel-2)] pl-3 pr-1 sm:order-none sm:ml-2 sm:max-w-[520px]">
        <Icon name="search" size={14} className="shrink-0 text-[var(--text-3)]" />
        <input
          {...FIELDS.updateProject.topic}
          aria-label="视频主题"
          value={topic}
          onChange={(e) => onTopicChange(e.target.value)}
          placeholder="输入视频主题，让 AI 生成脚本与分镜…"
          className="h-8 min-w-0 flex-1 bg-transparent text-[12.5px] text-[var(--text)] outline-none placeholder:text-[var(--text-3)]"
        />
        {topic ? (
          <button
            type="button"
            aria-label="清空主题"
            onClick={() => onTopicChange("")}
            className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-[var(--text-3)] hover:bg-[var(--panel-3)] hover:text-[var(--text)]"
          >
            <Icon name="x" size={12} />
          </button>
        ) : null}
        <button
          type="button"
          onClick={onAiGenerate}
          disabled={aiBusy}
          className="flex h-7 shrink-0 items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 text-[11px] font-bold text-[#ff9b6d] transition hover:bg-[rgba(255,92,26,.2)] disabled:opacity-50"
        >
          {aiBusy ? <Spinner size={11} /> : <Icon name="sparkles" size={12} />}
          <span className="hidden sm:inline">{aiBusy ? "生成中" : "AI 分镜"}</span>
        </button>
      </div>

      <div className="ml-auto flex items-center gap-1">
        <AspectControl aspect={aspect} onChange={onAspectChange} />

        <div className="hidden items-center gap-0.5 rounded-[10px] border border-[var(--line)] bg-[var(--panel-2)] p-0.5 md:flex">
          <IconButton icon="undo" label="撤销 (Ctrl+Z)" size={30} disabled={!canUndo} onClick={onUndo} />
          <IconButton icon="redo" label="重做 (Ctrl+Shift+Z / Ctrl+Y)" size={30} disabled={!canRedo} onClick={onRedo} />
        </div>

        <IconButton
          icon="help"
          label="工作流说明与快捷键"
          size={34}
          onClick={onOpenHelp}
          className="hidden sm:inline-flex"
        />
        <IconButton icon="maximize" label="进入专注画布 (Esc 退出)" size={34} onClick={onToggleFocus} className="hidden sm:inline-flex" />

        <Button
          variant="secondary"
          onClick={onSave}
          disabled={saving}
          title={activeId === null ? "创建并保存项目" : "保存画布 (Ctrl+S)"}
          className="px-2.5 sm:px-3"
        >
          {saving ? <Spinner /> : <Icon name="save" size={15} />}
          <span className="hidden sm:inline">{activeId === null ? "创建项目" : dirty ? "保存" : "已保存"}</span>
        </Button>

        <Button
          variant="primary"
          onClick={onRun}
          disabled={running || activeId === null}
          title={activeId === null ? "先创建项目，再执行流水线" : "把所有节点任务加入队列"}
          className="px-2.5 sm:px-3.5"
        >
          {running ? <Spinner /> : <Icon name="play" size={14} />}
          <span className="hidden sm:inline">{running ? `${doneCount}/${totalCount}` : "运行"}</span>
        </Button>
      </div>
    </header>
  );
}
