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
      <div className="h-[240px] sm:h-[260px] w-full flex flex-col items-center justify-center text-center p-6 border border-dashed border-border/80 rounded-lg">
        <p className="text-xs font-medium text-foreground">No activity recorded in this time window</p>
        <p className="text-[11px] text-muted-foreground mt-1 max-w-xs leading-relaxed">
          Study sessions, AI summaries, flashcards, and quizzes will plot here automatically.
        </p>
      </div>
    );
  }

  return (
    <div className="h-[240px] sm:h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" opacity={0.7} />
          <XAxis
            dataKey="label"
            tickLine={false}
            tickMargin={8}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11, fontFamily: "var(--font-mono)" }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11, fontFamily: "var(--font-mono)" }}
          />
          <Tooltip
            cursor={{ fill: "var(--secondary)", opacity: 0.5 }}
            content={({ active, payload }) => {
              if (active && payload && payload.length) {
                const item = payload[0].payload as ActivityPoint;
                return (
                  <div className="bg-popover border border-border/80 p-3 rounded-lg shadow-dropdown">
                    <p className="text-[11px] font-mono text-muted-foreground mb-0.5">{item.date}</p>
                    <p className="text-sm font-mono font-semibold text-foreground tabular-nums">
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
            fill="var(--foreground)"
            opacity={0.85}
            radius={[3, 3, 0, 0]}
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
      <div className="h-[220px] w-full flex flex-col items-center justify-center text-center p-6 border border-dashed border-border/80 rounded-lg">
        <p className="text-xs font-medium text-foreground">No AI engine usage yet</p>
        <p className="text-[11px] text-muted-foreground mt-1 max-w-xs leading-relaxed">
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
              innerRadius={60}
              outerRadius={84}
              paddingAngle={3}
              strokeWidth={0}
              isAnimationActive={false}
            >
              {data.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={entry.fill}
                  className="hover:opacity-80 transition-opacity outline-none"
                />
              ))}
              <Label
                content={({ viewBox }) => {
                  if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                    return (
                      <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                        <tspan x={viewBox.cx} y={(viewBox.cy || 0) - 4} className="fill-foreground text-2xl font-mono font-semibold">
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
                    <div className="bg-popover border border-border/80 p-2.5 rounded-lg shadow-dropdown flex items-center gap-2.5">
                      <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: entry.fill }} />
                      <div>
                        <p className="text-[11px] font-medium text-foreground">{entry.name}</p>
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

      {/* Clean Editorial Legend */}
      <div className="flex-1 w-full space-y-2">
        {data.map((item) => (
          <div key={item.key} className="flex items-center justify-between text-xs py-1 border-b border-border/40 last:border-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.fill }} />
              <span className="truncate text-foreground font-medium">{item.name}</span>
            </div>
            <div className="flex items-center gap-3 font-mono text-xs text-muted-foreground shrink-0">
              <span>{item.count}</span>
              <span className="text-[11px] text-muted-foreground/70 w-9 text-right">{item.percentage}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
