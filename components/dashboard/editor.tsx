"use client";

import { useState, useEffect, useRef, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sparkles,
  Send,
  Check,
  Copy,
  Plus,
  Maximize2,
  Minimize2,
  Brain,
  Zap,
  Clock,
  ChevronLeft,
  Upload,
  MessageSquare,
  RotateCcw,
  Loader2,
  FileText,
  CreditCard,
  GitBranch,
  ThumbsUp,
  ThumbsDown,
  Minus,
  ChevronRight,
  X,
  BookOpen,
  PanelRightClose,
  PanelRightOpen,
  FileCode,
  Eye,
  CheckCircle2,
  Share2,
} from "lucide-react";
import { toast } from "sonner";
import { useDebouncedCallback } from "use-debounce";
import ReactMarkdown from "react-markdown";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useUsageLimit } from "@/hooks/use-usage-limit";
import { cn } from "@/lib/utils";
import { MindMap } from "./mind-map";
import {
  getOrStartAIOperation,
  getOrStartChatOperation,
  AIOperationState,
  ChatOperationState,
} from "@/lib/client-idempotency";

interface EditorProps {
  initialDocument: {
    id: string;
    title?: string;
    content?: string;
    created_at?: string;
    updated_at?: string;
    user_id?: string;
  };
  userId: string;
}

export type AiAction =
  | "summarize"
  | "explain"
  | "questions"
  | "flashcards"
  | "mindmap"
  | "chat";

export const AI_ACTIONS: {
  value: AiAction;
  label: string;
  shortLabel: string;
  icon: any;
  description: string;
  buttonLabel: string;
}[] = [
  {
    value: "summarize",
    label: "Synthesizer",
    shortLabel: "Summary",
    icon: Sparkles,
    description: "Extract core thesis, executive summary, and key takeaways.",
    buttonLabel: "Synthesize Notes",
  },
  {
    value: "explain",
    label: "Concept Explainer",
    shortLabel: "Explain",
    icon: Brain,
    description: "Break complex ideas down using analogies and first principles.",
    buttonLabel: "Explain Concepts",
  },
  {
    value: "questions",
    label: "Practice Exam",
    shortLabel: "Exam",
    icon: FileText,
    description: "Generate challenging active recall questions and test scenarios.",
    buttonLabel: "Generate Questions",
  },
  {
    value: "flashcards",
    label: "Flashcards",
    shortLabel: "Cards",
    icon: CreditCard,
    description: "Create an SM-2 spaced repetition deck for long-term retention.",
    buttonLabel: "Build Card Deck",
  },
  {
    value: "mindmap",
    label: "Concept Mind Map",
    shortLabel: "Mind Map",
    icon: GitBranch,
    description: "Map concept hierarchy and structural relationships visually.",
    buttonLabel: "Generate Mind Map",
  },
  {
    value: "chat",
    label: "Socratic AI Tutor",
    shortLabel: "AI Tutor",
    icon: MessageSquare,
    description: "Interactive conversation, deep questions, and concept drills.",
    buttonLabel: "Chat with Tutor",
  },
];

export interface FlashcardItem {
  front: string;
  back: string;
  id?: string;
}

export function parseFlashcardsFromAIResponse(raw: string): FlashcardItem[] | null {
  if (!raw || typeof raw !== "string") return null;
  let clean = raw.trim();
  // Strip markdown code fences ```json ... ``` or ``` ... ```
  clean = clean.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  if (!clean) return null;

  let parsed: any = null;
  try {
    parsed = JSON.parse(clean);
  } catch {
    try {
      // Try wrapping in array if it was missing brackets [ ... ]
      if (clean.startsWith("{") && clean.endsWith("}")) {
        parsed = JSON.parse(`[${clean}]`);
      } else {
        const first = clean.indexOf("{");
        const last = clean.lastIndexOf("}");
        if (first !== -1 && last !== -1 && last > first) {
          const inner = clean.substring(first, last + 1);
          parsed = JSON.parse(`[${inner}]`);
        }
      }
    } catch {
      // Failed to parse
    }
  }

  if (!parsed) return null;

  const arr = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.flashcards)
      ? parsed.flashcards
      : Array.isArray(parsed?.cards)
        ? parsed.cards
        : Array.isArray(parsed?.items)
          ? parsed.items
          : null;

  if (!arr || arr.length === 0) return null;

  const valid: FlashcardItem[] = arr
    .map((item: any) => {
      const front = item.front || item.question || item.prompt || item.q || "";
      const back = item.back || item.answer || item.explanation || item.a || "";
      return {
        front: String(front).trim(),
        back: String(back).trim(),
        id: item.id ? String(item.id) : undefined,
      };
    })
    .filter((c: FlashcardItem) => c.front && c.back);

  return valid.length > 0 ? valid : null;
}

export function Editor({ initialDocument, userId }: EditorProps) {
  const searchParams = useSearchParams();
  const actionParam = searchParams.get("action") as AiAction | null;
  const initialAction =
    actionParam && AI_ACTIONS.some((a) => a.value === actionParam)
      ? actionParam
      : "summarize";

  const [title, setTitle] = useState(initialDocument?.title || "");
  const [content, setContent] = useState(initialDocument?.content || "");
  const [aiOutput, setAiOutput] = useState("");
  const [selectedAction, setSelectedAction] = useState<AiAction>(initialAction);
  const [flashcards, setFlashcards] = useState<
    Array<{ front: string; back: string; id?: string }>
  >([]);
  const [chatMessages, setChatMessages] = useState<
    Array<{ role: "user" | "assistant"; content: string }>
  >(
    initialDocument?.id === "doc-preview-1" && actionParam === "chat"
      ? [
          { role: "user", content: "What are the 3 core takeaways from this material?" },
          {
            role: "assistant",
            content:
              "Based on your notes on **Memory Consolidation & Hippocampal Replay**, here are the 3 core takeaways:\n\n1. **Dual-system architecture**: The hippocampus rapidly encodes episodic traces, while the neocortex gradually extracts statistical regularities.\n2. **Sharp-Wave Ripples (SWRs)**: High-frequency neural bursts (150–250 Hz) during sleep drive synaptic plasticity across cortex.\n3. **Theory divergence**: Standard Consolidation posits temporary hippocampal reliance, whereas Multiple Trace Theory argues episodic memories retain permanent hippocampal indices.",
          },
        ]
      : []
  );
  const [chatInput, setChatInput] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [showFlashcards, setShowFlashcards] = useState(false);
  const [currentFlashcardIndex, setCurrentFlashcardIndex] = useState(0);
  const [flashcardFlipped, setFlashcardFlipped] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(true);
  const [previewMode, setPreviewMode] = useState<"edit" | "preview">("edit");
  const [mobileTab, setMobileTab] = useState<"document" | "ai">(
    searchParams.get("tab") === "ai" || (actionParam && actionParam !== "summarize") ? "ai" : "document"
  );

  const { usage, limit, refreshUsage } = useUsageLimit();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const titleTextareaRef = useRef<HTMLTextAreaElement>(null);
  const pendingAiOpRef = useRef<AIOperationState | null>(null);
  const pendingChatOpRef = useRef<ChatOperationState | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (titleTextareaRef.current) {
      titleTextareaRef.current.style.height = "auto";
      titleTextareaRef.current.style.height = `${titleTextareaRef.current.scrollHeight}px`;
    }
  }, [title]);

  const isFirstRender = useRef(true);

  // Debounced auto-save
  const saveDocument = useDebouncedCallback(async (t: string, c: string) => {
    if (!initialDocument?.id) return;
    setIsSaving(true);
    try {
      const res = await fetch(`/api/documents/${initialDocument.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: t, content: c }),
      });
      if (!res.ok) throw new Error();
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch {
      toast.error("Sync failed", {
        description: "Changes remain local. Retrying automatically…",
      });
    } finally {
      setIsSaving(false);
    }
  }, 1200);

  // Load existing flashcards for document
  useEffect(() => {
    if (!initialDocument?.id || initialDocument.id === "doc-preview-1") return;
    let cancelled = false;
    async function loadSavedFlashcards() {
      try {
        const res = await fetch(`/api/flashcards?documentId=${initialDocument.id}`);
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && Array.isArray(data) && data.length > 0) {
          const valid = data.map((d: any) => ({
            front: d.front,
            back: d.back,
            id: d.id,
          }));
          setFlashcards(valid);
        }
      } catch {
        // silent fallback
      }
    }
    loadSavedFlashcards();
    return () => {
      cancelled = true;
    };
  }, [initialDocument?.id]);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    saveDocument(title, content);
  }, [title, content, saveDocument]);

  const isInitialChatScroll = useRef(true);
  useEffect(() => {
    if (isInitialChatScroll.current) {
      isInitialChatScroll.current = false;
      return;
    }
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, isGenerating]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  };

  const saveToDocument = () => {
    if (!aiOutput) return;
    const actionObj = AI_ACTIONS.find((a) => a.value === selectedAction);
    const heading = actionObj ? actionObj.label : "AI Notes";
    setContent(
      (prev: string) =>
        prev + `\n\n---\n\n### ${heading}\n\n${aiOutput}`
    );
    toast.success("Appended to document");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== "application/pdf") {
      toast.error("Only PDF files are supported");
      return;
    }
    if (typeof window === "undefined") return;
    const tid = toast.loading("Extracting PDF text…");
    try {
      const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
        import.meta.url
      ).toString();
      const buf = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
      let text = "";
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const tc = await page.getTextContent();
        text += tc.items.map((it: any) => it.str).join(" ") + "\n\n";
      }
      if (!text.trim()) throw new Error("No readable text found in PDF.");
      setContent(
        (prev: string) =>
          prev + (prev.trim() ? "\n\n---\n\n" : "") + text
      );
      toast.success("PDF imported", {
        id: tid,
        description: `${pdf.numPages} pages imported from ${file.name}`,
      });
    } catch (err: any) {
      toast.error("Import failed", { id: tid, description: err.message });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleAiAction = async () => {
    if (usage >= limit) {
      toast.error("Daily quota reached", {
        description: "Upgrade to Pro for 10× quota and faster models.",
      });
      return;
    }
    const trimmedContent = content.trim();
    if (!trimmedContent && selectedAction !== "chat") {
      toast.error("No material provided", {
        description: "Type or paste your study notes first.",
      });
      return;
    }

    const docId = initialDocument?.id
      ? String(initialDocument.id).trim()
      : null;
    const { state: op } = getOrStartAIOperation(pendingAiOpRef.current, {
      action: selectedAction,
      content: trimmedContent,
      documentId: docId,
    });
    pendingAiOpRef.current = op;

    setIsGenerating(true);
    setAiOutput("");
    try {
      if (selectedAction === "flashcards") {
        const res = await fetch("/api/ai", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": op.idempotencyKey,
          },
          body: JSON.stringify({
            action: "flashcards",
            content: trimmedContent,
            documentId: docId,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          toast.error(data.error || data.message || "Generation failed");
          return;
        }

        if (!data || typeof data.result !== "string" || !data.result.trim()) {
          toast.error("Invalid response received from AI engine");
          return;
        }

        const cards = parseFlashcardsFromAIResponse(data.result);
        if (cards && cards.length > 0) {
          setFlashcards(cards);
          setShowFlashcards(true);
          setCurrentFlashcardIndex(0);
          setFlashcardFlipped(false);
          setAiOutput("");
          try {
            await fetch("/api/flashcards", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ documentId: docId, flashcards: cards }),
            });
          } catch {
            // Keep flashcards active in client memory
          }
          toast.success(`${cards.length} spaced repetition cards ready`);
        } else {
          setAiOutput(data.result);
        }

        pendingAiOpRef.current = null;
      } else {
        const res = await fetch("/api/ai", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": op.idempotencyKey,
          },
          body: JSON.stringify({
            action: selectedAction,
            content: trimmedContent,
            documentId: docId,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          toast.error(data.error || data.message || "Generation failed");
          return;
        }

        if (!data || typeof data.result !== "string" || !data.result.trim()) {
          toast.error("Invalid response received from AI engine");
          return;
        }

        setAiOutput(data.result);
        toast.success("Intelligence generated");
        pendingAiOpRef.current = null;
      }
      refreshUsage();
    } catch {
      toast.error("Network connection interrupted");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleChatSend = async () => {
    if (!chatInput.trim()) return;
    if (usage >= limit) {
      toast.error("Daily quota reached");
      return;
    }
    const msg = chatInput.trim();
    const docId = initialDocument?.id
      ? String(initialDocument.id).trim()
      : null;

    const { state: op } = getOrStartChatOperation(pendingChatOpRef.current, {
      message: msg,
      conversationId: conversationId || null,
      documentId: docId,
    });
    pendingChatOpRef.current = op;

    setChatInput("");
    setChatMessages((prev) => [...prev, { role: "user", content: msg }]);
    setIsGenerating(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": op.idempotencyKey,
          "x-client-message-id": op.clientMessageId,
        },
        body: JSON.stringify({
          message: msg,
          conversationId: conversationId || null,
          documentId: docId,
          clientMessageId: op.clientMessageId,
          conversationHistory: chatMessages,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || data.message || "Chat failed");
        setChatMessages((prev) => prev.slice(0, -1));
        setChatInput(msg);
        return;
      }

      if (!data || typeof data.message !== "string" || !data.message.trim()) {
        toast.error("Invalid response from tutor");
        setChatMessages((prev) => prev.slice(0, -1));
        setChatInput(msg);
        return;
      }

      if (!conversationId && data.conversationId) {
        setConversationId(data.conversationId);
      }
      setChatMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.message },
      ]);
      pendingChatOpRef.current = null;
      refreshUsage();
    } catch {
      toast.error("Network connection lost");
      setChatMessages((prev) => prev.slice(0, -1));
      setChatInput(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleFlashcardReview = async (quality: number) => {
    if (flashcards[currentFlashcardIndex]?.id) {
      await fetch(`/api/flashcards/${flashcards[currentFlashcardIndex].id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quality }),
      });
    }
    if (currentFlashcardIndex < flashcards.length - 1) {
      setCurrentFlashcardIndex((p) => p + 1);
      setFlashcardFlipped(false);
    } else {
      toast.success("Deck Complete", {
        description: "All cards reviewed under SM-2 spaced repetition.",
      });
      setShowFlashcards(false);
    }
  };

  const wordCount = content.trim()
    ? content.trim().split(/\s+/).filter(Boolean).length
    : 0;
  const readingTimeMin = Math.max(1, Math.ceil(wordCount / 200));
  const charCount = content.length;
  const creditsLeft = Math.max(0, limit - usage);

  return (
    <div
      className={cn(
        "flex flex-col bg-background h-full min-h-0 antialiased select-text",
        isFullscreen ? "fixed inset-0 z-[100] h-screen bg-background" : "h-full"
      )}
    >
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        accept=".pdf"
        className="hidden"
      />

      {/* ── 1. Editorial Header Toolbar ──────────────────────────────── */}
      <header className="h-12 border-b border-border/70 px-4 sm:px-6 flex items-center justify-between bg-card/60 backdrop-blur-xs shrink-0 select-none">
        {/* Left: Navigation & Save State */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Link
            href="/dashboard"
            aria-label="Back to library"
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors group shrink-0"
          >
            <ChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
            <span className="hidden sm:inline font-medium">Library</span>
          </Link>

          <span className="hidden sm:inline text-border/80">/</span>

          {/* Sync indicator */}
          <div className="flex items-center gap-1.5 text-xs font-mono text-muted-foreground truncate">
            {isSaving ? (
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Loader2 className="w-3 h-3 animate-spin text-primary" />
                <span className="hidden md:inline">Syncing…</span>
              </span>
            ) : saved ? (
              <span className="flex items-center gap-1.5 text-foreground font-medium">
                <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                <span className="hidden md:inline">Saved</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-muted-foreground/60">
                <Clock className="w-3 h-3" />
                <span className="hidden md:inline">All changes saved</span>
              </span>
            )}
          </div>
        </div>

        {/* Center: Mobile View Switcher (Visible only < lg) */}
        <div className="lg:hidden flex items-center bg-muted/60 p-0.5 rounded-lg border border-border/60">
          <button
            type="button"
            onClick={() => setMobileTab("document")}
            className={cn(
              "px-3 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5",
              mobileTab === "document"
                ? "bg-background text-foreground shadow-2xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Doc</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("ai")}
            className={cn(
              "px-3 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5",
              mobileTab === "ai"
                ? "bg-background text-foreground shadow-2xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Studio</span>
          </button>
        </div>

        {/* Right: Actions, Modes & Companion Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Edit / Markdown Preview Switcher */}
          <div className="hidden sm:flex items-center bg-muted/50 p-0.5 rounded-lg border border-border/60">
            <button
              type="button"
              onClick={() => setPreviewMode("edit")}
              className={cn(
                "px-2.5 py-0.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1",
                previewMode === "edit"
                  ? "bg-background text-foreground shadow-2xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <FileCode className="w-3 h-3" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode("preview")}
              className={cn(
                "px-2.5 py-0.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1",
                previewMode === "preview"
                  ? "bg-background text-foreground shadow-2xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Eye className="w-3 h-3" />
              <span>Reader</span>
            </button>
          </div>

          {/* Import PDF */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="h-8 gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            title="Import text from PDF"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Import PDF</span>
          </Button>

          {/* Fullscreen Zen Mode */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
            title={isFullscreen ? "Exit Zen Mode" : "Zen Focus Mode"}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </Button>

          {/* Desktop AI Companion Sidebar Toggle */}
          <Button
            variant={showAiPanel ? "secondary" : "outline"}
            size="sm"
            onClick={() => setShowAiPanel(!showAiPanel)}
            className="hidden lg:flex h-8 gap-1.5 text-xs font-medium"
            title="Toggle AI Companion"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Studio</span>
            <span className="font-mono text-[10px] text-muted-foreground ml-0.5">
              ({creditsLeft})
            </span>
          </Button>
        </div>
      </header>

      {/* ── 2. Main Workspace Body ──────────────────────────────────── */}
      <div className="flex-1 flex overflow-hidden min-h-0 relative">
        {/* Left: Document Reading & Writing Desk */}
        <div
          className={cn(
            "flex-1 flex flex-col overflow-y-auto bg-background transition-all duration-200",
            mobileTab === "ai" && "hidden lg:flex"
          )}
        >
          <div className="flex-1 max-w-3xl mx-auto w-full px-6 sm:px-10 lg:px-12 py-8 sm:py-12 flex flex-col">
            {/* Title (Auto-wrapping editorial heading) */}
            <textarea
              ref={titleTextareaRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Untitled knowledge document…"
              rows={1}
              className="text-xl sm:text-3xl lg:text-4xl font-serif font-medium bg-transparent border-0 mb-3 focus:outline-none placeholder:text-muted-foreground/35 text-foreground w-full tracking-tight leading-snug resize-none overflow-hidden break-words"
              spellCheck={false}
              onInput={(e) => {
                const target = e.target as HTMLTextAreaElement;
                target.style.height = "auto";
                target.style.height = `${target.scrollHeight}px`;
              }}
            />

            {/* Document Metadata Bar */}
            <div className="flex items-center gap-4 text-xs font-mono text-muted-foreground pb-6 mb-6 border-b border-border/50">
              <span>{wordCount} words</span>
              <span>·</span>
              <span>{readingTimeMin} min read</span>
              <span>·</span>
              <span>{charCount} characters</span>
            </div>

            {/* Content Area: Either Textarea or Reader Mode */}
            {previewMode === "edit" ? (
              <div className="flex-1 flex flex-col min-h-[420px]">
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Paste lecture notes, write synthesis, or import research material here…"
                  className="flex-1 w-full bg-transparent resize-none focus:outline-none text-[15px] sm:text-base leading-relaxed sm:leading-loose text-foreground placeholder:text-muted-foreground/30 font-sans"
                  spellCheck={false}
                />
              </div>
            ) : (
              <div className="flex-1 prose prose-neutral dark:prose-invert max-w-none text-[15px] sm:text-base leading-relaxed sm:leading-loose font-sans">
                {content.trim() ? (
                  <ReactMarkdown>{content}</ReactMarkdown>
                ) : (
                  <p className="text-muted-foreground/40 italic">
                    Document is currently empty. Switch to Edit mode to write or import notes.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: AI Intelligence Companion */}
        <aside
          className={cn(
            "bg-card/70 backdrop-blur-xs flex flex-col border-l border-border/70 overflow-hidden shrink-0 z-10",
            // Desktop behavior
            showAiPanel ? "lg:w-[380px] xl:w-[420px]" : "lg:hidden",
            // Mobile behavior
            mobileTab === "ai"
              ? "flex-1 w-full absolute inset-0 z-20 bg-background lg:relative lg:inset-auto"
              : "hidden lg:flex"
          )}
        >
          {/* AI Header & Daily Quota */}
          <div className="p-4 sm:p-5 border-b border-border/60 space-y-3.5 bg-card/40">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Study Intelligence
                  </h2>
                  <p className="text-[11px] text-muted-foreground">
                    6 specialized reasoning engines
                  </p>
                </div>
              </div>

              {/* Quota indicator */}
              <div className="text-right">
                <span className="text-xs font-mono font-medium text-foreground tabular-nums">
                  {creditsLeft} left
                </span>
                <p className="text-[10px] font-mono text-muted-foreground">
                  {usage}/{limit} daily
                </p>
              </div>
            </div>

            {/* Engine Selector (Segmented 6-tool grid) */}
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg border border-border/70 bg-muted/40">
              {AI_ACTIONS.map((action) => {
                const Icon = action.icon;
                const active = selectedAction === action.value;
                return (
                  <button
                    key={action.value}
                    type="button"
                    onClick={() => {
                      setSelectedAction(action.value);
                      setAiOutput("");
                      pendingAiOpRef.current = null;
                      if (action.value !== "chat") setChatMessages([]);
                    }}
                    className={cn(
                      "flex flex-col items-center justify-center py-2 px-1 rounded-md text-[11px] font-medium transition-all gap-1 text-center",
                      active
                        ? "bg-background text-foreground shadow-2xs font-semibold border border-border/80"
                        : "text-muted-foreground hover:text-foreground hover:bg-background/50 border border-transparent"
                    )}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate w-full">{action.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Engine Action Button */}
            {selectedAction !== "chat" && (
              <Button
                onClick={handleAiAction}
                disabled={isGenerating || !content.trim()}
                className="w-full h-9 text-xs font-medium gap-2 shadow-2xs"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Analyzing & Reasoning…</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-3.5 h-3.5" />
                    <span>
                      {AI_ACTIONS.find((a) => a.value === selectedAction)
                        ?.buttonLabel}
                    </span>
                  </>
                )}
              </Button>
            )}
          </div>

          {/* Engine Content / Viewport */}
          <div className="flex-1 overflow-y-auto flex flex-col p-4 sm:p-5">
            {/* ── 1. Socratic AI Tutor (Chat) ─────────────────────── */}
            {selectedAction === "chat" ? (
              <div className="flex-1 flex flex-col overflow-hidden -m-4 sm:-m-5">
                <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                  {chatMessages.length === 0 && !isGenerating && (
                    <div className="h-full flex flex-col items-center justify-center text-center py-8 px-4">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mb-3">
                        <MessageSquare className="w-5 h-5 text-primary" />
                      </div>
                      <h3 className="text-sm font-medium text-foreground">
                        Socratic AI Tutor
                      </h3>
                      <p className="text-xs text-muted-foreground mt-1 max-w-[240px] leading-relaxed">
                        Ask questions, drill deeper into concepts, or test your comprehension.
                      </p>
                      <div className="mt-5 flex flex-col gap-2 w-full max-w-[260px]">
                        {[
                          "What are the 3 core takeaways?",
                          "Quiz me on key concepts",
                          "Explain this intuitively with an analogy",
                        ].map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            onClick={() => setChatInput(prompt)}
                            className="text-left text-xs px-3 py-2 rounded-lg border border-border/70 bg-card/60 text-foreground/80 hover:border-foreground/30 hover:text-foreground transition-all shadow-2xs"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {chatMessages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={cn(
                        "flex",
                        msg.role === "user" ? "justify-end" : "justify-start"
                      )}
                    >
                      <div
                        className={cn(
                          "max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-2xs",
                          msg.role === "user"
                            ? "bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-900 font-medium rounded-br-xs select-text"
                            : "bg-card/90 text-foreground border border-border/70 rounded-bl-xs"
                        )}
                      >
                        {msg.role === "user" ? (
                          <p className="whitespace-pre-wrap select-text leading-relaxed font-sans text-zinc-50 dark:text-zinc-900">
                            {msg.content}
                          </p>
                        ) : (
                          <div className="prose-ai text-xs leading-relaxed text-foreground">
                            <ReactMarkdown>{msg.content}</ReactMarkdown>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                  {isGenerating && (
                    <div className="flex justify-start">
                      <div className="bg-muted/70 rounded-xl px-3 py-2 flex items-center gap-1.5 border border-border/50">
                        <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce [animation-delay:-0.3s]" />
                        <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce [animation-delay:-0.15s]" />
                        <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" />
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Chat Input */}
                <div className="p-3 sm:p-4 border-t border-border/60 bg-card/40">
                  <div className="flex gap-2">
                    <Input
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleChatSend();
                        }
                      }}
                      placeholder="Ask your tutor anything…"
                      className="flex-1 h-9 text-xs"
                    />
                    <Button
                      onClick={handleChatSend}
                      disabled={isGenerating || !chatInput.trim()}
                      size="sm"
                      className="h-9 w-9 p-0 shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            ) : /* ── 2. Spaced Repetition Flashcards ───────────────── */
            showFlashcards && flashcards.length > 0 ? (
              <div className="flex-1 flex flex-col justify-between space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-muted-foreground">
                    Card {currentFlashcardIndex + 1} of {flashcards.length}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowFlashcards(false)}
                    className="h-7 text-xs text-muted-foreground gap-1"
                  >
                    <X className="w-3 h-3" />
                    <span>Exit</span>
                  </Button>
                </div>

                {/* Progress bar */}
                <div className="h-1 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all duration-300"
                    style={{
                      width: `${
                        ((currentFlashcardIndex + 1) / flashcards.length) * 100
                      }%`,
                    }}
                  />
                </div>

                {/* Card Surface */}
                <div
                  onClick={() => setFlashcardFlipped(!flashcardFlipped)}
                  className="flex-1 min-h-[220px] bg-card border border-border/80 rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer hover:border-foreground/30 transition-all shadow-card group text-center"
                >
                  <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-4">
                    {flashcardFlipped ? "Answer" : "Prompt"} · click to flip
                  </span>
                  <div className="text-sm text-foreground leading-relaxed font-sans max-w-xs">
                    <ReactMarkdown>
                      {flashcardFlipped
                        ? flashcards[currentFlashcardIndex].back
                        : flashcards[currentFlashcardIndex].front}
                    </ReactMarkdown>
                  </div>
                </div>

                {/* SM-2 Recall Controls */}
                <div className="space-y-2 pt-2">
                  {flashcardFlipped ? (
                    <div className="grid grid-cols-3 gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleFlashcardReview(1)}
                        className="h-9 text-xs gap-1.5 text-rose-600 dark:text-rose-400 border-rose-500/20 hover:bg-rose-500/10"
                      >
                        <ThumbsDown className="w-3.5 h-3.5" />
                        <span>Hard</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleFlashcardReview(3)}
                        className="h-9 text-xs gap-1.5"
                      >
                        <Minus className="w-3.5 h-3.5 text-muted-foreground" />
                        <span>Good</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleFlashcardReview(5)}
                        className="h-9 text-xs gap-1.5 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/10"
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span>Easy</span>
                      </Button>
                    </div>
                  ) : (
                    <Button
                      className="w-full h-9 text-xs font-medium"
                      onClick={() => setFlashcardFlipped(true)}
                    >
                      Reveal Answer
                    </Button>
                  )}
                </div>
              </div>
            ) : selectedAction === "flashcards" && flashcards.length > 0 && !showFlashcards ? (
              <div className="flex-1 flex flex-col justify-between space-y-4">
                <div className="p-4 rounded-xl border border-border/80 bg-card/60 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-primary" />
                      <span className="text-xs font-semibold text-foreground">
                        Flashcard Deck
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-muted-foreground">
                      {flashcards.length} cards
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Spaced repetition deck ready for SM-2 active recall practice.
                  </p>
                  <Button
                    onClick={() => {
                      setShowFlashcards(true);
                      setCurrentFlashcardIndex(0);
                      setFlashcardFlipped(false);
                    }}
                    className="w-full h-9 text-xs font-medium gap-2 shadow-2xs"
                  >
                    <span>Practice Deck ({flashcards.length} cards)</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Button>
                </div>

                {/* Deck Card List Preview */}
                <div className="flex-1 overflow-y-auto space-y-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                    Cards in Deck
                  </span>
                  {flashcards.map((card, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg border border-border/60 bg-card/40 text-xs space-y-1 hover:border-foreground/20 transition-all"
                    >
                      <p className="font-medium text-foreground">
                        Q: {card.front}
                      </p>
                      <p className="text-muted-foreground line-clamp-2">
                        A: {card.back}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : /* ── 3. Empty State ─────────────────────────────────── */
            !aiOutput && !isGenerating ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-3">
                <div className="w-10 h-10 rounded-full bg-muted/80 flex items-center justify-center border border-border/60">
                  <Brain className="w-5 h-5 text-muted-foreground" />
                </div>
                <div>
                  <h3 className="text-sm font-medium text-foreground">
                    {AI_ACTIONS.find((a) => a.value === selectedAction)?.label}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1 max-w-[240px] leading-relaxed">
                    {
                      AI_ACTIONS.find((a) => a.value === selectedAction)
                        ?.description
                    }
                  </p>
                </div>
                <p className="text-[11px] font-mono text-muted-foreground/60 pt-2">
                  Click the button above to execute
                </p>
              </div>
            ) : /* ── 4. Loading Shimmer ─────────────────────────────── */
            isGenerating ? (
              <div className="flex-1 space-y-3 p-2">
                <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground mb-4">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                  <span>Synthesizing notes and generating structure…</span>
                </div>
                {[90, 75, 85, 60, 95, 70].map((width, idx) => (
                  <div
                    key={idx}
                    className="h-3 rounded bg-muted/70 animate-pulse"
                    style={{ width: `${width}%` }}
                  />
                ))}
              </div>
            ) : (
              /* ── 5. AI Output Result View ────────────────────────── */
              <div className="flex-1 flex flex-col space-y-3">
                {/* Result Action Bar */}
                <div className="flex items-center justify-between pb-2 border-b border-border/60 text-xs">
                  <span className="font-mono text-muted-foreground uppercase text-[10px] tracking-wider">
                    {selectedAction} result
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => copyToClipboard(aiOutput)}
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                      title="Copy result"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={saveToDocument}
                      className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground gap-1"
                      title="Append to document text"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Append</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setAiOutput("")}
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                      title="Clear output"
                    >
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Output Surface */}
                <div className="flex-1 overflow-y-auto">
                  {selectedAction === "mindmap" ? (
                    <MindMap source={aiOutput} />
                  ) : selectedAction === "flashcards" ? (
                    (() => {
                      const detected = parseFlashcardsFromAIResponse(aiOutput);
                      if (detected && detected.length > 0) {
                        return (
                          <div className="space-y-3">
                            <div className="p-3.5 rounded-xl border border-primary/30 bg-primary/5 flex items-center justify-between gap-3">
                              <div>
                                <p className="text-xs font-semibold text-foreground">
                                  {detected.length} Flashcards Generated
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                  Ready for active spaced repetition practice
                                </p>
                              </div>
                              <Button
                                size="sm"
                                onClick={() => {
                                  setFlashcards(detected);
                                  setShowFlashcards(true);
                                  setCurrentFlashcardIndex(0);
                                  setFlashcardFlipped(false);
                                }}
                                className="h-8 text-xs font-medium gap-1.5 shadow-2xs shrink-0"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                <span>Practice Deck</span>
                              </Button>
                            </div>

                            <div className="space-y-2">
                              {detected.map((card, i) => (
                                <div
                                  key={i}
                                  className="p-3 rounded-lg border border-border/70 bg-card/70 space-y-1.5 text-xs shadow-2xs"
                                >
                                  <div className="flex items-start gap-2">
                                    <span className="font-mono text-[10px] uppercase font-semibold text-primary shrink-0 mt-0.5">
                                      Q{i + 1}:
                                    </span>
                                    <span className="font-medium text-foreground">
                                      {card.front}
                                    </span>
                                  </div>
                                  <div className="flex items-start gap-2 pt-1 border-t border-border/40 text-muted-foreground">
                                    <span className="font-mono text-[10px] uppercase font-semibold text-muted-foreground shrink-0 mt-0.5">
                                      A:
                                    </span>
                                    <span>{card.back}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      }
                      return (
                        <div className="prose-ai text-xs sm:text-sm leading-relaxed text-foreground">
                          <ReactMarkdown>{aiOutput}</ReactMarkdown>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="prose-ai text-xs sm:text-sm leading-relaxed text-foreground">
                      <ReactMarkdown>{aiOutput}</ReactMarkdown>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
