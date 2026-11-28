import Link from "next/link";
import type { ReactNode } from "react";

export const fieldClass = "min-h-10 max-w-full rounded-md border border-border bg-background px-3 py-2 text-sm";
export const actionClass = "inline-flex min-h-10 items-center justify-center rounded-md border border-border bg-background px-3 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-2 disabled:opacity-50";
export const linkClass = "font-medium text-primary underline-offset-4 hover:underline";
export const number = (n: number | null | undefined) => n == null ? "—" : n.toLocaleString("id-ID");
const scopes = new Map([
  ["alternative", "Lokasi alternatif"],
  ["national", "Nasional"],
  ["regional", "Regional"],
  ["unit", "Unit tertentu"],
  ["unspecified", "Belum ditentukan"],
]);
export const scopeLabel = (scope: string) => scopes.get(scope) ?? scope;
export const date = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const time = new Date(iso);
  return Number.isNaN(time.valueOf()) ? iso : time.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
};

export function Heading({ title, description, back, children }: { title: string; description?: string; back?: { href: string; label: string }; children?: ReactNode }) {
  return <header className="mb-6 space-y-2">
    {back && <Link href={back.href} className={linkClass}>← {back.label}</Link>}
    <h1 className="page-title break-words">{title}</h1>
    {description && <p className="page-description">{description}</p>}
    {children}
  </header>;
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <section className="min-w-0 space-y-4 rounded-lg border border-border bg-card p-4 sm:p-5">
    <h2 className="text-base font-semibold">{title}</h2>
    {children}
  </section>;
}

export function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return <dl className="grid gap-3 sm:grid-cols-2">
    {rows.map(([label, value]) => <div key={label} className="min-w-0 border-t border-border pt-2">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="break-words text-sm font-medium">{value ?? "—"}</dd>
    </div>)}
  </dl>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p role="status" className="rounded-lg border border-dashed border-border p-5 text-sm text-muted-foreground">{children}</p>;
}
