"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  Flame,
  Sparkles,
  BookOpen,
  CreditCard,
  ChevronRight,
  ArrowRight,
  Calendar,
  Zap,
  Crown,
  FileText,
  Clock,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow, format, subDays, isAfter, startOfDay } from "date-fns";
import { cn } from "@/lib/utils";
import { ActivityTrendsChart, EngineBreakdownChart } from "./analytics-charts";

interface UserData {
  id: string;
  name?: string;
  email?: string;
  plan_type?: string;
  ai_credits_used_today?: number;
  study_streak?: number;
  longest_streak?: number;
  created_at?: string;
}

interface AIRequestItem {
  id: string;
  action_type: string;
  created_at: string;
  document_id?: string | null;
}

interface DocumentItem {
  id: string;
  title: string;
  content?: string;
  created_at: string;
  updated_at?: string;
}

interface AnalyticsViewProps {
  user: UserData;
  aiRequests: AIRequestItem[];
  documents: DocumentItem[];
  flashcardsCount: number;
}

type TimeRange = "7d" | "30d" | "all";

export function AnalyticsView({
  user,
  aiRequests,
  documents,
  flashcardsCount,
}: AnalyticsViewProps) {
  const [timeRange, setTimeRange] = useState<TimeRange>("7d");

  const isPro = user.plan_type === "pro";
  const dailyLimit = isPro ? 100 : 10;
  const creditsUsed = user.ai_credits_used_today || 0;
  const creditsRemaining = Math.max(0, dailyLimit - creditsUsed);
  const usagePct = Math.min(100, Math.round((creditsUsed / dailyLimit) * 100));
  const streak = user.study_streak || 0;
  const longestStreak = user.longest_streak || streak;

  // Filter requests by selected time range
  const filteredRequests = useMemo(() => {
    if (timeRange === "all") return aiRequests;
    const days = timeRange === "7d" ? 7 : 30;
    const cutoff = startOfDay(subDays(new Date(), days - 1));
    return aiRequests.filter((req) => isAfter(new Date(req.created_at), cutoff));
  }, [aiRequests, timeRange]);

  // Generate daily activity chart points
  const activityData = useMemo(() => {
    const days = timeRange === "7d" ? 7 : timeRange === "30d" ? 30 : 14;
    const points: Array<{ date: string; label: string; count: number }> = [];

    // Map requests by YYYY-MM-DD
    const countsByDate = new Map<string, number>();
    filteredRequests.forEach((req) => {
      const d = new Date(req.created_at);
      const key = format(d, "yyyy-MM-dd");
      countsByDate.set(key, (countsByDate.get(key) || 0) + 1);
    });

    for (let i = days - 1; i >= 0; i--) {
      const d = subDays(new Date(), i);
      const key = format(d, "yyyy-MM-dd");
      const label = days <= 7 ? format(d, "EEE d") : format(d, "MMM d");
      points.push({
        date: format(d, "MMMM d, yyyy"),
        label,
        count: countsByDate.get(key) || 0,
      });
    }

    return points;
  }, [filteredRequests, timeRange]);

  // Engine breakdown data
  const engineData = useMemo(() => {
    const counts: Record<string, number> = {
      summarize: 0,
      explain: 0,
      flashcards: 0,
      questions: 0,
      mindmap: 0,
      chat: 0,
    };

    filteredRequests.forEach((req) => {
      const type = req.action_type?.toLowerCase();
      if (type && counts[type] !== undefined) {
        counts[type]++;
      }
    });

    const total = filteredRequests.length;

    const definitions = [
      { key: "summarize", name: "Synthesizer", fill: "var(--chart-1)" },
      { key: "explain", name: "Concept Explainer", fill: "var(--chart-2)" },
      { key: "flashcards", name: "Flashcards", fill: "var(--chart-3)" },
      { key: "questions", name: "Practice Exam", fill: "var(--chart-4)" },
      { key: "mindmap", name: "Concept Mind Map", fill: "var(--chart-5)" },
      { key: "chat", name: "Socratic AI Tutor", fill: "#6366f1" },
    ];

    return definitions
      .map((def) => {
        const count = counts[def.key] || 0;
        const percentage = total > 0 ? Math.round((count / total) * 100) : 0;
        return {
          ...def,
          count,
          percentage,
        };
      })
      .filter((item) => total === 0 || item.count > 0);
  }, [filteredRequests]);

  // Total words across all documents
  const totalWords = useMemo(() => {
    return documents.reduce((sum, doc) => {
      if (!doc.content) return sum;
      return sum + doc.content.trim().split(/\s+/).filter(Boolean).length;
    }, 0);
  }, [documents]);

  const recentDocuments = documents.slice(0, 5);

  return (
    <div className="min-h-full pb-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
        {/* ── 1. Page Header & Filter Controls ────────────────── */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl sm:text-4xl text-foreground font-normal tracking-tight">
              Learning Insights
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-xl">
              Quantitative breakdown of study consistency, AI intelligence usage, and knowledge coverage.
            </p>
          </div>

          {/* Time-Range Switcher */}
          <div className="flex items-center gap-1 border border-border/80 rounded-lg p-0.5 bg-secondary/50 shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setTimeRange("7d")}
              className={cn(
                "px-2.5 py-1 rounded-md text-xs font-medium transition-colors",
                timeRange === "7d"
                  ? "bg-background text-foreground shadow-2xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              7 days
            </button>
            <button
              type="button"
              onClick={() => setTimeRange("30d")}
              className={cn(
                "px-2.5 py-1 rounded-md text-xs font-medium transition-colors",
                timeRange === "30d"
                  ? "bg-background text-foreground shadow-2xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              30 days
            </button>
            <button
              type="button"
              onClick={() => setTimeRange("all")}
              className={cn(
                "px-2.5 py-1 rounded-md text-xs font-medium transition-colors",
                timeRange === "all"
                  ? "bg-background text-foreground shadow-2xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              All time
            </button>
          </div>
        </section>

        {/* ── 2. High-Water Overview Metrics (Asymmetric Row) ─── */}
        <section className="border border-border/80 rounded-xl bg-card/70 shadow-card divide-y sm:divide-y-0 sm:divide-x divide-border/70 grid grid-cols-2 lg:grid-cols-4">
          {/* Metric 1: Study Rhythm */}
          <div className="p-4 sm:p-6 space-y-1.5 sm:space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-medium text-foreground">Study rhythm</span>
              <Flame className={cn("w-3.5 h-3.5", streak > 0 ? "text-amber-600 dark:text-amber-400 fill-amber-500/20" : "text-muted-foreground")} />
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-mono font-medium text-foreground tabular-nums">
                {streak} <span className="text-sm font-sans font-normal text-muted-foreground">days</span>
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                Best: <span className="font-mono">{longestStreak}d</span>
              </p>
            </div>
          </div>

          {/* Metric 2: AI Assistance */}
          <div className="p-4 sm:p-6 space-y-1.5 sm:space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-medium text-foreground">AI assistance</span>
              <Sparkles className="w-3.5 h-3.5 text-muted-foreground" />
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-mono font-medium text-foreground tabular-nums">
                {filteredRequests.length} <span className="text-sm font-sans font-normal text-muted-foreground">actions</span>
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                <span className="font-mono">{creditsUsed}</span> today · <span className="font-mono">{creditsRemaining}</span> left
              </p>
            </div>
          </div>

          {/* Metric 3: Knowledge Library */}
          <div className="p-4 sm:p-6 space-y-1.5 sm:space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-medium text-foreground">Library volume</span>
              <BookOpen className="w-3.5 h-3.5 text-muted-foreground" />
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-mono font-medium text-foreground tabular-nums">
                {documents.length} <span className="text-sm font-sans font-normal text-muted-foreground">docs</span>
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                <span className="font-mono">{totalWords.toLocaleString()}</span> words
              </p>
            </div>
          </div>

          {/* Metric 4: Recall Bank */}
          <div className="p-4 sm:p-6 space-y-1.5 sm:space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-medium text-foreground">Recall bank</span>
              <CreditCard className="w-3.5 h-3.5 text-muted-foreground" />
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-mono font-medium text-foreground tabular-nums">
                {flashcardsCount} <span className="text-sm font-sans font-normal text-muted-foreground">cards</span>
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                Active spaced recall
              </p>
            </div>
          </div>
        </section>

        {/* ── 3. Activity Trends & Daily Quota ────────────────── */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Activity Trends Bar Chart (7 cols) */}
          <div className="lg:col-span-7 rounded-xl border border-border/80 bg-card p-5 sm:p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-foreground tracking-tight">
                  Study activity trend
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Daily AI interactions over {timeRange === "7d" ? "the last 7 days" : timeRange === "30d" ? "the last 30 days" : "recorded history"}
                </p>
              </div>
              <span className="text-[11px] font-mono text-muted-foreground">
                {filteredRequests.length} actions
              </span>
            </div>

            <ActivityTrendsChart data={activityData} />
          </div>

          {/* Daily Quota & Power Status (5 cols) */}
          <div className="lg:col-span-5 rounded-xl border border-border/80 bg-card p-5 sm:p-6 shadow-card space-y-5">
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-xs font-semibold text-foreground">
                  AI Power & Daily Quota
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  {isPro ? "Unlimited" : `${creditsRemaining} left`}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {isPro ? "Pro member tier · 100 actions per day" : "Free tier · 10 actions per day · Resets at 00:00 UTC"}
              </p>
            </div>

            {/* Hairline 2px progress rule */}
            <div className="space-y-1.5">
              <div className="w-full h-1.5 rounded-full bg-secondary overflow-hidden border border-border/40">
                <div
                  className="h-full rounded-full bg-foreground transition-all duration-300"
                  style={{ width: `${Math.min(100, usagePct)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-mono text-muted-foreground">
                <span>{creditsUsed} consumed</span>
                <span>{dailyLimit} limit</span>
              </div>
            </div>

            <div className="border-t border-border/60 pt-4 space-y-3">
              <div className="text-xs space-y-1">
                <p className="font-medium text-foreground">Plan details</p>
                <p className="text-muted-foreground leading-relaxed">
                  {isPro
                    ? "Your account has priority access to high-speed reasoning models with expanded context windows."
                    : "Free accounts receive 10 daily actions across all learning tools. Upgrade anytime for 10× quota and faster models."}
                </p>
              </div>

              {!isPro && (
                <Link href="/pricing" className="block pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full h-8 text-xs font-medium gap-1.5 text-foreground hover:bg-secondary/70 border-border"
                  >
                    <Crown className="w-3.5 h-3.5 text-muted-foreground" />
                    <span>Upgrade to Pro ($9/mo)</span>
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* ── 4. AI Engine Utilization Breakdown ─────────────── */}
        <section className="rounded-xl border border-border/80 bg-card p-5 sm:p-6 shadow-card space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground tracking-tight">
                AI Engine utilization
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Proportion of interactions across the 6 specialized study engines.
              </p>
            </div>
            <span className="text-[11px] font-mono text-muted-foreground">
              {filteredRequests.length} total actions
            </span>
          </div>

          <EngineBreakdownChart data={engineData} total={filteredRequests.length} />
        </section>

        {/* ── 5. Document Knowledge Activity ─────────────────── */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-foreground tracking-tight">
                Document study history
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Recently updated learning materials and their content volume.
              </p>
            </div>
            <Link href="/dashboard" className="text-xs font-medium text-foreground hover:underline inline-flex items-center gap-1">
              <span>View all in library</span>
              <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
            </Link>
          </div>

          {documents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/80 bg-card/40 p-8 text-center">
              <FileText className="w-6 h-6 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-xs font-medium text-foreground">No documents in your workspace</p>
              <p className="text-xs text-muted-foreground mt-0.5 mb-3">Create your first study guide or upload a PDF to track activity.</p>
              <Link href="/dashboard/new">
                <Button size="sm" className="h-7 text-xs font-medium">Create document</Button>
              </Link>
            </div>
          ) : (
            <div className="rounded-xl border border-border/80 bg-card overflow-hidden divide-y divide-border/60">
              {recentDocuments.map((doc) => {
                const wordCount = doc.content ? doc.content.trim().split(/\s+/).filter(Boolean).length : 0;
                return (
                  <Link
                    key={doc.id}
                    href={`/dashboard/${doc.id}`}
                    className="flex items-center justify-between p-3.5 sm:p-4 hover:bg-secondary/40 transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1 pr-4">
                      <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs sm:text-sm font-medium text-foreground group-hover:text-primary transition-colors truncate">
                          {doc.title || "Untitled Document"}
                        </h4>
                        <p className="text-[11px] text-muted-foreground truncate mt-0.5 font-sans">
                          {doc.content ? doc.content.replace(/^#+\s+/gm, "").slice(0, 85) : "Empty document"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 text-xs text-muted-foreground">
                      <span className="font-mono text-[11px] hidden sm:inline">
                        {wordCount.toLocaleString()} words
                      </span>
                      <span className="font-mono text-[11px]">
                        {doc.created_at
                          ? formatDistanceToNow(new Date(doc.updated_at || doc.created_at), { addSuffix: true })
                          : "—"}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-muted-foreground/40 group-hover:text-foreground group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
