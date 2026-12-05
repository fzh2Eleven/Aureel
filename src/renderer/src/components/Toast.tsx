import { Icon } from "./Icons";

export function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  if (!message) return null;
  const error = /失败|错误|无法|拒绝|先创建|先填写/.test(message);
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-auto fixed left-1/2 top-[68px] z-[70] flex w-[min(92vw,560px)] -translate-x-1/2 items-start gap-2.5 rounded-[12px] border border-[var(--line-strong)] bg-[rgba(22,24,29,.96)] px-3.5 py-2.5 shadow-[0_18px_50px_rgba(0,0,0,.5)] backdrop-blur-xl"
    >
      <span
        className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${
          error ? "bg-[rgba(251,113,133,.14)] text-[#fda4af]" : "bg-[var(--teal-soft)] text-[var(--teal)]"
        }`}
      >
        <Icon name={error ? "alert" : "info"} size={12} />
      </span>
      <p className="min-w-0 flex-1 text-[12px] leading-5 text-[var(--text)]">{message}</p>
      <button
        type="button"
        aria-label="关闭提示"
        onClick={onClose}
        className="grid h-6 w-6 shrink-0 place-items-center rounded-[6px] text-[var(--text-3)] hover:bg-[var(--panel-3)] hover:text-[var(--text)]"
      >
        <Icon name="x" size={12} />
      </button>
    </div>
  );
}
