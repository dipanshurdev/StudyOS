"use client";

import { useState, useRef, useMemo, useEffect, useCallback } from "react";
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
  Star,
  Clock,
  RefreshCw,
  ArrowDownUp,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CreateDocumentDialog } from "@/components/dashboard/create-document-dialog";
import { useWorkspacePreferences } from "@/hooks/use-workspace-preferences";
import {
  extractDocumentPreview,
  filterAndSortLibraryDocuments,
  getDocumentExcerpt,
  getDocumentWordCount,
  type LibraryDocumentItem,
  type LibraryFilter,
  type LibrarySort,
} from "@/lib/library";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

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
  documents: LibraryDocumentItem[];
}

export function DashboardView({ user, documents: initialDocuments }: DashboardViewProps) {
  const router = useRouter();
  const [documents, setDocuments] = useState<LibraryDocumentItem[]>(initialDocuments || []);
  const [searchQuery, setSearchQuery] = useState("");
  const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>("all");
  const [librarySort, setLibrarySort] = useState<LibrarySort>("recent");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [isRefreshingLibrary, setIsRefreshingLibrary] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [openCreateDialog, setOpenCreateDialog] = useState(false);
  const [omniInput, setOmniInput] = useState("");
  const [isUploadingPdf, setIsUploadingPdf] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { prefs, isHydrated, toggleFavorite } = useWorkspacePreferences(user.id);
  const isPreviewWorkspace = user.id === "preview-user-123";

  useEffect(() => {
    setDocuments(initialDocuments || []);
  }, [initialDocuments]);

  const isPro = user.plan_type === "pro" || user.plan_type === "enterprise";
  const dailyLimit = user.plan_type === "enterprise" ? 999 : user.plan_type === "pro" ? 100 : 10;
  const creditsUsed = user.ai_credits_used_today || 0;
  const creditsRemaining = Math.max(0, dailyLimit - creditsUsed);
  const usagePct = Math.min(100, Math.round((creditsUsed / dailyLimit) * 100));
  const streak = user.study_streak || 0;
  const longestStreak = user.longest_streak || streak;

  const hours = new Date().getHours();
  const greeting =
    hours < 12 ? "Good morning" : hours < 17 ? "Good afternoon" : "Good evening";
  const firstName = user.name?.split(" ")[0] || "there";

  const favoriteIds = useMemo(
    () => new Set(isHydrated ? prefs.favoriteDocIds : []),
    [isHydrated, prefs.favoriteDocIds]
  );

  const recentMap = useMemo(() => {
    const map = new Map<string, number>();
    if (isHydrated) {
      for (const entry of prefs.recentDocs) {
        map.set(entry.id, entry.openedAt);
      }
    }
    return map;
  }, [isHydrated, prefs.recentDocs]);

  const favoritesCount = useMemo(
    () => documents.filter((doc) => favoriteIds.has(doc.id)).length,
    [documents, favoriteIds]
  );

  const recentCount = useMemo(
    () => documents.filter((doc) => recentMap.has(doc.id)).length,
    [documents, recentMap]
  );

  const mostRecentDoc = documents[0];

  const filteredDocuments = useMemo(
    () =>
      filterAndSortLibraryDocuments({
        documents,
        filter: libraryFilter,
        sort: librarySort,
        searchQuery,
        favoriteIds,
        recentMap,
      }),
    [documents, libraryFilter, librarySort, searchQuery, favoriteIds, recentMap]
  );

  const handleRefreshLibrary = useCallback(async () => {
    if (isPreviewWorkspace) {
      toast.success("Library metadata synced");
      return;
    }

    setIsRefreshingLibrary(true);
    setLibraryError(null);
    try {
      // Uses metadata-only sidebar view (?view=sidebar) rather than fetching full document bodies.
      const res = await fetch("/api/documents?view=sidebar");
      if (!res.ok) {
        throw new Error("Could not sync library metadata.");
      }
      const data = await res.json();
      const incoming = Array.isArray(data?.documents) ? data.documents : [];
      setDocuments((prev) => {
        const prevMap = new Map(prev.map((d) => [d.id, d]));
        return incoming.map((meta: any) => {
          const existing = prevMap.get(meta.id);
          return {
            id: meta.id,
            title: meta.title || "Untitled Document",
            created_at: meta.created_at,
            updated_at: meta.updated_at,
            wordCount: existing?.wordCount,
            excerpt: existing?.excerpt,
            content: existing?.content,
          };
        });
      });
      toast.success("Library metadata refreshed");
    } catch (err: any) {
      const msg = err?.message || "Failed to refresh document library.";
      setLibraryError(msg);
      toast.error(msg);
    } finally {
      setIsRefreshingLibrary(false);
    }
  }, [isPreviewWorkspace]);

  const handleToggleFavorite = (
    e: React.MouseEvent,
    docId: string,
    title: string
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const isNowFavorite = toggleFavorite(docId);
    toast.success(
      isNowFavorite
        ? `Starred "${title || "Untitled Document"}"`
        : `Removed "${title || "Untitled Document"}" from favorites`
    );
  };

  const handleDocumentCreated = (newDoc: LibraryDocumentItem) => {
    const preview = extractDocumentPreview(newDoc.content);
    setDocuments((prev) => [
      {
        ...newDoc,
        wordCount: newDoc.wordCount ?? preview.wordCount,
        excerpt: newDoc.excerpt ?? preview.excerpt,
      },
      ...prev,
    ]);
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
        {/* ── 1. Workspace Desk & Command Bar ──────────────────── */}
        <section className="space-y-5 pb-2 border-b-2 border-[var(--nb-border-subtle)]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-mono text-muted-foreground mb-1.5">
                {new Date().toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl text-foreground font-bold tracking-tight">
                {greeting}, {firstName}
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                <span className="font-mono font-bold text-foreground">{documents.length}</span>{" "}
                {documents.length === 1 ? "document" : "documents"} in workspace ·{" "}
                <span className="font-mono font-bold text-[var(--nb-orange)]">{streak}d</span> study streak
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={triggerPdfInput}
                disabled={isUploadingPdf}
                className="h-9 gap-2 text-xs font-bold"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import PDF</span>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => setOpenCreateDialog(true)}
                className="h-9 gap-2 text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New document</span>
              </Button>
            </div>
          </div>

          {/* Sharp Command & Topic Create Bar */}
          <form onSubmit={handleOmniSubmit} className="relative max-w-2xl pb-4">
            <div className="relative flex items-center">
              <Search className="absolute left-3.5 w-4 h-4 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={omniInput}
                onChange={(e) => setOmniInput(e.target.value)}
                placeholder="Type a new study topic to launch a notebook…"
                className="w-full h-11 pl-10 pr-24 rounded-[4px] border-2 border-[var(--nb-border)] bg-card text-foreground placeholder:text-muted-foreground/70 text-xs sm:text-sm font-medium focus:outline-none focus:border-primary focus:ring-2 focus:ring-ring/35 transition-all shadow-nb-xs"
              />
              <Button
                type="submit"
                size="sm"
                disabled={!omniInput.trim()}
                className="absolute right-1.5 h-8 px-3 text-xs font-bold"
              >
                Create
              </Button>
            </div>
          </form>
        </section>

        {/* ── 2. The Learning Workbench (Asymmetric Split) ─────── */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Active Workspace / Spotlight (7 cols) */}
          <div className="lg:col-span-7 flex">
            {mostRecentDoc ? (
              <div className="w-full rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb flex flex-col justify-between overflow-hidden group">
                <div>
                  <div className="h-1.5 bg-primary border-b-2 border-[var(--nb-border)]" />
                  <div className="p-5 sm:p-6">
                    <div className="flex items-center justify-between text-xs text-muted-foreground mb-3">
                      <span className="inline-flex items-center gap-2 font-mono text-[11px] font-bold text-foreground">
                        <span className="w-2 h-2 rounded-[1px] bg-[var(--nb-orange)] border border-[var(--nb-border)]" />
                        ACTIVE DOCUMENT
                      </span>
                      <span className="font-mono text-[11px]">
                        {mostRecentDoc.created_at
                          ? formatDistanceToNow(new Date(mostRecentDoc.updated_at || mostRecentDoc.created_at), { addSuffix: true })
                          : "Recently"}
                      </span>
                    </div>

                    <Link href={isPreviewWorkspace ? "/preview/document" : `/dashboard/${mostRecentDoc.id}`}>
                      <h3 className="font-display text-xl sm:text-2xl text-foreground font-bold tracking-tight group-hover:text-primary transition-colors flex items-baseline justify-between gap-2">
                        <span className="line-clamp-2">{mostRecentDoc.title || "Untitled Document"}</span>
                        <ArrowUpRight className="w-4 h-4 text-foreground/60 group-hover:text-primary shrink-0" />
                      </h3>
                    </Link>

                    <p className="text-xs sm:text-sm text-muted-foreground mt-2.5 line-clamp-3 leading-relaxed font-sans">
                      {getDocumentExcerpt(mostRecentDoc, 220) ||
                        "No notes yet. Click to start writing or upload a PDF."}
                    </p>
                  </div>
                </div>

                <div className="px-5 py-3.5 sm:px-6 bg-secondary/50 border-t-2 border-[var(--nb-border-subtle)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link href={isPreviewWorkspace ? "/preview/document?action=summarize" : `/dashboard/${mostRecentDoc.id}?action=summarize`}>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-xs font-bold text-foreground bg-card hover:bg-primary hover:text-primary-foreground border border-[var(--nb-border)] transition-colors">
                        <Sparkles className="w-3 h-3" />
                        Summarize
                      </span>
                    </Link>
                    <Link href={isPreviewWorkspace ? "/preview/document?action=flashcards" : `/dashboard/${mostRecentDoc.id}?action=flashcards`}>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-xs font-bold text-foreground bg-card hover:bg-primary hover:text-primary-foreground border border-[var(--nb-border)] transition-colors">
                        <CreditCard className="w-3 h-3" />
                        Flashcards
                      </span>
                    </Link>
                    <Link href={isPreviewWorkspace ? "/preview/document?action=mindmap" : `/dashboard/${mostRecentDoc.id}?action=mindmap`}>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-xs font-bold text-foreground bg-card hover:bg-primary hover:text-primary-foreground border border-[var(--nb-border)] transition-colors">
                        <GitBranch className="w-3 h-3" />
                        Mind Map
                      </span>
                    </Link>
                    <Link href={isPreviewWorkspace ? "/preview/document?action=chat" : `/dashboard/${mostRecentDoc.id}?action=chat`}>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-xs font-bold text-foreground bg-card hover:bg-primary hover:text-primary-foreground border border-[var(--nb-border)] transition-colors">
                        <MessageSquare className="w-3 h-3" />
                        Tutor
                      </span>
                    </Link>
                  </div>

                  <Link href={isPreviewWorkspace ? "/preview/document" : `/dashboard/${mostRecentDoc.id}`} className="ml-auto">
                    <Button variant="ghost" size="sm" className="h-7 px-2 text-xs font-bold gap-1 text-foreground">
                      <span>Open</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="w-full rounded-[4px] border-2 border-dashed border-[var(--nb-border-subtle)] bg-card p-8 text-center sm:text-left flex flex-col justify-center">
                <div className="w-9 h-9 rounded-[4px] bg-secondary border-2 border-[var(--nb-border)] flex items-center justify-center mb-3 text-foreground mx-auto sm:mx-0">
                  <Compass className="w-4 h-4" />
                </div>
                <h3 className="font-display text-base font-bold text-foreground">Your workspace is ready</h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-md leading-relaxed">
                  StudyOS helps you read, deconstruct, and master complex subjects. Create a document or import a PDF to begin.
                </p>
                <div className="mt-4 flex flex-wrap gap-2 justify-center sm:justify-start">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setOpenCreateDialog(true)}
                    className="h-8 gap-1.5 text-xs font-bold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New document
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={triggerPdfInput}
                    className="h-8 gap-1.5 text-xs font-bold"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Import PDF
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Rhythm & Quota (5 cols) */}
          <div className="lg:col-span-5 flex">
            <div className="w-full rounded-[4px] border-2 border-[var(--nb-border)] bg-card p-5 shadow-nb flex flex-col justify-between space-y-5">
              {/* Study Rhythm */}
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-display font-bold text-foreground">
                    <Flame className={cn("w-4 h-4", streak > 0 ? "text-[var(--nb-orange)] fill-[var(--nb-orange)]/25" : "text-muted-foreground")} />
                    Study rhythm
                  </span>
                  <span className="font-mono text-xs text-foreground font-bold">
                    {streak} {streak === 1 ? "day" : "days"}{" "}
                    <span className="text-muted-foreground font-normal text-[10px]">· Best: {longestStreak}d</span>
                  </span>
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-1.5 text-center">
                  {weekDays.map((day, idx) => {
                    const isToday = idx === currentDayIndex;
                    const isActive = streak > 0 && idx <= currentDayIndex && idx >= Math.max(0, currentDayIndex - streak + 1);
                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center gap-1.5">
                        <span className={cn("text-[10px] font-mono", isToday ? "text-foreground font-bold" : "text-muted-foreground")}>
                          {day}
                        </span>
                        <div
                          className={cn(
                            "w-7 h-7 rounded-[3px] flex items-center justify-center text-[11px] font-mono font-bold transition-colors border-2",
                            isActive
                              ? "bg-[var(--nb-orange)] text-[#171717] border-[var(--nb-border)]"
                              : isToday
                              ? "border-[var(--nb-border)] text-foreground bg-secondary"
                              : "bg-secondary/60 text-muted-foreground border-[var(--nb-border-subtle)]"
                          )}
                        >
                          {isActive ? "✓" : "·"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="border-t-2 border-[var(--nb-border-subtle)] pt-4">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-bold text-foreground">Daily AI actions</span>
                  <span className="font-mono text-xs text-foreground font-bold">
                    {isPro ? "Unlimited" : `${creditsRemaining} left`}
                  </span>
                </div>

                {!isPro && (
                  <div className="w-full h-2.5 rounded-[2px] bg-secondary overflow-hidden border-2 border-[var(--nb-border)]">
                    <div
                      className="h-full bg-[var(--nb-orange)] transition-all duration-300"
                      style={{ width: `${Math.min(100, usagePct)}%` }}
                    />
                  </div>
                )}

                <div className="mt-2.5 flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground font-mono">
                    {isPro ? "Pro plan" : `${creditsUsed} of ${dailyLimit} used today`}
                  </span>
                  {!isPro && (
                    <Link href="/pricing" className="text-primary hover:underline font-bold inline-flex items-center gap-0.5">
                      <span>Upgrade to Pro</span>
                      <ChevronRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 3. Structured Learning Instruments Matrix ───────── */}
        <section id="ai-studio" className="space-y-4 pt-2 scroll-mt-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-foreground tracking-tight">
                Learning instruments
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Six dedicated engines attached to every document in your library.
              </p>
            </div>
          </div>

          <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 overflow-hidden">
            {[
              {
                action: "summarize",
                icon: Sparkles,
                title: "Synthesizer",
                desc: "Condense dense chapters and transcripts into core theses and structured outlines.",
                cta: "Synthesize notes",
              },
              {
                action: "explain",
                icon: Brain,
                title: "Concept explainer",
                desc: "Deconstruct formulas, theorems, and theories using clear mental models.",
                cta: "Explain concepts",
              },
              {
                action: "flashcards",
                icon: CreditCard,
                title: "Smart flashcards",
                desc: "Generate active recall decks with SM-2 spaced repetition intervals.",
                cta: "Practice flashcards",
              },
              {
                action: "questions",
                icon: FileQuestion,
                title: "Practice exam",
                desc: "Test mastery with diagnostic multiple choice questions and answer rationales.",
                cta: "Take quiz",
              },
              {
                action: "mindmap",
                icon: GitBranch,
                title: "Concept mind map",
                desc: "Visualize hierarchical relationships and dependencies across branches.",
                cta: "Explore tree",
              },
              {
                action: "chat",
                icon: MessageSquare,
                title: "Socratic tutor",
                desc: "Engage in focused dialogue to resolve doubts and drill weak spots.",
                cta: "Ask tutor",
              },
            ].map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.action}
                  type="button"
                  onClick={() => handleLaunchStudio(tool.action)}
                  className="p-5 text-left border-b border-[var(--nb-border-subtle)] last:border-b-0 md:[&:nth-last-child(-n+2)]:border-b-0 lg:[&:nth-last-child(-n+3)]:border-b-0 md:odd:border-r lg:odd:border-r-0 lg:[&:not(:nth-child(3n))]:border-r border-[var(--nb-border-subtle)] hover:bg-secondary/70 transition-colors cursor-pointer group flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="w-8 h-8 rounded-[3px] bg-secondary border-2 border-[var(--nb-border)] flex items-center justify-center text-primary mb-3 group-hover:bg-[var(--nb-orange)] group-hover:text-[#171717] transition-colors">
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="font-display text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                      {tool.title}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      {tool.desc}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                    <span>{tool.cta}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* ── 4. Study Library ────────────────────────────────── */}
        <section id="library" className="space-y-5 pt-2 scroll-mt-6">
          {/* Header Row */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b-2 border-[var(--nb-border-subtle)]">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-foreground tracking-tight">
                  Study Library
                </h2>
                <Badge variant="orange" className="font-mono text-[11px]">
                  {documents.length} {documents.length === 1 ? "note" : "notes"}
                </Badge>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Browse, filter, star, and jump straight into any study guide or lecture note.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRefreshLibrary}
                disabled={isRefreshingLibrary}
                aria-label="Refresh library metadata"
                className="gap-1.5 text-xs"
              >
                <RefreshCw
                  className={cn(
                    "w-3.5 h-3.5",
                    isRefreshingLibrary && "animate-spin"
                  )}
                />
                <span>Refresh</span>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => setOpenCreateDialog(true)}
                className="gap-1.5 text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New document</span>
              </Button>
            </div>
          </div>

          {/* Filter Tabs + Search + Sort + Grid/List Controls */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* All / Favorites / Recent Filter Tabs */}
            <div
              role="tablist"
              aria-label="Filter library documents"
              className="inline-flex items-center gap-1 p-1 rounded-[4px] border-2 border-[var(--nb-border)] bg-secondary shadow-nb-xs self-start flex-wrap"
            >
              {(
                [
                  { id: "all" as const, label: "All", count: documents.length },
                  {
                    id: "favorites" as const,
                    label: "Favorites",
                    count: favoritesCount,
                    icon: Star,
                  },
                  {
                    id: "recent" as const,
                    label: "Recent",
                    count: recentCount,
                    icon: Clock,
                  },
                ] as const
              ).map((tab) => {
                const active = libraryFilter === tab.id;
                const Icon = "icon" in tab ? tab.icon : null;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setLibraryFilter(tab.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] text-xs font-bold transition-all cursor-pointer touch-manipulation",
                      active
                        ? "bg-primary text-primary-foreground border border-[var(--nb-border)] shadow-nb-xs"
                        : "border border-transparent text-muted-foreground hover:text-foreground hover:bg-card"
                    )}
                  >
                    {Icon && (
                      <Icon
                        className={cn(
                          "w-3.5 h-3.5",
                          active && tab.id === "favorites" && "fill-current"
                        )}
                      />
                    )}
                    <span>{tab.label}</span>
                    <span
                      className={cn(
                        "font-mono text-[10px] px-1.5 py-0.2 rounded-[2px]",
                        active
                          ? "bg-background/20 text-primary-foreground"
                          : "bg-card text-muted-foreground"
                      )}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search, Sort & View Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px] sm:w-56">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter library…"
                  aria-label="Filter library documents"
                  className="w-full h-9 pl-8.5 pr-8 rounded-[4px] border-2 border-[var(--nb-border)] bg-card text-xs font-medium text-foreground placeholder:text-muted-foreground/70 shadow-nb-xs focus:outline-none focus:border-primary focus:ring-2 focus:ring-ring/35"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-sm font-bold cursor-pointer"
                  >
                    ×
                  </button>
                )}
              </div>

              {/* Sort selector */}
              <div
                role="group"
                aria-label="Sort library documents"
                className="inline-flex items-center gap-1 rounded-[4px] border-2 border-[var(--nb-border)] bg-card p-1 shadow-nb-xs"
              >
                <ArrowDownUp className="w-3.5 h-3.5 text-muted-foreground ml-1.5 mr-0.5 shrink-0" />
                {(
                  [
                    { id: "recent" as const, label: "Recent" },
                    { id: "title" as const, label: "Title" },
                    { id: "words" as const, label: "Words" },
                  ] as const
                ).map((opt) => {
                  const active = librarySort === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setLibrarySort(opt.id)}
                      className={cn(
                        "px-2.5 py-1 rounded-[2px] text-[11px] font-bold transition-colors cursor-pointer",
                        active
                          ? "bg-[var(--nb-orange)] text-[#171717] border border-[var(--nb-border)]"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* Grid / List View Switcher */}
              <div className="inline-flex items-center rounded-[4px] border-2 border-[var(--nb-border)] bg-card p-1 shadow-nb-xs">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-label="Grid view"
                  aria-pressed={viewMode === "grid"}
                  className={cn(
                    "p-1.5 rounded-[2px] text-xs transition-colors cursor-pointer",
                    viewMode === "grid"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-label="List view"
                  aria-pressed={viewMode === "list"}
                  className={cn(
                    "p-1.5 rounded-[2px] text-xs transition-colors cursor-pointer",
                    viewMode === "list"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Error Banner */}
          {libraryError && (
            <div
              role="alert"
              className="rounded-[4px] border-2 border-destructive bg-destructive/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-destructive">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{libraryError}</span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRefreshLibrary}
                className="h-7 text-xs"
              >
                Retry
              </Button>
            </div>
          )}

          {/* Library Content States */}
          {isRefreshingLibrary && documents.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-44 rounded-[4px] border-2 border-[var(--nb-border-subtle)] bg-card p-5 animate-pulse space-y-3"
                >
                  <div className="h-4 w-24 rounded-[2px] bg-secondary" />
                  <div className="h-5 w-3/4 rounded-[2px] bg-secondary" />
                  <div className="h-12 w-full rounded-[2px] bg-secondary" />
                </div>
              ))}
            </div>
          ) : filteredDocuments.length === 0 ? (
            <div className="rounded-[4px] border-2 border-dashed border-[var(--nb-border-subtle)] bg-card p-10 text-center space-y-3">
              <div className="w-11 h-11 rounded-[4px] border-2 border-[var(--nb-border)] bg-[var(--nb-orange)] flex items-center justify-center mx-auto shadow-nb-xs">
                {libraryFilter === "favorites" ? (
                  <Star className="w-5 h-5 text-[#171717]" />
                ) : libraryFilter === "recent" ? (
                  <Clock className="w-5 h-5 text-[#171717]" />
                ) : (
                  <FileText className="w-5 h-5 text-[#171717]" />
                )}
              </div>
              <h3 className="font-display text-base font-bold text-foreground">
                {searchQuery
                  ? "No matching documents found"
                  : libraryFilter === "favorites"
                  ? "No starred favorites yet"
                  : libraryFilter === "recent"
                  ? "No recently opened documents"
                  : "Your study library is empty"}
              </h3>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
                {searchQuery
                  ? "Try different keywords or clear your active filters."
                  : libraryFilter === "favorites"
                  ? "Star any document card to pin it to your Favorites collection."
                  : libraryFilter === "recent"
                  ? "Documents you open in the workspace appear here automatically."
                  : "Create a study note or import a PDF to start synthesizing summaries and flashcards."}
              </p>
              {searchQuery || libraryFilter !== "all" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("");
                    setLibraryFilter("all");
                  }}
                  className="text-xs"
                >
                  Reset filters
                </Button>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setOpenCreateDialog(true)}
                    className="text-xs gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Create document
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={triggerPdfInput}
                    className="text-xs gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Import PDF
                  </Button>
                </div>
              )}
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredDocuments.map((doc) => {
                const wordCount = getDocumentWordCount(doc);
                const excerpt = getDocumentExcerpt(doc, 145);
                const isFav = favoriteIds.has(doc.id);
                const isRecent = recentMap.has(doc.id);
                const docHref = isPreviewWorkspace
                  ? "/preview/document"
                  : `/dashboard/${doc.id}`;
                return (
                  <Link
                    key={doc.id}
                    href={docHref}
                    className="group p-5 rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb-xs hover:shadow-nb hover:-translate-x-[1px] hover:-translate-y-[1px] transition-all flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Badge variant="secondary" className="font-mono text-[10px]">
                            {wordCount !== null ? `${wordCount} words` : "Note"}
                          </Badge>
                          {isRecent && (
                            <Badge variant="outline" className="font-mono text-[10px]">
                              Recent
                            </Badge>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={(e) =>
                            handleToggleFavorite(e, doc.id, doc.title)
                          }
                          aria-label={
                            isFav
                              ? `Remove ${doc.title || "document"} from favorites`
                              : `Add ${doc.title || "document"} to favorites`
                          }
                          aria-pressed={isFav}
                          className={cn(
                            "w-8 h-8 rounded-[3px] border-2 flex items-center justify-center transition-all cursor-pointer shrink-0",
                            isFav
                              ? "bg-[var(--nb-orange)] border-[var(--nb-border)] text-[#171717]"
                              : "border-transparent text-muted-foreground hover:border-[var(--nb-border)] hover:bg-secondary hover:text-foreground"
                          )}
                        >
                          <Star
                            className={cn("w-3.5 h-3.5", isFav && "fill-current")}
                          />
                        </button>
                      </div>

                      <div>
                        <h3 className="font-display text-base font-bold text-foreground tracking-tight group-hover:text-primary transition-colors line-clamp-2">
                          {doc.title || "Untitled Document"}
                        </h3>
                        <p className="text-xs text-muted-foreground mt-2 line-clamp-3 leading-relaxed">
                          {excerpt || "Open to view or edit your study notes."}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[var(--nb-border-subtle)] flex items-center justify-between text-[11px] font-mono text-muted-foreground">
                      <span>
                        {doc.created_at
                          ? formatDistanceToNow(
                              new Date(doc.updated_at || doc.created_at),
                              { addSuffix: true }
                            )
                          : "—"}
                      </span>
                      <span className="inline-flex items-center gap-1 font-sans font-bold text-xs text-foreground group-hover:text-primary transition-colors">
                        <span>Open</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb overflow-hidden divide-y divide-[var(--nb-border-subtle)]">
              {filteredDocuments.map((doc) => {
                const wordCount = getDocumentWordCount(doc);
                const excerpt = getDocumentExcerpt(doc, 95);
                const isFav = favoriteIds.has(doc.id);
                const docHref = isPreviewWorkspace
                  ? "/preview/document"
                  : `/dashboard/${doc.id}`;
                return (
                  <Link
                    key={doc.id}
                    href={docHref}
                    className="flex items-center justify-between gap-3 p-3.5 sm:px-5 hover:bg-secondary/60 transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={(e) =>
                          handleToggleFavorite(e, doc.id, doc.title)
                        }
                        aria-label={
                          isFav
                            ? `Remove ${doc.title || "document"} from favorites`
                            : `Add ${doc.title || "document"} to favorites`
                        }
                        aria-pressed={isFav}
                        className={cn(
                          "w-8 h-8 rounded-[3px] border-2 flex items-center justify-center transition-all cursor-pointer shrink-0",
                          isFav
                            ? "bg-[var(--nb-orange)] border-[var(--nb-border)] text-[#171717]"
                            : "border-[var(--nb-border-subtle)] bg-background text-muted-foreground hover:border-[var(--nb-border)] hover:text-foreground"
                        )}
                      >
                        <Star
                          className={cn("w-3.5 h-3.5", isFav && "fill-current")}
                        />
                      </button>

                      <div className="min-w-0 flex-1">
                        <h4 className="font-display text-sm font-bold text-foreground group-hover:text-primary transition-colors truncate">
                          {doc.title || "Untitled Document"}
                        </h4>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                          {excerpt || "Open note in workspace"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 text-xs text-muted-foreground">
                      {wordCount !== null && (
                        <Badge
                          variant="secondary"
                          className="font-mono text-[10px] shadow-none hidden sm:inline-flex"
                        >
                          {wordCount} words
                        </Badge>
                      )}
                      <span className="font-mono text-[11px] hidden md:inline">
                        {doc.created_at
                          ? formatDistanceToNow(
                              new Date(doc.updated_at || doc.created_at),
                              { addSuffix: true }
                            )
                          : "—"}
                      </span>
                      <ArrowRight className="w-4 h-4 text-foreground/60 group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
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
