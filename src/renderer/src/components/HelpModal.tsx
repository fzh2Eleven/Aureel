import { Icon, LogoMark } from "./Icons";
import { Badge, Button, Modal } from "./ui";

const SHORTCUTS: { keys: string; action: string }[] = [
  { keys: "Space + 拖动", action: "平移画布（按住空格随时切换抓手）" },
  { keys: "拖动空白", action: "框选多个节点；Shift 追加或切换选择" },
  { keys: "Delete / Backspace", action: "删除框选节点及其连线" },
  { keys: "Ctrl / ⌘ + Z", action: "撤销画布操作" },
  { keys: "Ctrl / ⌘ + Shift + Z", action: "重做（也支持 Ctrl + Y）" },
  { keys: "Ctrl / ⌘ + S", action: "保存当前画布" },
  { keys: "Esc", action: "退出专注画布 / 取消连线 / 关闭属性面板" },
];

export function HelpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} size="md">
      <div className="flex items-start gap-3 border-b border-[var(--line)] p-4">
        <LogoMark size={34} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-bold text-[var(--text)]">Aureel</h2>
            <Badge tone="neutral">AI 视频工作台</Badge>
          </div>
          <p className="mt-1 text-[11.5px] leading-5 text-[var(--text-3)]">
            把主题、脚本、分镜、画面、视频、配音、字幕和合成节点排成可追溯的工作流。
          </p>
        </div>
        <button
          type="button"
          aria-label="关闭说明"
          onClick={onClose}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] text-[var(--text-3)] hover:bg-[var(--panel-2)] hover:text-[var(--text)]"
        >
          <Icon name="x" size={15} />
        </button>
      </div>

      <div className="space-y-4 p-4">
        <section className="rounded-[12px] border border-[rgba(245,197,66,.24)] bg-[rgba(245,197,66,.06)] p-3">
          <div className="flex items-center gap-2 text-[12px] font-semibold text-[#f8d878]">
            <Icon name="alert" size={14} />
            诚实边界
          </div>
          <p className="mt-1.5 text-[11.5px] leading-5 text-[var(--text-2)]">
            本地工作台负责特征池、提示词包、任务队列、资产与版本；实际生成由你配置的外部模型 API 执行。
            「Aureel 外部执行」只负责组装提示词包与回填，<strong className="text-[var(--text)]">不承诺角色/场景硬锁定</strong>。
          </p>
        </section>

        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-[11px] border border-[var(--line)] bg-[var(--panel-2)] p-3">
            <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--text)]">
              <Icon name="sparkles" size={13} className="text-[var(--accent)]" />
              特征池 = 锁定源
            </div>
            <p className="mt-1 text-[10.5px] leading-4 text-[var(--text-3)]">
              角色三视图、场景定妆、产品多角度写一次；每个节点任务自动带上锁定描述与参考图。
            </p>
          </div>
          <div className="rounded-[11px] border border-[var(--line)] bg-[var(--panel-2)] p-3">
            <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--text)]">
              <Icon name="listChecks" size={13} className="text-[var(--gold)]" />
              任务队列 = 事实来源
            </div>
            <p className="mt-1 text-[10.5px] leading-4 text-[var(--text-3)]">
              复制提示词包去外部模型执行，产出上传或填链接回填；不把待执行写成已出片。
            </p>
          </div>
          <div className="rounded-[11px] border border-[var(--line)] bg-[var(--panel-2)] p-3">
            <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--text)]">
              <Icon name="folder" size={13} className="text-[var(--teal)]" />
              资产 + 版本 = 保险
            </div>
            <p className="mt-1 text-[10.5px] leading-4 text-[var(--text-3)]">
              文件存本地 Blob 仓库，外部链接登记 URL；版本树快照可回退，回退后再存会形成分支。
            </p>
          </div>
          <div className="rounded-[11px] border border-[var(--line)] bg-[var(--panel-2)] p-3">
            <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--text)]">
              <Icon name="lock" size={13} className="text-[#c4b5fd]" />
              密钥走系统安全存储
            </div>
            <p className="mt-1 text-[10.5px] leading-4 text-[var(--text-3)]">
              模型档案的 API Key 与「设置」中的 AI Key 都使用系统凭据加密；数据库只保存密文，页面不会回传明文。
            </p>
          </div>
        </div>

        <section>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-3)]">画布快捷键</p>
          <div className="overflow-hidden rounded-[11px] border border-[var(--line)]">
            {SHORTCUTS.map((item, index) => (
              <div
                key={item.keys}
                className={`flex items-center gap-3 px-3 py-2 text-[11.5px] ${
                  index % 2 === 0 ? "bg-[var(--panel-2)]" : "bg-[var(--panel)]"
                }`}
              >
                <kbd className="shrink-0 rounded-[6px] border border-[var(--line-strong)] bg-[var(--panel-3)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-2)]">
                  {item.keys}
                </kbd>
                <span className="text-[var(--text-3)]">{item.action}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[var(--line)] p-3">
        <p className="text-[10.5px] text-[var(--text-3)]">侧边面板宽度可拖动分隔条调整；双击恢复默认。</p>
        <Button variant="primary" size="sm" onClick={onClose}>
          开始创作
          <Icon name="arrowRight" size={12} />
        </Button>
      </div>
    </Modal>
  );
}
