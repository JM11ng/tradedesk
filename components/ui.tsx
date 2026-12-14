"use client";

import type {
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

export function Card({
  title,
  action,
  children,
  className = "",
  flush,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  /** 内容自己贴边（表格、列表用），不加内边距 */
  flush?: boolean;
}) {
  return (
    <section
      className={`min-w-0 rounded-lg border border-hairline bg-panel ${className}`}
    >
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 px-4 h-11 border-b border-hairline">
          <h2 className="text-[13px] font-semibold text-ink">{title}</h2>
          {action}
        </header>
      )}
      <div className={flush ? "" : "p-4"}>{children}</div>
    </section>
  );
}

/** 数据块网格：靠 1px 间隙露出底色做分隔线，比一堆小圆角方块专业 */
export function StatGrid({
  children,
  className = "grid-cols-2 sm:grid-cols-4",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`grid gap-px bg-hairline border border-hairline rounded-lg overflow-hidden ${className}`}
    >
      {children}
    </div>
  );
}

export function Stat({
  label,
  value,
  sub,
  valueClass = "",
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  valueClass?: string;
}) {
  return (
    <div className="bg-panel px-3.5 py-3">
      <div className="label">{label}</div>
      <div className={`tabular text-[19px] leading-tight mt-1 ${valueClass}`}>
        {value}
      </div>
      {sub && <div className="text-[11px] text-subtle mt-1">{sub}</div>}
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-[12px] font-medium text-ink-2 mb-1.5">
        {label}
      </span>
      {children}
      {hint && (
        <span className="block text-[11px] text-subtle mt-1.5">{hint}</span>
      )}
    </label>
  );
}

const inputBase =
  "w-full rounded-md border border-hairline-strong bg-panel px-2.5 py-1.5 text-[13px] text-ink placeholder:text-subtle/70 outline-none transition-shadow focus:border-accent focus:ring-2 focus:ring-accent/20";

export function NumberInput({
  value,
  onChange,
  step = "0.01",
  placeholder,
  className = "",
  disabled,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  step?: string;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <input
      type="number"
      inputMode="decimal"
      step={step}
      disabled={disabled}
      value={value === null || Number.isNaN(value) ? "" : value}
      placeholder={placeholder}
      onChange={(e) => {
        const raw = e.target.value;
        onChange(raw === "" ? null : Number(raw));
      }}
      className={`${inputBase} tabular text-right disabled:opacity-50 ${className}`}
    />
  );
}

export function TextInput({
  value,
  onChange,
  placeholder,
  className = "",
  uppercase,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  uppercase?: boolean;
}) {
  return (
    <input
      type="text"
      value={value}
      placeholder={placeholder}
      onChange={(e) =>
        onChange(uppercase ? e.target.value.toUpperCase() : e.target.value)
      }
      className={`${inputBase} ${uppercase ? "tabular font-medium" : ""} ${className}`}
    />
  );
}

export function DateInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <input
      type="date"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`${inputBase} tabular`}
    />
  );
}

export function Select({
  className = "",
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputBase} ${className}`} />;
}

export function TextArea({
  className = "",
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={`${inputBase} resize-y min-h-[72px] leading-relaxed ${className}`}
    />
  );
}

export function Button({
  children,
  onClick,
  variant = "default",
  type = "button",
  disabled,
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "default" | "primary" | "danger" | "ghost";
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
}) {
  const variants = {
    default:
      "border border-hairline-strong bg-panel text-ink hover:bg-panel-2",
    primary:
      "border border-accent bg-accent text-accent-ink hover:bg-accent-hover hover:border-accent-hover font-medium",
    danger: "border border-neg/50 bg-transparent text-neg hover:bg-neg-soft",
    ghost:
      "border border-transparent bg-transparent text-subtle hover:text-ink hover:bg-panel-2",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`rounded-md px-3 py-1.5 text-[13px] transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="inline-flex w-full rounded-md border border-hairline-strong bg-panel-2 p-[3px]">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`flex-1 rounded-[5px] px-3 py-1 text-[13px] transition-colors ${
            value === o.value
              ? "bg-panel text-ink font-medium shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
              : "text-subtle hover:text-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "pos" | "neg" | "warn" | "accent";
}) {
  const tones = {
    neutral: "border-hairline-strong text-subtle",
    pos: "border-pos/35 bg-pos-soft text-pos",
    neg: "border-neg/35 bg-neg-soft text-neg",
    warn: "border-warn/35 bg-warn-soft text-warn",
    accent: "border-accent/35 bg-accent-soft text-accent",
  };
  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-px text-[11px] leading-4 ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

/** 左侧竖条 + 淡底色，比整块彩色气泡安静，适合放一屏好几条 */
export function Alert({
  tone,
  children,
}: {
  tone: "error" | "warn" | "info";
  children: ReactNode;
}) {
  const tones = {
    error: "border-l-neg bg-neg-soft text-ink-2",
    warn: "border-l-warn bg-warn-soft text-ink-2",
    info: "border-l-accent bg-accent-soft text-ink-2",
  };
  return (
    <div
      className={`border-l-[3px] rounded-r px-3 py-2 text-[12.5px] leading-relaxed ${tones[tone]}`}
    >
      {children}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="py-10 text-center text-[13px] text-subtle">{children}</div>;
}

export function TagPicker({
  options,
  selected,
  onToggle,
}: {
  options: string[];
  selected: string[];
  onToggle: (tag: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((tag) => {
        const on = selected.includes(tag);
        return (
          <button
            key={tag}
            type="button"
            onClick={() => onToggle(tag)}
            className={`rounded border px-2 py-1 text-[12px] transition-colors ${
              on
                ? "border-warn/45 bg-warn-soft text-warn"
                : "border-hairline-strong bg-panel text-subtle hover:text-ink"
            }`}
          >
            {tag}
          </button>
        );
      })}
    </div>
  );
}

/** 表格外壳：窄屏时表格自己横向滚，不把页面撑宽 */
export function TableWrap({ children }: { children: ReactNode }) {
  return <div className="min-w-0 overflow-x-auto">{children}</div>;
}

export function Th({
  children,
  align = "left",
}: {
  children: ReactNode;
  align?: "left" | "right";
}) {
  return (
    <th
      className={`label font-normal px-3 py-2 ${align === "right" ? "text-right" : "text-left"}`}
    >
      {children}
    </th>
  );
}
