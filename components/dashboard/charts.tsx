"use client";

import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useRouter } from "next/navigation";

export type Breakdown = { key: string; label: string; quota: number; allocations: number };
const number = new Intl.NumberFormat("id-ID");
const compact = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });
const palette = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
const tooltipStyle = { border: "1px solid var(--border)", borderRadius: 8, backgroundColor: "var(--popover)", color: "var(--popover-foreground)" };

export function AgencyChart({ rows, facet = "agency", compactView = false }: {
  rows: Breakdown[]; facet?: string; compactView?: boolean;
}) {
  const router = useRouter();
  const chartRows = rows.map((row, index) => ({ ...row, rank: String(index + 1) }));
  return <div className={compactView ? "h-32 min-w-0" : "h-55 min-w-0"} aria-hidden="true">
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 440, height: 220 }}>
      <BarChart data={chartRows} margin={{ top: 12, bottom: 3, right: 4, left: -17 }} accessibilityLayer={false}>
        <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
        <XAxis dataKey="rank" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
        <YAxis tickFormatter={(value: number) => compact.format(value)} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
        <Tooltip
          cursor={{ fill: "var(--muted)", opacity: .8 }}
          labelFormatter={(key, payload) => payload?.[0]?.payload?.label ?? key}
          formatter={(value) => [number.format(Number(value)), "Kuota"]}
          contentStyle={tooltipStyle}
          itemStyle={{ color: "var(--foreground)" }}
        />
        <Bar dataKey="quota" radius={[5, 5, 0, 0]} maxBarSize={52} isAnimationActive={false}
          cursor={facet ? "pointer" : "default"}
          onClick={(_, index) => {
            if (facet && chartRows[index]) router.push("/formasi?" + new URLSearchParams({ [facet]: chartRows[index].key }));
          }}>
          {rows.map((row, index) => <Cell key={row.key} fill={index === 0 ? palette[0] : palette[1]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  </div>;
}

export function NeedChart({ rows, quota }: { rows: Breakdown[]; quota: number }) {
  const router = useRouter();
  return <div className="relative mx-auto h-45 w-full max-w-70" aria-hidden="true">
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 260, height: 180 }}>
      <PieChart accessibilityLayer={false}>
        <Pie data={rows} dataKey="quota" nameKey="label" innerRadius={58} outerRadius={82} paddingAngle={rows.length > 1 ? 3 : 0} startAngle={90} endAngle={-270} stroke="none" isAnimationActive={false}
          cursor="pointer" onClick={(_, index) => {
            if (rows[index]) router.push("/formasi?" + new URLSearchParams({ category: rows[index].key }));
          }}>
          {rows.map((row, index) => <Cell key={row.key} fill={palette[index % palette.length]} />)}
        </Pie>
      </PieChart>
    </ResponsiveContainer>
    <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
      <span className="text-[1.45rem] leading-7 font-bold tracking-tight tabular-nums">{number.format(quota)}</span>
      <span className="text-[11px] font-medium text-muted-foreground">Total kuota</span>
    </div>
  </div>;
}
