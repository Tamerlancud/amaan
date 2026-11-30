import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

// Single-series bar charts: one hue (no legend needed, the card title names the series).
const BAR = '#257de0';
const GRID = '#e5e7eb';
const AXIS = '#666666';

export function SimpleBarChart({ data, x, height = 240, label = 'Incidents' }: { data: any[]; x: string; height?: number; label?: string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }} barCategoryGap={6}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey={x} tick={{ fill: AXIS, fontSize: 14 }} tickLine={false} axisLine={{ stroke: GRID }} interval={0} />
        <YAxis allowDecimals={false} tick={{ fill: AXIS, fontSize: 13 }} tickLine={false} axisLine={false} />
        <Tooltip cursor={{ fill: 'rgba(37,125,224,0.08)' }} formatter={(v: number) => [v, label]}
          contentStyle={{ borderRadius: 8, border: `1px solid ${GRID}`, fontSize: 14 }} />
        <Bar dataKey="count" fill={BAR} radius={[4, 4, 0, 0]} maxBarSize={56} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
