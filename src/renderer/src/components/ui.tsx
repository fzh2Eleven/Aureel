import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { useEffect } from "react";
import { Icon, type IconName } from "./Icons";

export const fieldCls =
  "w-full rounded-[10px] border border-[var(--line)] bg-[var(--panel-2)] px-3 py-2 text-[13px] text-[var(--text)] outline-none transition placeholder:text-[var(--text-3)] hover:border-[var(--line-strong)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]";

type ButtonVariant = "primary" | "secondary" | "ghost" | "teal" | "danger" | "white";
type ButtonSize = "sm" | "md" | "lg";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--accent)] text-white shadow-[0_8px_22px_rgba(255,92,26,.22)] hover:bg-[#ff7a42] active:bg-[#ec4f0f]",
  secondary:
    "border border-[var(--line)] bg-[var(--panel-2)] text-[var(--text)] hover:border-[var(--line-strong)] hover:bg-[var(--panel-3)]",
  ghost: "text-[var(--text-2)] hover:bg-[var(--panel-2)] hover:text-[var(--text)]",
  teal: "bg-[var(--teal)] text-[#06231e] hover:bg-[#5ee4d2] active:bg-[#20bfa9]",
  danger:
    "border border-[rgba(251,113,133,.3)] bg-[rgba(251,113,133,.1)] text-[#fda4af] hover:bg-[rgba(251,113,133,.16)]",
  white: "bg-white text-[#111215] hover:bg-[#eceef2]",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 rounded-[9px] px-2.5 text-[12px]",
  md: "h-9 gap-2 rounded-[10px] px-3 text-[13px]",
  lg: "h-10 gap-2 rounded-[11px] px-4 text-[14px]",
};

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  children,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      type={type}
      className={`inline-flex shrink-0 items-center justify-center font-semibold transition disabled:pointer-events-none disabled:opacity-40 ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function IconButton({
  icon,
  label,
  variant = "ghost",
  size = 34,
  active = false,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: IconName;
  label: string;
  variant?: ButtonVariant;
  size?: number;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex shrink-0 items-center justify-center rounded-[9px] transition disabled:pointer-events-none disabled:opacity-35 ${
        active
          ? "bg-[var(--accent-soft)] text-[var(--accent)]"
          : BUTTON_VARIANTS[variant]
      } ${className}`}
      style={{ width: size, height: size }}
      {...props}
    >
      <Icon name={icon} size={Math.round(size * 0.52)} />
    </button>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className = "", ...rest } = props;
  return <input className={`${fieldCls} ${className}`} {...rest} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { className = "", ...rest } = props;
  return <textarea className={`${fieldCls} resize-y leading-6 ${className}`} {...rest} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const { className = "", ...rest } = props;
  return <select className={`${fieldCls} cursor-pointer pr-8 ${className}`} {...rest} />;
}

export function Field({
  label,
  hint,
  children,
  className = "",
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-semibold tracking-wide text-[var(--text-2)]">
        {label}
        {hint ? <span className="font-normal text-[var(--text-3)]">{hint}</span> : null}
      </span>
      {children}
    </label>
  );
}

type Tone = "neutral" | "accent" | "teal" | "gold" | "danger" | "blue" | "purple";

const TONES: Record<Tone, string> = {
  neutral: "border-[var(--line)] bg-[var(--panel-2)] text-[var(--text-2)]",
  accent: "border-[rgba(255,92,26,.3)] bg-[var(--accent-soft)] text-[#ff9b6d]",
  teal: "border-[rgba(45,212,191,.24)] bg-[var(--teal-soft)] text-[#7cebdd]",
  gold: "border-[rgba(245,197,66,.25)] bg-[rgba(245,197,66,.1)] text-[#f8d878]",
  danger: "border-[rgba(251,113,133,.28)] bg-[rgba(251,113,133,.1)] text-[#fda4af]",
  blue: "border-[rgba(56,189,248,.24)] bg-[rgba(56,189,248,.1)] text-[#8bdcff]",
  purple: "border-[rgba(167,139,250,.24)] bg-[rgba(167,139,250,.1)] text-[#c4b5fd]",
};

export function Badge({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex h-5 shrink-0 items-center rounded-full border px-2 text-[10.5px] font-semibold leading-none ${TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  hint,
  action,
}: {
  icon: IconName;
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[14px] border border-dashed border-[var(--line)] px-5 py-8 text-center">
      <span className="mb-3 grid h-10 w-10 place-items-center rounded-full bg-[var(--panel-2)] text-[var(--text-3)]">
        <Icon name={icon} size={19} />
      </span>
      <p className="text-[13px] font-semibold text-[var(--text)]">{title}</p>
      {hint ? <p className="mt-1 max-w-[240px] text-[11.5px] leading-5 text-[var(--text-3)]">{hint}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${
        checked
          ? "border-[rgba(45,212,191,.45)] bg-[rgba(45,212,191,.22)]"
          : "border-[var(--line-strong)] bg-[var(--panel-3)]"
      }`}
    >
      <span
        className={`block h-3.5 w-3.5 rounded-full shadow-sm transition ${
          checked ? "translate-x-[18px] bg-[var(--teal)]" : "translate-x-[3px] bg-[var(--text-3)]"
        }`}
      />
    </button>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className = "",
}: {
  value: T;
  options: { value: T; label: string; count?: number }[];
  onChange: (next: T) => void;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-0.5 rounded-[10px] border border-[var(--line)] bg-[var(--panel-2)] p-0.5 ${className}`}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`flex h-7 flex-1 items-center justify-center gap-1 rounded-[8px] px-2 text-[11.5px] font-semibold transition ${
            value === option.value
              ? "bg-[var(--panel-3)] text-[var(--text)] shadow-sm"
              : "text-[var(--text-3)] hover:text-[var(--text-2)]"
          }`}
        >
          {option.label}
          {typeof option.count === "number" && option.count > 0 ? (
            <span className="tabular-nums text-[10px] text-[var(--text-3)]">{option.count}</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  children,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const width = size === "sm" ? "max-w-[420px]" : size === "lg" ? "max-w-[820px]" : "max-w-[620px]";

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`max-h-[88dvh] w-full overflow-y-auto rounded-[18px] border border-[var(--line-strong)] bg-[var(--panel)] shadow-[0_32px_100px_rgba(0,0,0,.65)] ${width}`}
      >
        {children}
      </div>
    </div>
  );
}

export function Spinner({ size = 14 }: { size?: number }) {
  return <Icon name="loader" size={size} className="animate-spin" />;
}
