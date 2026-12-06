"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sparkles,
  Check,
  Copy,
  Plus,
  Maximize2,
  Minimize2,
  Zap,
  Clock,
  ChevronLeft,
  Upload,
  Loader2,
  FileText,
  CreditCard,
  X,
  FileCode,
  Eye,
  Star,
  MoreHorizontal,
  Download,
  RotateCcw,
  PanelLeft,
  PanelRight,
  Columns2,
} from "lucide-react";
import { toast } from "sonner";
import { useDebouncedCallback } from "use-debounce";
import ReactMarkdown from "react-markdown";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useUsageLimit } from "@/hooks/use-usage-limit";
import { useWorkspacePreferences } from "@/hooks/use-workspace-preferences";
import { AI_ACTIONS, type AiAction } from "@/lib/ai-tools";
import { cn } from "@/lib/utils";
import { MindMap } from "./mind-map";
import { PracticeQuiz } from "./practice-quiz";
import { FlashcardsDeck } from "./flashcards-deck";
import { AiTutorChat, type TutorMessage } from "./ai-tutor-chat";
import {
  getOrStartAIOperation,
  getOrStartChatOperation,
  AIOperationState,
  ChatOperationState,
} from "@/lib/client-idempotency";

export { AI_ACTIONS, type AiAction };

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

export interface FlashcardItem {
  front: string;
  back: string;
  id?: string;
}

export function parseFlashcardsFromAIResponse(
  raw: string
): FlashcardItem[] | null {
  if (!raw || typeof raw !== "string") return null;
  let clean = raw.trim();
  clean = clean.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  if (!clean) return null;

  let parsed: any = null;
  try {
    parsed = JSON.parse(clean);
  } catch {
    try {
      if (clean.startsWith("{") && clean.endsWith("}")) {
        parsed = JSON.parse(`[${clean}]`);
      } else {
        const firstBracket = clean.indexOf("[");
        const lastBracket = clean.lastIndexOf("]");
        if (
          firstBracket !== -1 &&
          lastBracket !== -1 &&
          lastBracket > firstBracket
        ) {
          parsed = JSON.parse(clean.substring(firstBracket, lastBracket + 1));
        } else {
          const firstBrace = clean.indexOf("{");
          const lastBrace = clean.lastIndexOf("}");
          if (
            firstBrace !== -1 &&
            lastBrace !== -1 &&
            lastBrace > firstBrace
          ) {
            parsed = JSON.parse(
              `[${clean.substring(firstBrace, lastBrace + 1)}]`
            );
          }
        }
      }
    } catch {
      return null;
    }
  }

  if (!Array.isArray(parsed)) {
    if (
      parsed &&
      typeof parsed === "object" &&
      Array.isArray(parsed.flashcards)
    ) {
      parsed = parsed.flashcards;
    } else {
      return null;
    }
  }

  const valid = parsed.filter(
    (c: any) =>
      c &&
      typeof c === "object" &&
      typeof c.front === "string" &&
      typeof c.back === "string"
  );

  return valid.length > 0 ? valid : null;
}

// Preview-only sample outputs used strictly on /preview/document (`doc-preview-1`)
const PREVIEW_SAMPLE_OUTPUTS: Partial<Record<AiAction, string>> = {
  summarize: `- **Dual-System Architecture**: The hippocampus serves as a rapid episodic buffer while the neocortex slowly extracts statistical regularities across experiences.\n- **Sharp-Wave Ripples (SWRs)**: High-frequency neural bursts (150–250 Hz) during slow-wave sleep coordinate compressed replay across distributed cortical circuits.\n- **Consolidation Debate**: Standard Consolidation Theory (SCT) posits eventual hippocampal independence, whereas Multiple Trace Theory (MTT) maintains episodic memories retain permanent hippocampal indices.`,
  explain: `### How Memory Consolidation Works (Mental Model)\n\nThink of the **hippocampus** as a high-speed scratchpad and the **neocortex** as your permanent archive.\n\n1. **Fast Encoding**: During the day, your hippocampus captures raw episodes without overwriting old knowledge.\n2. **Nightly Sync (Replay)**: During slow-wave sleep, **Sharp-Wave Ripples** replay compressed daytime sequences—gradually teaching the neocortex the underlying patterns.\n\n> **Analogy:** Just as a developer commits working drafts locally before merging clean architecture into \`main\`, sleep replay transfers fragile episodes into durable cortical networks.`,
  questions: `1. What frequency band characterizes hippocampal Sharp-Wave Ripples (SWRs) during slow-wave sleep?\na) 10–30 Hz\nb) 40–80 Hz\nc) 150–250 Hz\nd) 400–600 Hz\nAnswer: c) 150–250 Hz\nExplanation: Sharp-Wave Ripples are high-frequency oscillations (150–250 Hz) that synchronize hippocampal replay with neocortical plasticity.\n\n2. Which framework argues that episodic memories always retain hippocampal index traces?\na) Standard Consolidation Theory (SCT)\nb) Multiple Trace Theory (MTT)\nc) Hebbian Extinction Model\nd) Synaptic Pruning Hypothesis\nAnswer: b) Multiple Trace Theory (MTT)\nExplanation: Unlike SCT, MTT distinguishes semantic abstraction from episodic memories, which keep permanent hippocampal indices.\n\n3. Why can't the neocortex simply encode every new experience rapidly on its own?\nAnswer: Rapid cortical weight updates would cause catastrophic interference with previously learned statistical structure.\n\n4. Describe the functional role of compressed neural replay during quiet wakefulness.\nAnswer: Compressed replay repeatedly reactivates place-cell sequences to drive coordinated synaptic plasticity across cortical targets.`,
  mindmap: JSON.stringify({
    centralTopic: "Memory Consolidation & Hippocampal Replay",
    branches: [
      {
        name: "Dual-System Architecture",
        subBranches: [
          "Hippocampus: Fast episodic buffer",
          "Neocortex: Slow statistical integration",
        ],
      },
      {
        name: "Theoretical Frameworks",
        subBranches: [
          "Standard Consolidation Theory (SCT)",
          "Multiple Trace Theory (MTT)",
        ],
      },
      {
        name: "Mechanistic Replay",
        subBranches: [
          "Sharp-Wave Ripples (150–250 Hz)",
          "Slow-wave sleep synchronization",
          "Cortical synaptic plasticity",
        ],
      },
    ],
  }),
};

const PREVIEW_SAMPLE_FLASHCARDS: FlashcardItem[] = [
  {
    id: "prev-fc-1",
    front: "What are the two interacting neural systems in memory consolidation?",
    back: "The **hippocampus** (fast episodic buffer) and the **neocortex** (slow statistical integrator).",
  },
  {
    id: "prev-fc-2",
    front: "What frequency range defines Sharp-Wave Ripples (SWRs)?",
    back: "**150–250 Hz** high-frequency oscillations occurring during slow-wave sleep and quiet wakefulness.",
  },
  {
    id: "prev-fc-3",
    front: "How do SCT and MTT disagree on episodic memories?",
    back: "SCT proposes permanent transfer to neocortex over time, whereas MTT argues episodic memories always retain hippocampal indices.",
  },
];

export function Editor({ initialDocument, userId }: EditorProps) {
  const searchParams = useSearchParams();
  const actionParam = searchParams.get("action") as AiAction | null;
  const isPreviewDoc = initialDocument?.id === "doc-preview-1";

  const initialAction: AiAction =
    actionParam && AI_ACTIONS.some((a) => a.value === actionParam)
      ? actionParam
      : "summarize";

  const [title, setTitle] = useState(initialDocument?.title || "");
  const [content, setContent] = useState(initialDocument?.content || "");
  const [aiOutput, setAiOutput] = useState(
    isPreviewDoc ? PREVIEW_SAMPLE_OUTPUTS[initialAction] || "" : ""
  );
  const [selectedAction, setSelectedAction] = useState<AiAction>(initialAction);
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>(
    isPreviewDoc && initialAction === "flashcards"
      ? PREVIEW_SAMPLE_FLASHCARDS
      : []
  );
  const [chatMessages, setChatMessages] = useState<TutorMessage[]>(
    isPreviewDoc && initialAction === "chat"
      ? [
          {
            role: "user",
            content: "What are the 3 core takeaways from this material?",
          },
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
  const [isWideStudio, setIsWideStudio] = useState(false);
  const [previewMode, setPreviewMode] = useState<"edit" | "preview">("edit");
  const [mobileTab, setMobileTab] = useState<"document" | "ai">(
    searchParams.get("tab") === "ai" ||
      (actionParam && actionParam !== "summarize")
      ? "ai"
      : "document"
  );

  const { usage, limit, refreshUsage } = useUsageLimit();
  const { prefs: workspacePrefs, recordRecent, toggleFavorite } =
    useWorkspacePreferences(userId);
  const isFavorite = initialDocument?.id
    ? workspacePrefs.favoriteDocIds.includes(initialDocument.id)
    : false;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const titleTextareaRef = useRef<HTMLTextAreaElement>(null);
  const pendingAiOpRef = useRef<AIOperationState | null>(null);
  const pendingChatOpRef = useRef<ChatOperationState | null>(null);

  // Track document open / revisit in Recent documents
  useEffect(() => {
    if (!initialDocument?.id) return;
    recordRecent(initialDocument.id);
  }, [initialDocument?.id, recordRecent]);

  // Sync active AI tool when navigated via sidebar Pinned AI tools
  useEffect(() => {
    if (actionParam && AI_ACTIONS.some((a) => a.value === actionParam)) {
      setSelectedAction(actionParam);
      setAiOutput(isPreviewDoc ? PREVIEW_SAMPLE_OUTPUTS[actionParam] || "" : "");
      if (isPreviewDoc && actionParam === "flashcards") {
        setFlashcards(PREVIEW_SAMPLE_FLASHCARDS);
      }
      pendingAiOpRef.current = null;
      setShowAiPanel(true);
    }
    if (
      searchParams.get("tab") === "ai" ||
      (actionParam && actionParam !== "summarize")
    ) {
      setMobileTab("ai");
    }
  }, [actionParam, searchParams, isPreviewDoc]);

  useEffect(() => {
    const el = titleTextareaRef.current;
    if (!el) return;
    const syncHeight = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    };
    syncHeight();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => syncHeight());
    observer.observe(el);
    return () => observer.disconnect();
  }, [title, previewMode, showAiPanel, isWideStudio, mobileTab]);

  const isFirstRender = useRef(true);

  // Debounced auto-save
  const saveDocument = useDebouncedCallback(async (t: string, c: string) => {
    if (!initialDocument?.id || isPreviewDoc) return;
    setIsSaving(true);
    try {
      const res = await fetch(`/api/documents/${initialDocument.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: t, content: c }),
      });
      if (!res.ok) throw new Error();
      window.dispatchEvent(
        new CustomEvent("studyos:document-updated", {
          detail: { id: initialDocument.id, title: t },
        })
      );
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
    if (!initialDocument?.id || isPreviewDoc) return;
    let cancelled = false;
    async function loadSavedFlashcards() {
      try {
        const res = await fetch(
          `/api/flashcards?documentId=${initialDocument.id}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && Array.isArray(data) && data.length > 0) {
          const valid = data.map((d: any) => ({
            id: d.id,
            front: d.front,
            back: d.back,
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
  }, [initialDocument?.id, isPreviewDoc]);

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

  const copyToClipboard = (text: string, label = "Copied to clipboard") => {
    navigator.clipboard.writeText(text);
    toast.success(label);
  };

  const handleExportMarkdown = () => {
    const safeTitle = (title.trim() || "studyos-notes")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const mdBody = `# ${title.trim() || "Untitled Document"}\n\n${content}`;
    const blob = new Blob([mdBody], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safeTitle || "studyos-notes"}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Exported Markdown file");
  };

  const saveToDocument = () => {
    if (!aiOutput) return;
    const actionObj = AI_ACTIONS.find((a) => a.value === selectedAction);
    const heading = actionObj ? actionObj.label : "AI Notes";
    setContent(
      (prev: string) => prev + `\n\n---\n\n### ${heading}\n\n${aiOutput}`
    );
    toast.success("Appended to document");
  };

  const handlePromptTutor = (promptText: string) => {
    setSelectedAction("chat");
    setShowFlashcards(false);
    setChatInput(promptText);
    setShowAiPanel(true);
    setMobileTab("ai");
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
        (prev: string) => prev + (prev.trim() ? "\n\n---\n\n" : "") + text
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
    const activeCard = flashcards[currentFlashcardIndex];
    if (activeCard?.id && !isPreviewDoc) {
      try {
        await fetch(`/api/flashcards/${activeCard.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quality }),
        });
      } catch {
        // Non-blocking review update
      }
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

  const handleSelectAction = (action: AiAction) => {
    setSelectedAction(action);
    setShowFlashcards(false);
    setAiOutput(isPreviewDoc ? PREVIEW_SAMPLE_OUTPUTS[action] || "" : "");
    if (isPreviewDoc && action === "flashcards") {
      setFlashcards(PREVIEW_SAMPLE_FLASHCARDS);
    }
    pendingAiOpRef.current = null;
  };

  const wordCount = content.trim()
    ? content.trim().split(/\s+/).filter(Boolean).length
    : 0;
  const readingTimeMin = Math.max(1, Math.ceil(wordCount / 200));
  const charCount = content.length;
  const creditsLeft = Math.max(0, limit - usage);
  const currentToolMeta = AI_ACTIONS.find((a) => a.value === selectedAction);
  const CurrentToolIcon = currentToolMeta?.icon || Sparkles;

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

      {/* ── 1. Part 1: Document Context & Action Toolbar ─────────────────── */}
      <header className="h-13 border-b-2 border-[var(--nb-border)] px-3 sm:px-5 flex items-center justify-between gap-2 bg-card shrink-0 select-none">
        {/* Left: Back Navigation & Save State */}
        <div className="flex items-center gap-2 min-w-0">
          <Link
            href="/dashboard"
            aria-label="Back to library"
            className="inline-flex items-center gap-1 h-8 px-2 rounded-[4px] border-2 border-transparent hover:border-[var(--nb-border)] hover:bg-secondary text-xs font-bold text-muted-foreground hover:text-foreground transition-all group shrink-0"
          >
            <ChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
            <span className="hidden sm:inline">Library</span>
          </Link>

          <span className="hidden sm:inline text-muted-foreground/50 font-mono">
            /
          </span>

          {/* Sync Status */}
          <div className="hidden xs:flex sm:flex items-center gap-1.5 text-[11px] font-mono truncate">
            {isSaving ? (
              <Badge variant="brand" className="px-2 py-0.5 text-[10px] gap-1 shadow-none">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span className="hidden md:inline">Syncing</span>
              </Badge>
            ) : saved ? (
              <Badge variant="sage" className="px-2 py-0.5 text-[10px] gap-1 shadow-none">
                <Check className="w-3 h-3" />
                <span className="hidden md:inline">Saved</span>
              </Badge>
            ) : (
              <span className="flex items-center gap-1 text-muted-foreground font-medium">
                <Clock className="w-3 h-3 shrink-0" />
                <span className="hidden md:inline">All changes saved</span>
              </span>
            )}
          </div>
        </div>

        {/* Center (< lg): Responsive Doc / AI Studio Switcher */}
        <div className="lg:hidden flex items-center bg-secondary p-0.5 rounded-[4px] border-2 border-[var(--nb-border)] shadow-nb-xs shrink-0">
          <button
            type="button"
            onClick={() => setMobileTab("document")}
            className={cn(
              "px-2.5 sm:px-3 py-1 rounded-[2px] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer",
              mobileTab === "document"
                ? "bg-primary text-primary-foreground border border-[var(--nb-border)]"
                : "text-muted-foreground hover:text-foreground border border-transparent"
            )}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Doc</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("ai")}
            className={cn(
              "px-2.5 sm:px-3 py-1 rounded-[2px] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer",
              mobileTab === "ai"
                ? "bg-primary text-primary-foreground border border-[var(--nb-border)]"
                : "text-muted-foreground hover:text-foreground border border-transparent"
            )}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Studio</span>
          </button>
        </div>

        {/* Right: Mode, Favorite, Import/Export & Studio Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Edit / Reader Mode Switcher (sm+) */}
          <div className="hidden sm:flex items-center bg-secondary p-0.5 rounded-[4px] border-2 border-[var(--nb-border)] shadow-nb-xs">
            <button
              type="button"
              onClick={() => setPreviewMode("edit")}
              className={cn(
                "px-2.5 py-1 rounded-[2px] text-xs font-bold transition-all flex items-center gap-1 cursor-pointer",
                previewMode === "edit"
                  ? "bg-primary text-primary-foreground"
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
                "px-2.5 py-1 rounded-[2px] text-xs font-bold transition-all flex items-center gap-1 cursor-pointer",
                previewMode === "preview"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Eye className="w-3 h-3" />
              <span>Reader</span>
            </button>
          </div>

          {/* Import PDF (md+) */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="hidden md:inline-flex h-8.5 gap-1.5 text-xs font-bold"
            title="Import text from PDF"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Import PDF</span>
          </Button>

          {/* Favorite / Star Document */}
          {initialDocument?.id && (
            <Button
              type="button"
              variant={isFavorite ? "accent" : "outline"}
              size="sm"
              onClick={() => {
                const nextFav = toggleFavorite(initialDocument.id);
                toast.success(
                  nextFav ? "Added to favorites" : "Removed from favorites"
                );
              }}
              aria-pressed={isFavorite}
              aria-label={
                isFavorite ? "Remove from favorites" : "Add to favorites"
              }
              title={isFavorite ? "Remove from favorites" : "Star document"}
              className="h-8.5 px-2.5 gap-1.5 text-xs font-bold"
            >
              <Star className={cn("w-3.5 h-3.5", isFavorite && "fill-current")} />
              <span className="hidden xl:inline">
                {isFavorite ? "Starred" : "Star"}
              </span>
            </Button>
          )}

          {/* Document Actions Menu (Export, Copy, Mobile Edit/Reader, PDF, Zen) */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Document actions"
                title="More document actions"
                className="h-8.5 w-8.5"
              >
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem
                onClick={() =>
                  setPreviewMode(previewMode === "edit" ? "preview" : "edit")
                }
                className="sm:hidden gap-2 text-xs cursor-pointer"
              >
                {previewMode === "edit" ? (
                  <Eye className="w-3.5 h-3.5" />
                ) : (
                  <FileCode className="w-3.5 h-3.5" />
                )}
                <span>
                  {previewMode === "edit"
                    ? "Switch to Reader mode"
                    : "Switch to Edit mode"}
                </span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => fileInputRef.current?.click()}
                className="md:hidden gap-2 text-xs cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import PDF</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="md:hidden" />
              <DropdownMenuItem
                onClick={() =>
                  copyToClipboard(
                    `# ${title.trim() || "Untitled"}\n\n${content}`,
                    "Full notes copied"
                  )
                }
                className="gap-2 text-xs cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy full notes</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={handleExportMarkdown}
                className="gap-2 text-xs cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Markdown (.md)</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setIsFullscreen(!isFullscreen)}
                className="gap-2 text-xs cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
                <span>{isFullscreen ? "Exit Zen Mode" : "Zen Focus Mode"}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Desktop AI Companion Panel Toggle (lg+) */}
          <Button
            type="button"
            variant={showAiPanel ? "default" : "outline"}
            size="sm"
            onClick={() => setShowAiPanel(!showAiPanel)}
            className="hidden lg:inline-flex h-8.5 gap-1.5 text-xs font-bold"
            title="Toggle AI Intelligence Panel"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Studio</span>
            <span className="font-mono text-[10px] opacity-85">
              ({creditsLeft})
            </span>
          </Button>
        </div>
      </header>

      {/* ── 2. Main Workspace Body ──────────────────────────────────────── */}
      <div className="flex-1 flex overflow-hidden min-h-0 relative">
        {/* Part 2: Main Document Reading & Writing Desk */}
        <section
          aria-label="Document workspace"
          className={cn(
            "flex-1 min-w-0 flex flex-col overflow-y-auto bg-background",
            mobileTab === "ai" && "hidden lg:flex"
          )}
        >
          <div className="flex-1 max-w-3xl mx-auto w-full px-5 sm:px-8 lg:px-10 py-6 sm:py-9 flex flex-col">
            {/* Title (Expressive Space Grotesk Display Heading) */}
            <textarea
              ref={titleTextareaRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Untitled study document…"
              aria-label="Document title"
              rows={1}
              className="font-display text-2xl sm:text-3xl lg:text-[34px] font-bold bg-transparent border-0 mb-3 focus:outline-none placeholder:text-muted-foreground/40 text-foreground w-full tracking-tight leading-snug resize-none overflow-hidden break-words"
              spellCheck={false}
              onInput={(e) => {
                const target = e.target as HTMLTextAreaElement;
                target.style.height = "auto";
                target.style.height = `${target.scrollHeight}px`;
              }}
            />

            {/* Crisp Document Stats Strip */}
            <div className="flex flex-wrap items-center gap-2 pb-5 mb-6 border-b-2 border-[var(--nb-border)]/20">
              <Badge variant="secondary" className="font-mono text-[11px] shadow-none">
                {wordCount} words
              </Badge>
              <Badge variant="secondary" className="font-mono text-[11px] shadow-none">
                {readingTimeMin} min read
              </Badge>
              <Badge variant="secondary" className="font-mono text-[11px] shadow-none">
                {charCount} chars
              </Badge>
            </div>

            {/* Content Area: Edit vs Reader */}
            {previewMode === "edit" ? (
              <div className="flex-1 flex flex-col min-h-[380px]">
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  aria-label="Document content"
                  placeholder="Paste lecture notes, write synthesis, or import a PDF to start studying…"
                  className="flex-1 w-full bg-transparent resize-none focus:outline-none text-[15px] sm:text-base leading-relaxed sm:leading-loose text-foreground placeholder:text-muted-foreground/40 font-sans"
                  spellCheck={false}
                />
              </div>
            ) : (
              <div className="flex-1 prose-ai max-w-none text-[15px] sm:text-base leading-relaxed sm:leading-loose font-sans">
                {content.trim() ? (
                  <ReactMarkdown>{content}</ReactMarkdown>
                ) : (
                  <div className="p-6 rounded-[4px] border-2 border-dashed border-[var(--nb-border-subtle)] bg-card/60 text-center space-y-3">
                    <p className="text-sm font-semibold text-muted-foreground">
                      This document is currently empty.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setPreviewMode("edit")}
                    >
                      Switch to Edit mode
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Part 3: AI Study Intelligence Workspace */}
        <aside
          aria-label="AI Study Intelligence"
          className={cn(
            "bg-[var(--sidebar-bg)] flex flex-col border-l-0 lg:border-l-2 border-[var(--nb-border)] overflow-hidden shrink-0 min-h-0",
            // Desktop behavior
            showAiPanel
              ? isWideStudio
                ? "lg:w-[500px] xl:w-[560px]"
                : "lg:w-[390px] xl:w-[440px]"
              : "lg:hidden",
            // Mobile & Tablet (< lg): sit cleanly in normal flex flow above MobileBottomNav (zero overlap!)
            mobileTab === "ai" ? "flex-1 w-full flex" : "hidden lg:flex"
          )}
        >
          {/* Studio Header & Tool Navigation */}
          <div className="p-3.5 sm:p-4 border-b-2 border-[var(--nb-border)] space-y-3 bg-card shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7.5 h-7.5 rounded-[4px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] shadow-nb-xs flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-[#171717]" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-sm font-bold text-foreground truncate">
                    Study Intelligence
                  </h2>
                  <p className="text-[11px] font-mono text-muted-foreground truncate">
                    {usage}/{limit} daily actions
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <Badge
                  variant={creditsLeft > 0 ? "orange" : "clay"}
                  className="font-mono text-[11px] shadow-none"
                >
                  {creditsLeft} left
                </Badge>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setIsWideStudio(!isWideStudio)}
                  title={isWideStudio ? "Compact panel" : "Widen AI Studio"}
                  aria-label={isWideStudio ? "Compact panel" : "Widen AI Studio"}
                  className="hidden lg:inline-flex h-7.5 w-7.5"
                >
                  {isWideStudio ? (
                    <PanelRight className="w-3.5 h-3.5" />
                  ) : (
                    <Columns2 className="w-3.5 h-3.5" />
                  )}
                </Button>
              </div>
            </div>

            {/* 6-Tool Neo-Brutalist Navigation Grid */}
            <div
              role="tablist"
              aria-label="AI Study Tools"
              className="grid grid-cols-3 gap-1.5 p-1 rounded-[4px] border-2 border-[var(--nb-border)] bg-secondary shadow-nb-xs"
            >
              {AI_ACTIONS.map((action) => {
                const Icon = action.icon;
                const active = selectedAction === action.value;
                return (
                  <button
                    key={action.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectAction(action.value)}
                    className={cn(
                      "flex flex-col items-center justify-center py-2 px-1 rounded-[2px] text-[11px] transition-all gap-1 text-center border-2 cursor-pointer",
                      active
                        ? "bg-primary text-primary-foreground border-[var(--nb-border)] font-bold shadow-[1px_1px_0_0_var(--nb-shadow-color)]"
                        : "border-transparent font-semibold text-muted-foreground hover:text-foreground hover:bg-card"
                    )}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate w-full">
                      {action.sidebarLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Primary Execution Button (for non-chat engines) */}
            {selectedAction !== "chat" && (
              <Button
                type="button"
                onClick={handleAiAction}
                disabled={isGenerating || !content.trim()}
                className="w-full h-9.5 text-xs font-bold gap-2"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Analyzing & Reasoning…</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-3.5 h-3.5" />
                    <span>{currentToolMeta?.buttonLabel}</span>
                  </>
                )}
              </Button>
            )}
          </div>

          {/* Tool Viewport */}
          {selectedAction === "chat" ? (
            <AiTutorChat
              messages={chatMessages}
              input={chatInput}
              isGenerating={isGenerating}
              onInputChange={setChatInput}
              onSend={handleChatSend}
              onClear={() => {
                setChatMessages([]);
                setConversationId(null);
              }}
              chatEndRef={chatEndRef}
            />
          ) : (
            <div className="flex-1 overflow-y-auto flex flex-col p-4 sm:p-5 min-h-0">
              {/* Flashcards Deck View / Study Stage */}
              {selectedAction === "flashcards" && flashcards.length > 0 && !aiOutput ? (
                <FlashcardsDeck
                  cards={flashcards}
                  isPracticing={showFlashcards}
                  currentIndex={currentFlashcardIndex}
                  flipped={flashcardFlipped}
                  onStartPractice={() => {
                    setShowFlashcards(true);
                    setCurrentFlashcardIndex(0);
                    setFlashcardFlipped(false);
                  }}
                  onExitPractice={() => setShowFlashcards(false)}
                  onFlip={() => setFlashcardFlipped((f) => !f)}
                  onReview={handleFlashcardReview}
                />
              ) : !aiOutput && !isGenerating ? (
                /* Empty Tool State */
                <div className="flex-1 flex flex-col items-center justify-center text-center p-5 space-y-3">
                  <div className="w-11 h-11 rounded-[4px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] shadow-nb-xs flex items-center justify-center">
                    <CurrentToolIcon className="w-5 h-5 text-[#171717]" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-bold text-foreground">
                      {currentToolMeta?.label}
                    </h3>
                    <p className="text-xs text-muted-foreground max-w-[260px] leading-relaxed">
                      {currentToolMeta?.description}
                    </p>
                  </div>
                  <Badge variant="secondary" className="font-mono text-[10px] shadow-none">
                    Click &ldquo;{currentToolMeta?.buttonLabel}&rdquo; above
                  </Badge>
                </div>
              ) : isGenerating ? (
                /* Loading Skeleton */
                <div className="flex-1 space-y-3 p-1">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold text-primary mb-4">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Synthesizing notes with AI…</span>
                  </div>
                  {[92, 78, 86, 64, 94, 72].map((width, idx) => (
                    <div
                      key={idx}
                      className="h-3.5 rounded-md bg-card border border-[var(--nb-border)]/25 animate-pulse"
                      style={{ width: `${width}%` }}
                    />
                  ))}
                </div>
              ) : (
                /* Result Surface tailored per AI capability */
                <div className="flex-1 flex flex-col gap-3 min-h-0">
                  {/* Result Action Bar */}
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b-2 border-[var(--nb-border-subtle)] shrink-0">
                    <Badge variant="orange" className="font-mono text-[10px] uppercase shadow-none">
                      {currentToolMeta?.sidebarLabel || selectedAction}
                    </Badge>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleAiAction}
                        disabled={isGenerating || !content.trim()}
                        className="h-7 px-2 text-xs gap-1"
                        title="Regenerate"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span className="hidden sm:inline">Retry</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard(aiOutput)}
                        className="h-7 w-7 p-0"
                        title="Copy result"
                        aria-label="Copy result"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={saveToDocument}
                        className="h-7 px-2 text-xs gap-1"
                        title="Append to document text"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Append</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setAiOutput("")}
                        className="h-7 w-7 p-0"
                        title="Clear output"
                        aria-label="Clear output"
                      >
                        <X className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>

                  {/* Tool-Specific Structured View */}
                  <div className="flex-1 overflow-y-auto pr-0.5">
                    {selectedAction === "mindmap" ? (
                      <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card p-3.5 sm:p-4 shadow-nb-xs">
                        <MindMap
                          source={aiOutput}
                          onExploreNode={(label) =>
                            handlePromptTutor(
                              `Explain "${label}" from my study notes in depth with an intuitive example.`
                            )
                          }
                        />
                      </div>
                    ) : selectedAction === "questions" ? (
                      <PracticeQuiz
                        source={aiOutput}
                        onAskTutor={handlePromptTutor}
                      />
                    ) : selectedAction === "flashcards" ? (
                      (() => {
                        const detected = parseFlashcardsFromAIResponse(aiOutput);
                        if (detected && detected.length > 0) {
                          return (
                            <FlashcardsDeck
                              cards={detected}
                              isPracticing={showFlashcards}
                              currentIndex={currentFlashcardIndex}
                              flipped={flashcardFlipped}
                              onStartPractice={() => {
                                setFlashcards(detected);
                                setShowFlashcards(true);
                                setCurrentFlashcardIndex(0);
                                setFlashcardFlipped(false);
                              }}
                              onExitPractice={() => setShowFlashcards(false)}
                              onFlip={() => setFlashcardFlipped((f) => !f)}
                              onReview={handleFlashcardReview}
                            />
                          );
                        }
                        return (
                          <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card p-4 shadow-nb-xs prose-ai text-sm leading-relaxed text-foreground">
                            <ReactMarkdown>{aiOutput}</ReactMarkdown>
                          </div>
                        );
                      })()
                    ) : (
                      /* Summary & Explain Structured Surfaces */
                      <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card p-4 sm:p-5 shadow-nb-xs space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b border-[var(--nb-border-subtle)]">
                          <span className="font-display text-xs font-bold uppercase tracking-wider text-primary">
                            {selectedAction === "summarize"
                              ? "Key Takeaways"
                              : "Concept Breakdown"}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              handlePromptTutor(
                                selectedAction === "summarize"
                                  ? "Drill me on the key takeaways from this summary."
                                  : "Walk me through the hardest part of this concept step-by-step."
                              )
                            }
                            className="h-6.5 px-2 text-[11px] font-bold text-primary"
                          >
                            Discuss with Tutor →
                          </Button>
                        </div>
                        <div className="prose-ai text-xs sm:text-[13.5px] leading-relaxed text-foreground">
                          <ReactMarkdown>{aiOutput}</ReactMarkdown>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
