"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Pie,
  PieChart,
  Cell,
  Label,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

interface ActivityPoint {
  date: string;
  label: string;
  count: number;
}

interface ActivityTrendsChartProps {
  data: ActivityPoint[];
}

export function ActivityTrendsChart({ data }: ActivityTrendsChartProps) {
  const hasActivity = data.some((d) => d.count > 0);

  if (!hasActivity) {
    return (
      <div className="h-[240px] sm:h-[260px] w-full flex flex-col items-center justify-center text-center p-6 border-2 border-dashed border-[var(--nb-border-subtle)] rounded-[4px] bg-secondary/40">
        <p className="font-display text-sm font-bold text-foreground">
          No activity recorded in this time window
        </p>
        <p className="text-xs text-muted-foreground mt-1 max-w-xs leading-relaxed">
          Study sessions, AI summaries, flashcards, and quizzes will plot here automatically.
        </p>
      </div>
    );
  }

  return (
    <div className="h-[240px] sm:h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="label"
            tickLine={false}
            tickMargin={8}
            axisLine={{ stroke: "var(--border)" }}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11, fontFamily: "var(--font-mono)" }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11, fontFamily: "var(--font-mono)" }}
          />
          <Tooltip
            cursor={{ fill: "var(--secondary)", opacity: 0.7 }}
            content={({ active, payload }) => {
              if (active && payload && payload.length) {
                const item = payload[0].payload as ActivityPoint;
                return (
                  <div className="bg-popover border-2 border-[var(--nb-border)] p-3 rounded-[4px] shadow-nb-xs">
                    <p className="text-[11px] font-mono text-muted-foreground mb-0.5">{item.date}</p>
                    <p className="text-sm font-mono font-bold text-foreground tabular-nums">
                      {item.count} <span className="text-xs font-sans font-normal text-muted-foreground">actions</span>
                    </p>
                  </div>
                );
              }
              return null;
            }}
          />
          <Bar
            dataKey="count"
            fill="var(--primary)"
            radius={[2, 2, 0, 0]}
            maxBarSize={36}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

interface EnginePoint {
  name: string;
  key: string;
  count: number;
  fill: string;
  percentage: number;
}

interface EngineBreakdownChartProps {
  data: EnginePoint[];
  total: number;
}

export function EngineBreakdownChart({ data, total }: EngineBreakdownChartProps) {
  if (total === 0) {
    return (
      <div className="h-[220px] w-full flex flex-col items-center justify-center text-center p-6 border-2 border-dashed border-[var(--nb-border-subtle)] rounded-[4px] bg-secondary/40">
        <p className="font-display text-sm font-bold text-foreground">
          No AI engine usage yet
        </p>
        <p className="text-xs text-muted-foreground mt-1 max-w-xs leading-relaxed">
          Use the Synthesizer, Flashcards, or AI Tutor to see your learning tool distribution.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6 w-full">
      <div className="h-[200px] w-[200px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="count"
              nameKey="name"
              innerRadius={58}
              outerRadius={84}
              paddingAngle={2}
              stroke="var(--card)"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {data.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={entry.fill}
                  className="hover:opacity-85 transition-opacity outline-none"
                />
              ))}
              <Label
                content={({ viewBox }) => {
                  if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                    return (
                      <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                        <tspan x={viewBox.cx} y={(viewBox.cy || 0) - 4} className="fill-foreground text-2xl font-mono font-bold">
                          {total}
                        </tspan>
                        <tspan x={viewBox.cx} y={(viewBox.cy || 0) + 16} className="fill-muted-foreground text-[10px] font-mono uppercase tracking-wider">
                          Actions
                        </tspan>
                      </text>
                    );
                  }
                }}
              />
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const entry = payload[0].payload as EnginePoint;
                  return (
                    <div className="bg-popover border-2 border-[var(--nb-border)] p-2.5 rounded-[4px] shadow-nb-xs flex items-center gap-2.5">
                      <div className="w-3 h-3 rounded-[2px] border border-[var(--nb-border)] shrink-0" style={{ backgroundColor: entry.fill }} />
                      <div>
                        <p className="text-xs font-bold text-foreground">{entry.name}</p>
                        <p className="text-xs font-mono text-muted-foreground">
                          {entry.count} ({entry.percentage}%)
                        </p>
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Sharp Partitioned Legend */}
      <div className="flex-1 w-full divide-y divide-[var(--nb-border-subtle)] border-y border-[var(--nb-border-subtle)]">
        {data.map((item) => (
          <div key={item.key} className="flex items-center justify-between text-xs py-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-3 h-3 rounded-[2px] border border-[var(--nb-border)] shrink-0"
                style={{ backgroundColor: item.fill }}
              />
              <span className="truncate text-foreground font-semibold">{item.name}</span>
            </div>
            <div className="flex items-center gap-3 font-mono text-xs text-muted-foreground shrink-0">
              <span className="font-bold text-foreground">{item.count}</span>
              <span className="text-[11px] text-muted-foreground w-9 text-right">{item.percentage}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
