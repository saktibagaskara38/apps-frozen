import { cn } from "@/lib/cn";

export const kelasIsian =
  "block w-full min-h-11 rounded-2xl border border-[var(--glass-line)] bg-surface px-3.5 backdrop-blur-md text-base text-ink placeholder:text-muted focus:border-accent focus:shadow-[0_0_0_3px_var(--ring)] focus:outline-none aria-[invalid=true]:border-crit";

type FieldProps = {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: (a: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => React.ReactNode;
  className?: string;
};

export function Isian({ id, label, hint, error, children, className }: FieldProps) {
  const desc = [hint ? `${id}-hint` : null, error ? `${id}-err` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-medium text-ink">{label}</label>
      {children({ id, "aria-describedby": desc, "aria-invalid": error ? true : undefined })}
      {hint && <p id={`${id}-hint`} className="text-xs text-muted">{hint}</p>}
      {error && <p id={`${id}-err`} className="text-xs font-medium text-crit">{error}</p>}
    </div>
  );
}

export function InputTeks({ id, label, hint, error, className, ...rest }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "id"> & { id: string; label: string; hint?: string; error?: string }) {
  return (
    <Isian id={id} label={label} hint={hint} error={error} className={className}>
      {(a) => <input {...a} name={rest.name ?? id} className={kelasIsian} {...rest} />}
    </Isian>
  );
}
