"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Zap,
  Brain,
  BookOpen,
  ChevronRight,
  ArrowRight,
  CreditCard,
  GitBranch,
  MessageSquare,
  Crown,
  Flame,
  FileText,
  Search,
  Plus,
  Upload,
  FileQuestion,
  LayoutGrid,
  List,
  Compass,
  ArrowUpRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CreateDocumentDialog } from "@/components/dashboard/create-document-dialog";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface DocumentItem {
  id: string;
  user_id?: string;
  title: string;
  content: string;
  created_at: string | Date;
  updated_at?: string | Date;
}

interface DashboardViewProps {
  user: {
    id: string;
    name?: string;
    email?: string;
    plan_type?: string;
    ai_credits_used_today?: number;
    study_streak?: number;
    longest_streak?: number;
  };
  documents: DocumentItem[];
}

export function DashboardView({ user, documents: initialDocuments }: DashboardViewProps) {
  const router = useRouter();
  const [documents, setDocuments] = useState<DocumentItem[]>(initialDocuments || []);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [openCreateDialog, setOpenCreateDialog] = useState(false);
  const [omniInput, setOmniInput] = useState("");
  const [isUploadingPdf, setIsUploadingPdf] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isPro = user.plan_type === "pro";
  const dailyLimit = isPro ? 100 : 10;
  const creditsUsed = user.ai_credits_used_today || 0;
  const creditsRemaining = Math.max(0, dailyLimit - creditsUsed);
  const usagePct = Math.min(100, Math.round((creditsUsed / dailyLimit) * 100));
  const streak = user.study_streak || 0;
  const longestStreak = user.longest_streak || streak;

  const hours = new Date().getHours();
  const greeting =
    hours < 12 ? "Good morning" : hours < 17 ? "Good afternoon" : "Good evening";
  const firstName = user.name?.split(" ")[0] || "there";

  const mostRecentDoc = documents[0];

  const filteredDocuments = documents.filter((doc) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      doc.title.toLowerCase().includes(q) ||
      (doc.content && doc.content.toLowerCase().includes(q))
    );
  });

  const handleDocumentCreated = (newDoc: DocumentItem) => {
    setDocuments((prev) => [newDoc, ...prev]);
    setOpenCreateDialog(false);
    if (newDoc?.id) {
      router.push(`/dashboard/${newDoc.id}`);
    }
  };

  const handleOmniSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const topic = omniInput.trim();
    if (!topic) return;

    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: topic,
          content: `# ${topic}\n\nNotes and key concepts will appear here.\n`,
        }),
      });
      if (!res.ok) throw new Error();
      const doc = await res.json();
      toast.success("Study workspace created");
      router.push(`/dashboard/${doc.id}`);
    } catch {
      toast.error("Failed to create document");
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== "application/pdf") {
      toast.error("Please upload a PDF file");
      return;
    }

    setIsUploadingPdf(true);
    const toastId = toast.loading("Processing PDF text…");

    try {
      const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
        import.meta.url
      ).toString();

      const buf = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
      let text = "";
      for (let i = 1; i <= Math.min(pdf.numPages, 30); i++) {
        const page = await pdf.getPage(i);
        const tc = await page.getTextContent();
        text += tc.items.map((it: any) => it.str).join(" ") + "\n\n";
      }

      if (!text.trim()) throw new Error("Could not extract readable text from PDF.");

      const title = file.name.replace(/\.[^/.]+$/, "");
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content: text }),
      });

      if (!res.ok) throw new Error("Failed to save imported document.");
      const doc = await res.json();
      toast.success(`Imported "${title}" (${pdf.numPages} pages)`, { id: toastId });
      router.push(`/dashboard/${doc.id}`);
    } catch (err: any) {
      toast.error(err.message || "PDF import failed", { id: toastId });
    } finally {
      setIsUploadingPdf(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const triggerPdfInput = () => {
    fileInputRef.current?.click();
  };

  const handleLaunchStudio = (action: string) => {
    if (mostRecentDoc) {
      router.push(`/dashboard/${mostRecentDoc.id}?action=${action}`);
    } else {
      setOpenCreateDialog(true);
    }
  };

  const weekDays = ["M", "T", "W", "T", "F", "S", "S"];
  const currentDayIndex = (new Date().getDay() + 6) % 7;

  return (
    <div className="min-h-full pb-20">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handlePdfUpload}
        accept=".pdf"
        className="hidden"
      />

      <CreateDocumentDialog
        open={openCreateDialog}
        onOpenChange={setOpenCreateDialog}
        onDocumentCreated={handleDocumentCreated}
      >
        <span className="hidden" />
      </CreateDocumentDialog>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
        {/* ── 1. Open Editorial Desk & Command Bar ────────────── */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-mono text-muted-foreground tracking-wide mb-1.5">
                {new Date().toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl text-foreground font-normal tracking-tight">
                {greeting}, {firstName}
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                {documents.length} {documents.length === 1 ? "document" : "documents"} in your workspace · {streak}-day study streak
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={triggerPdfInput}
                disabled={isUploadingPdf}
                className="h-8.5 gap-2 text-xs font-medium rounded-lg border-border hover:bg-secondary/70 transition-colors"
              >
                <Upload className="w-3.5 h-3.5 text-muted-foreground" />
                <span>Import PDF</span>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => setOpenCreateDialog(true)}
                className="h-8.5 gap-2 text-xs font-medium rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New document</span>
              </Button>
            </div>
          </div>

          {/* Minimalist Command & Search Input */}
          <form onSubmit={handleOmniSubmit} className="relative max-w-2xl">
            <div className="relative flex items-center">
              <Search className="absolute left-3.5 w-4 h-4 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={omniInput}
                onChange={(e) => setOmniInput(e.target.value)}
                placeholder="Search library or type a new topic to study…"
                className="w-full h-10 pl-10 pr-20 rounded-lg border border-border/80 bg-background text-foreground placeholder:text-muted-foreground/60 text-xs sm:text-sm focus:outline-none focus:ring-1 focus:ring-foreground/20 focus:border-foreground/30 transition-all shadow-subtle"
              />
              <Button
                type="submit"
                size="sm"
                disabled={!omniInput.trim()}
                className="absolute right-1 h-8 px-2.5 rounded-md text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-30"
              >
                Create
              </Button>
            </div>
          </form>
        </section>

        {/* ── 2. The Learning Workbench ───────────────────────── */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Active Workspace / Spotlight (7 cols) */}
          <div className="lg:col-span-7">
            {mostRecentDoc ? (
              <div className="rounded-xl border border-border/80 bg-card p-6 shadow-card hover:border-foreground/20 transition-all group">
                <div className="flex items-center justify-between text-xs text-muted-foreground mb-3">
                  <span className="flex items-center gap-1.5 font-medium text-foreground">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Active document
                  </span>
                  <span className="font-mono text-[11px]">
                    {mostRecentDoc.created_at
                      ? formatDistanceToNow(new Date(mostRecentDoc.updated_at || mostRecentDoc.created_at), { addSuffix: true })
                      : "Recently"}
                  </span>
                </div>

                <Link href={`/dashboard/${mostRecentDoc.id}`}>
                  <h3 className="font-serif text-xl sm:text-2xl text-foreground font-normal tracking-tight group-hover:text-primary transition-colors flex items-baseline justify-between gap-2">
                    <span className="line-clamp-2">{mostRecentDoc.title || "Untitled Document"}</span>
                    <ArrowUpRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                  </h3>
                </Link>

                <p className="text-xs sm:text-sm text-muted-foreground mt-2.5 line-clamp-3 leading-relaxed font-sans">
                  {mostRecentDoc.content
                    ? mostRecentDoc.content.replace(/^#+\s+/gm, "").slice(0, 220) + "…"
                    : "No notes yet. Click to start writing or upload a PDF."}
                </p>

                <div className="mt-5 pt-4 border-t border-border/60 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link href={`/dashboard/${mostRecentDoc.id}?action=summarize`}>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-foreground bg-secondary/80 hover:bg-secondary border border-border/50 transition-colors">
                        <Sparkles className="w-3 h-3 text-muted-foreground" />
                        Summarize
                      </span>
                    </Link>
                    <Link href={`/dashboard/${mostRecentDoc.id}?action=flashcards`}>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-foreground bg-secondary/80 hover:bg-secondary border border-border/50 transition-colors">
                        <CreditCard className="w-3 h-3 text-muted-foreground" />
                        Flashcards
                      </span>
                    </Link>
                    <Link href={`/dashboard/${mostRecentDoc.id}?action=mindmap`}>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-foreground bg-secondary/80 hover:bg-secondary border border-border/50 transition-colors">
                        <GitBranch className="w-3 h-3 text-muted-foreground" />
                        Mind Map
                      </span>
                    </Link>
                    <Link href={`/dashboard/${mostRecentDoc.id}?action=chat`}>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-foreground bg-secondary/80 hover:bg-secondary border border-border/50 transition-colors">
                        <MessageSquare className="w-3 h-3 text-muted-foreground" />
                        Tutor
                      </span>
                    </Link>
                  </div>

                  <Link href={`/dashboard/${mostRecentDoc.id}`} className="ml-auto">
                    <Button variant="ghost" size="sm" className="h-7 px-2 text-xs font-medium gap-1 text-foreground">
                      <span>Open</span>
                      <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border/80 bg-card/60 p-8 text-center sm:text-left">
                <div className="w-9 h-9 rounded-lg bg-secondary border border-border/60 flex items-center justify-center mb-3 text-foreground mx-auto sm:mx-0">
                  <Compass className="w-4 h-4" />
                </div>
                <h3 className="text-base font-semibold text-foreground">Your workspace is ready</h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-md leading-relaxed">
                  StudyOS helps you read, deconstruct, and master complex subjects. Create a document or import a PDF to begin.
                </p>
                <div className="mt-4 flex flex-wrap gap-2 justify-center sm:justify-start">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setOpenCreateDialog(true)}
                    className="h-8 gap-1.5 text-xs font-medium rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New document
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={triggerPdfInput}
                    className="h-8 gap-1.5 text-xs font-medium rounded-lg"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Import PDF
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Rhythm & Quota (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-border/80 bg-card p-5 shadow-card space-y-4">
              {/* Study Rhythm */}
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-foreground">
                    <Flame className={cn("w-3.5 h-3.5", streak > 0 ? "text-amber-600 dark:text-amber-400 fill-amber-500/20" : "text-muted-foreground")} />
                    Study rhythm
                  </span>
                  <span className="font-mono text-xs text-foreground font-medium">
                    {streak} {streak === 1 ? "day" : "days"} <span className="text-muted-foreground text-[10px]">· Best: {longestStreak}d</span>
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between gap-1 text-center">
                  {weekDays.map((day, idx) => {
                    const isToday = idx === currentDayIndex;
                    const isActive = streak > 0 && idx <= currentDayIndex && idx >= Math.max(0, currentDayIndex - streak + 1);
                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                        <span className={cn("text-[10px] font-mono", isToday ? "text-foreground font-semibold" : "text-muted-foreground/60")}>
                          {day}
                        </span>
                        <div
                          className={cn(
                            "w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-medium transition-colors",
                            isActive
                              ? "bg-amber-600 dark:bg-amber-500 text-white font-bold"
                              : isToday
                              ? "border border-foreground/30 text-foreground bg-secondary/50"
                              : "bg-secondary/40 text-muted-foreground/40 border border-border/40"
                          )}
                        >
                          {isActive ? "•" : "·"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-border/60 pt-3.5">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-muted-foreground">Daily AI actions</span>
                  <span className="font-mono text-[11px] text-foreground font-medium">
                    {isPro ? "Unlimited" : `${creditsRemaining} left`}
                  </span>
                </div>

                {!isPro && (
                  <div className="w-full h-1.5 rounded-full bg-secondary overflow-hidden border border-border/40">
                    <div
                      className="h-full rounded-full bg-foreground transition-all duration-300"
                      style={{ width: `${Math.min(100, usagePct)}%` }}
                    />
                  </div>
                )}

                <div className="mt-2.5 flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground/80 font-mono">
                    {isPro ? "Pro plan" : `${creditsUsed} of ${dailyLimit} used today`}
                  </span>
                  {!isPro && (
                    <Link href="/pricing" className="text-foreground hover:underline font-medium inline-flex items-center gap-0.5">
                      <span>Upgrade to Pro</span>
                      <ChevronRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 3. Editorial Learning Instruments ───────────────── */}
        <section className="space-y-4 pt-2">
          <div>
            <h2 className="text-base font-semibold text-foreground tracking-tight">
              Learning instruments
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Dedicated engines to synthesize, deconstruct, and test your comprehension.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {/* 1. Summarizer */}
            <div
              onClick={() => handleLaunchStudio("summarize")}
              className="p-4 rounded-xl border border-border/80 bg-card hover:border-foreground/30 transition-all duration-150 cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="w-7 h-7 rounded-lg bg-secondary border border-border/60 flex items-center justify-center text-foreground mb-2.5 group-hover:border-foreground/30 transition-colors">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                  Synthesizer
                </h3>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Condense dense chapters and transcripts into core theses, key takeaways, and structured outlines.
                </p>
              </div>
              <div className="pt-3 mt-3 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground group-hover:text-foreground transition-colors font-medium">
                <span>Synthesize notes</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>

            {/* 2. Explainer */}
            <div
              onClick={() => handleLaunchStudio("explain")}
              className="p-4 rounded-xl border border-border/80 bg-card hover:border-foreground/30 transition-all duration-150 cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="w-7 h-7 rounded-lg bg-secondary border border-border/60 flex items-center justify-center text-foreground mb-2.5 group-hover:border-foreground/30 transition-colors">
                  <Brain className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                  Concept explainer
                </h3>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Deconstruct difficult formulas, theorems, and theories using the Feynman technique and mental models.
                </p>
              </div>
              <div className="pt-3 mt-3 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground group-hover:text-foreground transition-colors font-medium">
                <span>Explain concepts</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>

            {/* 3. Flashcards */}
            <div
              onClick={() => handleLaunchStudio("flashcards")}
              className="p-4 rounded-xl border border-border/80 bg-card hover:border-foreground/30 transition-all duration-150 cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="w-7 h-7 rounded-lg bg-secondary border border-border/60 flex items-center justify-center text-foreground mb-2.5 group-hover:border-foreground/30 transition-colors">
                  <CreditCard className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                  Smart flashcards
                </h3>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Auto-generate active recall flashcards with SuperMemo SM-2 spaced repetition review intervals.
                </p>
              </div>
              <div className="pt-3 mt-3 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground group-hover:text-foreground transition-colors font-medium">
                <span>Practice flashcards</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>

            {/* 4. MCQs / Practice Exam */}
            <div
              onClick={() => handleLaunchStudio("questions")}
              className="p-4 rounded-xl border border-border/80 bg-card hover:border-foreground/30 transition-all duration-150 cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="w-7 h-7 rounded-lg bg-secondary border border-border/60 flex items-center justify-center text-foreground mb-2.5 group-hover:border-foreground/30 transition-colors">
                  <FileQuestion className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                  Practice exam
                </h3>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Test your mastery with diagnostic multiple choice questions and detailed answer rationales.
                </p>
              </div>
              <div className="pt-3 mt-3 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground group-hover:text-foreground transition-colors font-medium">
                <span>Take quiz</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>

            {/* 5. Mind Map */}
            <div
              onClick={() => handleLaunchStudio("mindmap")}
              className="p-4 rounded-xl border border-border/80 bg-card hover:border-foreground/30 transition-all duration-150 cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="w-7 h-7 rounded-lg bg-secondary border border-border/60 flex items-center justify-center text-foreground mb-2.5 group-hover:border-foreground/30 transition-colors">
                  <GitBranch className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                  Concept mind map
                </h3>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Visualize hierarchical relationships, dependencies, and concept connections in an interactive diagram.
                </p>
              </div>
              <div className="pt-3 mt-3 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground group-hover:text-foreground transition-colors font-medium">
                <span>Explore tree</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>

            {/* 6. AI Tutor */}
            <div
              onClick={() => handleLaunchStudio("chat")}
              className="p-4 rounded-xl border border-border/80 bg-card hover:border-foreground/30 transition-all duration-150 cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="w-7 h-7 rounded-lg bg-secondary border border-border/60 flex items-center justify-center text-foreground mb-2.5 group-hover:border-foreground/30 transition-colors">
                  <MessageSquare className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                  Socratic tutor
                </h3>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Engage in an interactive Socratic dialogue to test your understanding, resolve doubts, and explore nuance.
                </p>
              </div>
              <div className="pt-3 mt-3 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground group-hover:text-foreground transition-colors font-medium">
                <span>Ask tutor</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>
          </div>
        </section>

        {/* ── 4. Study Library ────────────────────────────────── */}
        <section className="space-y-4 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-foreground tracking-tight flex items-center gap-2">
                <span>Library</span>
                <span className="text-xs font-mono text-muted-foreground font-normal">
                  ({documents.length})
                </span>
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                All study notes, uploaded PDFs, and synthesized materials.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-60">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter library…"
                  className="w-full h-8 pl-8 pr-7 rounded-md border border-border/80 bg-background text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-foreground/20"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs"
                  >
                    ×
                  </button>
                )}
              </div>

              <div className="flex items-center border border-border/80 rounded-md p-0.5 bg-secondary/50">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-label="Grid view"
                  className={cn(
                    "p-1 rounded text-xs transition-colors",
                    viewMode === "grid"
                      ? "bg-background text-foreground shadow-2xs font-medium"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-label="List view"
                  className={cn(
                    "p-1 rounded text-xs transition-colors",
                    viewMode === "list"
                      ? "bg-background text-foreground shadow-2xs font-medium"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>

              <Button
                size="sm"
                onClick={() => setOpenCreateDialog(true)}
                className="h-8 gap-1.5 text-xs font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">New</span>
              </Button>
            </div>
          </div>

          {filteredDocuments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/80 bg-card/40 p-10 text-center">
              <FileText className="w-7 h-7 text-muted-foreground/40 mx-auto mb-2.5" />
              <h3 className="text-xs font-medium text-foreground">
                {searchQuery ? "No matching documents found" : "No documents in your library"}
              </h3>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1 mb-3">
                {searchQuery
                  ? "Try searching with different terms or clear the filter."
                  : "Create your first document or upload notes to start studying."}
              </p>
              {searchQuery ? (
                <Button variant="outline" size="sm" onClick={() => setSearchQuery("")} className="text-xs h-7">
                  Clear filter
                </Button>
              ) : (
                <Button size="sm" onClick={() => setOpenCreateDialog(true)} className="text-xs h-7 gap-1">
                  <Plus className="w-3.5 h-3.5" />
                  Create document
                </Button>
              )}
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredDocuments.map((doc) => {
                const wordCount = doc.content ? doc.content.trim().split(/\s+/).filter(Boolean).length : 0;
                return (
                  <Link
                    key={doc.id}
                    href={`/dashboard/${doc.id}`}
                    className="p-5 rounded-xl border border-border/80 bg-card hover:border-foreground/30 transition-all duration-150 group flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground mb-2">
                        <span>{wordCount} words</span>
                        <span>
                          {doc.created_at
                            ? formatDistanceToNow(new Date(doc.updated_at || doc.created_at), { addSuffix: true })
                            : "—"}
                        </span>
                      </div>

                      <h3 className="font-serif text-base text-foreground font-normal tracking-tight group-hover:text-primary transition-colors line-clamp-1">
                        {doc.title || "Untitled Document"}
                      </h3>

                      <p className="text-xs text-muted-foreground mt-2 line-clamp-3 leading-relaxed font-sans">
                        {doc.content
                          ? doc.content.replace(/^#+\s+/gm, "").slice(0, 150) + "…"
                          : "Empty document."}
                      </p>
                    </div>

                    <div className="pt-4 mt-4 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground group-hover:text-foreground transition-colors font-medium">
                      <span>Read notes</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-border/80 bg-card overflow-hidden divide-y divide-border/60">
              {filteredDocuments.map((doc) => {
                const wordCount = doc.content ? doc.content.trim().split(/\s+/).filter(Boolean).length : 0;
                return (
                  <Link
                    key={doc.id}
                    href={`/dashboard/${doc.id}`}
                    className="flex items-center justify-between p-3.5 hover:bg-secondary/40 transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1 pr-4">
                      <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs sm:text-sm font-medium text-foreground group-hover:text-primary transition-colors truncate">
                          {doc.title || "Untitled Document"}
                        </h4>
                        <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                          {doc.content ? doc.content.replace(/^#+\s+/gm, "").slice(0, 90) : "No notes yet"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 text-xs text-muted-foreground">
                      <span className="font-mono text-[11px] hidden sm:inline">
                        {wordCount} words
                      </span>
                      <span className="font-mono text-[11px] hidden md:inline">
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
