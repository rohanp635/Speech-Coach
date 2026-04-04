import type { ReactNode } from "react";

type FieldProps = {
  label: string;
  hint?: string;
  htmlFor: string;
  children: ReactNode;
};

export function Field({ label, hint, htmlFor, children }: FieldProps) {
  return (
    <label className="flex flex-col gap-2" htmlFor={htmlFor}>
      <span className="text-sm font-semibold uppercase tracking-[0.18em] text-stone-300">
        {label}
      </span>
      {hint ? <span className="text-sm text-stone-400">{hint}</span> : null}
      {children}
    </label>
  );
}
