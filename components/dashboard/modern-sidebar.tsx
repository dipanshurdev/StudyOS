"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Plus,
  Settings,
  FileText,
  BarChart3,
  Home,
  Sparkles,
  Crown,
  LogOut,
  Search,
  ChevronDown,
  MoreHorizontal,
  Zap,
  PanelLeftClose,
  PanelLeftOpen,
  FolderOpen,
  Star,
  Clock,
  Pin,
  PinOff,
  Trash2,
  X,
  ExternalLink,
  SlidersHorizontal,
  RotateCcw,
  User,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Kbd } from "@/components/ui/kbd";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CreateDocumentDialog } from "./create-document-dialog";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { AI_ACTIONS, getAiToolByAction, type AiAction } from "@/lib/ai-tools";
import {
  formatRelativeOpenedTime,
  type SidebarSectionKey,
} from "@/lib/workspace-preferences";
import { useWorkspacePreferences } from "@/hooks/use-workspace-preferences";

export interface SidebarDocument {
  id: string;
  title: string;
  updated_at: string | Date;
  created_at: string | Date;
}

interface ModernSidebarProps {
  user?: {
    id?: string;
    name?: string;
    email?: string;
    plan_type?: string;
    ai_credits_used_today?: number;
    study_streak?: number;
  };
  initialDocuments?: SidebarDocument[];
}

interface SidebarSectionHeaderProps {
  title: string;
  count?: number;
  isOpen: boolean;
  onToggle: () => void;
  action?: React.ReactNode;
}

function SidebarSectionHeader({
  title,
  count,
  isOpen,
  onToggle,
  action,
}: SidebarSectionHeaderProps) {
  return (
    <div className="flex items-center justify-between px-1 mb-1">
      <CollapsibleTrigger asChild>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          className="flex items-center gap-1.5 py-1 px-1 rounded-[4px] text-left hover:bg-card/80 transition-colors cursor-pointer group min-w-0"
        >
          <ChevronDown
            className={cn(
              "w-3 h-3 text-muted-foreground transition-transform duration-150 shrink-0",
              !isOpen && "-rotate-90"
            )}
          />
          <span className="font-eyebrow text-muted-foreground group-hover:text-foreground truncate">
            {title}
          </span>
        </button>
      </CollapsibleTrigger>
      <div className="flex items-center gap-1 shrink-0">
        {action}
        {typeof count === "number" && (
          <Badge
            variant="secondary"
            className="px-1.5 py-0 text-[10px] font-mono shadow-none border-[1.5px]"
          >
            {count}
          </Badge>
        )}
      </div>
    </div>
  );
}

export function ModernSidebar({ user, initialDocuments }: ModernSidebarProps) {
  const [documents, setDocuments] = useState<SidebarDocument[]>(
    initialDocuments || []
  );
  const [isLoading, setIsLoading] = useState(!initialDocuments);
  const [openDialog, setOpenDialog] = useState(false);
  const [pendingToolLaunch, setPendingToolLaunch] = useState<AiAction | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [showAllDocuments, setShowAllDocuments] = useState(false);
  const [docToDelete, setDocToDelete] = useState<SidebarDocument | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const {
    prefs,
    isHydrated,
    setSidebarCollapsed,
    toggleSection,
    recordRecent,
    removeRecent,
    toggleFavorite,
    togglePinnedTool,
    resetPinnedTools,
    toggleShowDocTimestamps,
    pruneMissingDocuments,
    removeDocumentEverywhere,
  } = useWorkspacePreferences(user?.id);

  // Use deterministic expanded default until hydrated to prevent SSR/client layout shift
  const isCollapsed = isHydrated ? prefs.sidebarCollapsed : false;

  useEffect(() => {
    if (initialDocuments) {
      setDocuments(initialDocuments);
      setIsLoading(false);
      return;
    }
    fetchDocuments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDocuments]);

  // Keep sidebar document titles synchronized when edited in Editor
  useEffect(() => {
    const handleDocUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<{ id?: string; title?: string }>)
        .detail;
      if (!detail?.id) return;
      setDocuments((prev) =>
        prev.map((doc) =>
          doc.id === detail.id
            ? {
                ...doc,
                title: detail.title ?? doc.title,
                updated_at: new Date().toISOString(),
              }
            : doc
        )
      );
    };
    window.addEventListener("studyos:document-updated", handleDocUpdated);
    return () =>
      window.removeEventListener("studyos:document-updated", handleDocUpdated);
  }, []);

  // Listen to mobile nav open events from AppHeader
  useEffect(() => {
    const handleOpenMobile = () => setIsMobileOpen(true);
    window.addEventListener("open-mobile-nav", handleOpenMobile);
    return () =>
      window.removeEventListener("open-mobile-nav", handleOpenMobile);
  }, []);

  // Listen to open-create-document events from AppHeader or other buttons
  useEffect(() => {
    const handleOpenNewDoc = () => {
      setPendingToolLaunch(null);
      setOpenDialog(true);
    };
    window.addEventListener("open-create-document", handleOpenNewDoc);
    return () =>
      window.removeEventListener("open-create-document", handleOpenNewDoc);
  }, []);

  // Keyboard shortcut: Cmd/Ctrl+N to create a new document
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "n") {
        e.preventDefault();
        setPendingToolLaunch(null);
        setOpenDialog(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // Automatically close mobile drawer when pathname changes
  useEffect(() => {
    setIsMobileOpen(false);
  }, [pathname]);

  const fetchDocuments = async () => {
    try {
      const response = await fetch("/api/documents?view=sidebar");
      if (!response.ok) {
        // Do NOT prune preferences on auth/network failure
        return;
      }
      const data = await response.json();
      const fetched: SidebarDocument[] = data.documents || [];
      setDocuments(fetched);
      // Safely prune deleted or inaccessible documents from recent/favorites
      pruneMissingDocuments(new Set(fetched.map((d) => d.id)));
    } catch (error) {
      console.error("Failed to fetch documents:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const docMap = useMemo(() => {
    const map = new Map<string, SidebarDocument>();
    for (const doc of documents) {
      map.set(doc.id, doc);
    }
    return map;
  }, [documents]);

  const favoriteDocuments = useMemo(() => {
    return prefs.favoriteDocIds
      .map((id) => docMap.get(id))
      .filter((doc): doc is SidebarDocument => Boolean(doc));
  }, [prefs.favoriteDocIds, docMap]);

  const recentDocuments = useMemo(() => {
    return prefs.recentDocs
      .map((entry) => {
        const doc = docMap.get(entry.id);
        if (!doc) return null;
        return { doc, openedAt: entry.openedAt };
      })
      .filter(
        (item): item is { doc: SidebarDocument; openedAt: number } =>
          Boolean(item)
      );
  }, [prefs.recentDocs, docMap]);

  const pinnedToolItems = useMemo(() => {
    return prefs.pinnedTools
      .map((toolId) => getAiToolByAction(toolId))
      .filter((tool): tool is NonNullable<typeof tool> => Boolean(tool));
  }, [prefs.pinnedTools]);

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter((doc) =>
      (doc.title || "Untitled").toLowerCase().includes(q)
    );
  }, [documents, searchQuery]);

  const visibleDocuments = showAllDocuments
    ? filteredDocuments
    : filteredDocuments.slice(0, 25);

  const getFormattedDate = (date: string | Date) => {
    const d = new Date(date);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days <= 0) return "Today";
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days}d ago`;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const handleDocumentCreated = (newDoc: SidebarDocument) => {
    setDocuments((prev) => [newDoc, ...prev]);
    setOpenDialog(false);
    const pendingAction = pendingToolLaunch;
    setPendingToolLaunch(null);
    if (newDoc?.id) {
      recordRecent(newDoc.id);
      router.push(
        pendingAction
          ? `/dashboard/${newDoc.id}?action=${pendingAction}&tab=ai`
          : `/dashboard/${newDoc.id}`
      );
    }
  };

  const handleLaunchPinnedTool = (tool: AiAction, mobile = false) => {
    if (mobile) setIsMobileOpen(false);

    // 1. If currently viewing a valid document, open that tool on it directly
    const currentDocMatch = pathname?.match(/^\/dashboard\/([^/?#]+)$/);
    const reservedSegments = new Set(["analytics", "settings", "new"]);
    const currentDocId =
      currentDocMatch && !reservedSegments.has(currentDocMatch[1])
        ? currentDocMatch[1]
        : null;

    if (currentDocId && (docMap.has(currentDocId) || initialDocuments)) {
      router.push(`/dashboard/${currentDocId}?action=${tool}&tab=ai`);
      return;
    }

    // 2. Otherwise use most recent accessible document or newest document in library
    const targetDocId = recentDocuments[0]?.doc.id || documents[0]?.id;
    if (targetDocId) {
      router.push(`/dashboard/${targetDocId}?action=${tool}&tab=ai`);
      return;
    }

    // 3. No documents exist yet — prompt creation and launch the tool right after
    setPendingToolLaunch(tool);
    setOpenDialog(true);
    toast.info("Create a document first", {
      description: `We'll open ${getAiToolByAction(tool)?.sidebarLabel || "the AI tool"} right after.`,
    });
  };

  const handleDeleteDocument = async () => {
    if (!docToDelete) return;
    setIsDeleting(true);
    const target = docToDelete;
    try {
      const res = await fetch(`/api/documents/${target.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to delete document");
      }
      setDocuments((prev) => prev.filter((d) => d.id !== target.id));
      removeDocumentEverywhere(target.id);
      toast.success("Document deleted");
      if (pathname === `/dashboard/${target.id}`) {
        router.push("/dashboard");
      }
    } catch (error: any) {
      toast.error(error?.message || "Could not delete document");
    } finally {
      setIsDeleting(false);
      setDocToDelete(null);
    }
  };

  const navItems = [
    { href: "/dashboard", label: "Overview", icon: Home },
    { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
  ];

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname?.startsWith(href);
  };

  const isPro = user?.plan_type === "pro";
  const dailyLimit = isPro ? 100 : 10;
  const creditsUsed = user?.ai_credits_used_today || 0;
  const usagePct = Math.min(100, Math.round((creditsUsed / dailyLimit) * 100));

  const renderSection = (
    sectionKey: SidebarSectionKey,
    content: React.ReactNode
  ) => (
    <Collapsible open={prefs.sections[sectionKey]}>{content}</Collapsible>
  );

  // Render sidebar contents for both desktop expanded and mobile drawer
  const renderSidebarContent = (mobile = false) => (
    <div className="flex flex-col h-full select-none">
      {/* ── Brand / Header ─────────────────────────────────── */}
      <div
        className={cn(
          "h-14 px-4 flex items-center justify-between border-b-2 border-[var(--nb-border)] shrink-0",
          mobile && "pr-12"
        )}
      >
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 group min-w-0"
          onClick={() => mobile && setIsMobileOpen(false)}
        >
          <div className="w-7.5 h-7.5 shrink-0 flex items-center justify-center rounded-[4px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] shadow-nb-xs group-hover:-translate-y-[1px] transition-transform">
            <img
              src="/logo.png"
              alt="StudyOS"
              className="w-4 h-4 object-contain"
            />
          </div>
          <span className="font-display font-bold text-base text-foreground tracking-tight truncate">
            Study<span className="text-primary">OS</span>
          </span>
        </Link>
        {!mobile && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => setSidebarCollapsed(true)}
            aria-label="Collapse sidebar"
            className="h-8 w-8 shrink-0"
          >
            <PanelLeftClose className="w-4 h-4" />
          </Button>
        )}
      </div>

      {/* ── Action / New Document & Search Filter ──────────── */}
      <div className="px-3 pt-3.5 pb-2.5 space-y-2 border-b-2 border-[var(--nb-border-subtle)] shrink-0">
        <CreateDocumentDialog
          open={openDialog}
          onOpenChange={(val) => {
            setOpenDialog(val);
            if (!val) setPendingToolLaunch(null);
          }}
          onDocumentCreated={handleDocumentCreated}
        >
          <Button
            size="sm"
            className="w-full h-9 gap-2 text-xs font-bold justify-start px-3"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span className="flex-1 text-left">New document</span>
            <Kbd className="h-5 min-w-5 px-1 text-[10px] bg-card text-foreground">
              ⌘N
            </Kbd>
          </Button>
        </CreateDocumentDialog>

        <div
          className={cn(
            "flex items-center gap-2 h-8.5 px-2.5 rounded-[4px] border-2 border-[var(--nb-border)] bg-card text-xs shadow-nb-xs transition-all",
            isSearchFocused
              ? "border-primary ring-2 ring-ring/35"
              : "hover:border-[var(--nb-border)]"
          )}
        >
          <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          <input
            id={mobile ? "sidebar-search-mobile" : "sidebar-search"}
            type="text"
            placeholder="Search documents…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setIsSearchFocused(false)}
            aria-label="Search documents"
            className="flex-1 bg-transparent outline-none placeholder:text-muted-foreground/70 text-foreground min-w-0 text-xs font-medium"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="text-muted-foreground hover:text-foreground transition-colors shrink-0 p-0.5 rounded hover:bg-secondary cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <Kbd className="h-4.5 min-w-4.5 px-1 text-[9px] text-muted-foreground">
              ⌘K
            </Kbd>
          )}
        </div>
      </div>

      {/* ── Scrollable Navigation Sections ─────────────────── */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-4">
        {/* 1. Workspace / Overview & Analytics */}
        {renderSection(
          "workspace",
          <div>
            <SidebarSectionHeader
              title="Workspace"
              isOpen={prefs.sections.workspace}
              onToggle={() => toggleSection("workspace")}
            />
            <CollapsibleContent className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => mobile && setIsMobileOpen(false)}
                  >
                    <div
                      className={cn(
                        "flex items-center gap-2.5 px-2.5 py-1.5 rounded-[4px] text-xs border-2 transition-all duration-150 cursor-pointer",
                        active
                          ? "bg-primary text-primary-foreground font-bold border-[var(--nb-border)] shadow-nb-xs"
                          : "border-transparent font-semibold text-muted-foreground hover:bg-card hover:text-foreground hover:border-[var(--nb-border)]"
                      )}
                    >
                      <Icon
                        className={cn(
                          "w-3.5 h-3.5 shrink-0",
                          active
                            ? "text-primary-foreground"
                            : "text-foreground/75"
                        )}
                      />
                      <span className="flex-1 truncate">{item.label}</span>
                      {active && (
                        <span className="w-2 h-2 rounded-[1px] bg-[var(--nb-orange)] border border-[var(--nb-border)] shrink-0" />
                      )}
                    </div>
                  </Link>
                );
              })}
            </CollapsibleContent>
          </div>
        )}

        {/* 2. Pinned AI Tools */}
        {renderSection(
          "tools",
          <div>
            <SidebarSectionHeader
              title="Pinned AI tools"
              count={pinnedToolItems.length}
              isOpen={prefs.sections.tools}
              onToggle={() => toggleSection("tools")}
              action={
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label="Customize pinned AI tools"
                      title="Pin or unpin AI tools"
                      className="p-1 rounded-[3px] text-muted-foreground hover:text-foreground hover:bg-card border border-transparent hover:border-[var(--nb-border)] transition-colors cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-52">
                    <DropdownMenuLabel className="text-xs font-bold">
                      Pin AI study tools
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {AI_ACTIONS.map((tool) => {
                      const ToolIcon = tool.icon;
                      const pinned = prefs.pinnedTools.includes(tool.value);
                      return (
                        <DropdownMenuCheckboxItem
                          key={tool.value}
                          checked={pinned}
                          onCheckedChange={() => {
                            const nextPinned = togglePinnedTool(tool.value);
                            toast.success(
                              nextPinned
                                ? `Pinned ${tool.sidebarLabel}`
                                : `Unpinned ${tool.sidebarLabel}`
                            );
                          }}
                          className="text-xs font-medium cursor-pointer"
                        >
                          <ToolIcon className="w-3.5 h-3.5 mr-1.5 text-primary shrink-0" />
                          <span>{tool.sidebarLabel}</span>
                        </DropdownMenuCheckboxItem>
                      );
                    })}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => {
                        resetPinnedTools();
                        toast.success("Restored default AI tools");
                      }}
                      className="text-xs gap-2 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset defaults</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              }
            />
            <CollapsibleContent className="space-y-1">
              {pinnedToolItems.length === 0 ? (
                <div className="px-2.5 py-2.5 rounded-[4px] border-2 border-dashed border-[var(--nb-border-subtle)] bg-card/50 text-center space-y-1.5">
                  <p className="text-[11px] text-muted-foreground font-medium">
                    No pinned tools yet
                  </p>
                  <button
                    type="button"
                    onClick={resetPinnedTools}
                    className="text-[11px] font-bold text-primary hover:underline cursor-pointer"
                  >
                    Pin default tools
                  </button>
                </div>
              ) : (
                pinnedToolItems.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <div
                      key={tool.value}
                      className="group flex items-center gap-1 rounded-[4px] border-2 border-transparent hover:bg-card hover:border-[var(--nb-border)] transition-all"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          handleLaunchPinnedTool(tool.value, mobile)
                        }
                        className="flex-1 flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold text-foreground/85 hover:text-foreground text-left cursor-pointer min-w-0"
                      >
                        <Icon className="w-3.5 h-3.5 text-primary shrink-0" />
                        <span className="truncate">{tool.sidebarLabel}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          togglePinnedTool(tool.value);
                          toast.success(`Unpinned ${tool.sidebarLabel}`);
                        }}
                        aria-label={`Unpin ${tool.sidebarLabel}`}
                        title={`Unpin ${tool.sidebarLabel}`}
                        className="p-1 mr-1 rounded text-muted-foreground opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-foreground hover:bg-secondary transition-all cursor-pointer"
                      >
                        <PinOff className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })
              )}
            </CollapsibleContent>
          </div>
        )}

        {/* 3. Favorites */}
        {renderSection(
          "favorites",
          <div>
            <SidebarSectionHeader
              title="Favorites"
              count={favoriteDocuments.length}
              isOpen={prefs.sections.favorites}
              onToggle={() => toggleSection("favorites")}
            />
            <CollapsibleContent className="space-y-1">
              {favoriteDocuments.length === 0 ? (
                <div className="px-2.5 py-2.5 rounded-[4px] border-2 border-dashed border-[var(--nb-border-subtle)] bg-card/40">
                  <p className="text-[11px] text-muted-foreground leading-snug">
                    Star any document to keep it pinned here.
                  </p>
                </div>
              ) : (
                favoriteDocuments.map((doc) => {
                  const isDocActive = pathname === `/dashboard/${doc.id}`;
                  return (
                    <div
                      key={doc.id}
                      className={cn(
                        "group flex items-center gap-1 px-2 py-1.5 rounded-[4px] border-2 transition-all text-xs",
                        isDocActive
                          ? "bg-[var(--nb-orange)] text-[#171717] font-bold border-[var(--nb-border)] shadow-nb-xs"
                          : "border-transparent text-foreground/85 hover:bg-card hover:text-foreground hover:border-[var(--nb-border)]"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => toggleFavorite(doc.id)}
                        aria-label={`Remove ${doc.title || "Untitled"} from favorites`}
                        title="Unstar document"
                        className="p-0.5 rounded-[2px] hover:scale-110 transition-transform cursor-pointer shrink-0"
                      >
                        <Star className={cn("w-3.5 h-3.5", isDocActive ? "fill-[#171717] text-[#171717]" : "fill-[var(--nb-orange)] text-[var(--nb-orange)]")} />
                      </button>
                      <Link
                        href={`/dashboard/${doc.id}`}
                        onClick={() => {
                          recordRecent(doc.id);
                          if (mobile) setIsMobileOpen(false);
                        }}
                        className="flex-1 min-w-0 truncate font-semibold"
                      >
                        {doc.title || "Untitled"}
                      </Link>
                    </div>
                  );
                })
              )}
            </CollapsibleContent>
          </div>
        )}

        {/* 4. Recent Documents */}
        {renderSection(
          "recent",
          <div>
            <SidebarSectionHeader
              title="Recent"
              count={recentDocuments.length}
              isOpen={prefs.sections.recent}
              onToggle={() => toggleSection("recent")}
            />
            <CollapsibleContent className="space-y-1">
              {recentDocuments.length === 0 ? (
                <div className="px-2.5 py-2.5 rounded-[4px] border-2 border-dashed border-[var(--nb-border-subtle)] bg-card/40">
                  <p className="text-[11px] text-muted-foreground leading-snug">
                    Documents you open appear here automatically.
                  </p>
                </div>
              ) : (
                recentDocuments.map(({ doc, openedAt }) => {
                  const isDocActive = pathname === `/dashboard/${doc.id}`;
                  return (
                    <div
                      key={doc.id}
                      className={cn(
                        "group flex items-center gap-1.5 px-2 py-1.5 rounded-[4px] border-2 transition-all text-xs",
                        isDocActive
                          ? "bg-[var(--nb-blue-soft)] text-foreground font-bold border-[var(--nb-border)] shadow-nb-xs"
                          : "border-transparent text-muted-foreground hover:bg-card hover:text-foreground hover:border-[var(--nb-border)]"
                      )}
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0 text-primary/80" />
                      <Link
                        href={`/dashboard/${doc.id}`}
                        onClick={() => {
                          recordRecent(doc.id);
                          if (mobile) setIsMobileOpen(false);
                        }}
                        className="flex-1 min-w-0"
                      >
                        <p className="truncate font-semibold leading-tight text-foreground">
                          {doc.title || "Untitled"}
                        </p>
                        {prefs.showDocTimestamps && (
                          <p className="text-[10px] font-mono text-muted-foreground/80 truncate mt-0.5">
                            {formatRelativeOpenedTime(openedAt)}
                          </p>
                        )}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeRecent(doc.id)}
                        aria-label={`Remove ${doc.title || "Untitled"} from recent`}
                        title="Remove from recent"
                        className="p-1 rounded text-muted-foreground opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-foreground hover:bg-secondary transition-all cursor-pointer shrink-0"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })
              )}
            </CollapsibleContent>
          </div>
        )}

        {/* 5. Documents Library */}
        {renderSection(
          "documents",
          <div>
            <SidebarSectionHeader
              title="Documents"
              count={documents.length}
              isOpen={prefs.sections.documents}
              onToggle={() => toggleSection("documents")}
              action={
                <button
                  type="button"
                  onClick={toggleShowDocTimestamps}
                  aria-label={
                    prefs.showDocTimestamps
                      ? "Hide document dates"
                      : "Show document dates"
                  }
                  title={
                    prefs.showDocTimestamps
                      ? "Hide timestamps"
                      : "Show timestamps"
                  }
                  className={cn(
                    "p-1 rounded-md border transition-colors cursor-pointer",
                    prefs.showDocTimestamps
                      ? "text-foreground bg-card border-[var(--nb-border)]/60"
                      : "text-muted-foreground border-transparent hover:text-foreground hover:bg-card"
                  )}
                >
                  <Clock className="w-3 h-3" />
                </button>
              }
            />
            <CollapsibleContent>
              {isLoading ? (
                <div className="space-y-1.5 py-1">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-9 rounded-[4px] bg-secondary border-2 border-[var(--nb-border-subtle)] animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredDocuments.length === 0 ? (
                <div className="py-5 px-3 text-center rounded-[4px] border-2 border-dashed border-[var(--nb-border-subtle)] bg-card/50 space-y-2">
                  <FolderOpen className="w-6 h-6 mx-auto text-muted-foreground/45 stroke-1.5" />
                  <div>
                    <p className="text-xs text-foreground font-semibold">
                      {searchQuery
                        ? "No matching documents"
                        : "No documents yet"}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {searchQuery
                        ? `Nothing matched "${searchQuery}"`
                        : "Create one to begin studying"}
                    </p>
                  </div>
                  {searchQuery ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSearchQuery("")}
                      className="h-7 px-2.5 text-[11px]"
                    >
                      Clear search
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setOpenDialog(true)}
                      className="h-7 px-2.5 text-[11px] gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      Create document
                    </Button>
                  )}
                </div>
              ) : (
                <div className="space-y-1 pb-2">
                  {visibleDocuments.map((doc) => {
                    const isDocActive = pathname === `/dashboard/${doc.id}`;
                    const isFav = prefs.favoriteDocIds.includes(doc.id);
                    const isRecent = prefs.recentDocs.some(
                      (r) => r.id === doc.id
                    );

                    return (
                      <div
                        key={doc.id}
                        className={cn(
                          "group flex items-center gap-1 px-2 py-1.5 rounded-[4px] transition-all duration-150 text-xs border-2",
                          isDocActive
                            ? "bg-[var(--nb-blue-soft)] text-foreground font-bold border-[var(--nb-border)] shadow-nb-xs"
                            : "border-transparent text-muted-foreground hover:bg-card hover:text-foreground hover:border-[var(--nb-border)]"
                        )}
                      >
                        <Link
                          href={`/dashboard/${doc.id}`}
                          onClick={() => {
                            recordRecent(doc.id);
                            if (mobile) setIsMobileOpen(false);
                          }}
                          className="flex items-center gap-2 flex-1 min-w-0 py-0.5"
                        >
                          <FileText
                            className={cn(
                              "w-3.5 h-3.5 shrink-0",
                              isDocActive
                                ? "text-primary"
                                : "opacity-70 group-hover:opacity-100"
                            )}
                          />
                          <div className="flex-1 min-w-0">
                            <p className="truncate leading-tight font-semibold text-foreground">
                              {doc.title || "Untitled"}
                            </p>
                            {prefs.showDocTimestamps && (
                              <p className="text-[10px] text-muted-foreground/75 truncate mt-0.5 font-mono">
                                {getFormattedDate(
                                  doc.updated_at || doc.created_at
                                )}
                              </p>
                            )}
                          </div>
                        </Link>

                        {/* Quick Favorite Toggle */}
                        <button
                          type="button"
                          onClick={() => {
                            const nextFav = toggleFavorite(doc.id);
                            toast.success(
                              nextFav
                                ? "Added to favorites"
                                : "Removed from favorites"
                            );
                          }}
                          aria-label={
                            isFav
                              ? `Unstar ${doc.title || "Untitled"}`
                              : `Star ${doc.title || "Untitled"}`
                          }
                          aria-pressed={isFav}
                          title={isFav ? "Unstar" : "Star"}
                          className={cn(
                            "p-1 rounded-[3px] transition-all cursor-pointer shrink-0",
                            isFav
                              ? "opacity-100 text-[var(--nb-orange)]"
                              : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-muted-foreground hover:text-foreground"
                          )}
                        >
                          <Star
                            className={cn(
                              "w-3.5 h-3.5",
                              isFav &&
                                "fill-[var(--nb-orange)] text-[var(--nb-orange)]"
                            )}
                          />
                        </button>

                        {/* Accessible Document Actions Menu */}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              aria-label={`Actions for ${doc.title || "Untitled"}`}
                              className="p-1 rounded text-muted-foreground opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 hover:text-foreground hover:bg-secondary transition-all cursor-pointer shrink-0"
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem asChild>
                              <Link
                                href={`/dashboard/${doc.id}`}
                                onClick={() => {
                                  recordRecent(doc.id);
                                  if (mobile) setIsMobileOpen(false);
                                }}
                                className="gap-2 text-xs cursor-pointer"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Open document</span>
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                const nextFav = toggleFavorite(doc.id);
                                toast.success(
                                  nextFav
                                    ? "Added to favorites"
                                    : "Removed from favorites"
                                );
                              }}
                              className="gap-2 text-xs cursor-pointer"
                            >
                              <Star
                                className={cn(
                                  "w-3.5 h-3.5",
                                  isFav && "fill-amber-400 text-amber-500"
                                )}
                              />
                              <span>
                                {isFav ? "Remove favorite" : "Add to favorites"}
                              </span>
                            </DropdownMenuItem>
                            {isRecent && (
                              <DropdownMenuItem
                                onClick={() => removeRecent(doc.id)}
                                className="gap-2 text-xs cursor-pointer"
                              >
                                <Clock className="w-3.5 h-3.5" />
                                <span>Remove from recent</span>
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setDocToDelete(doc)}
                              className="gap-2 text-xs cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete document</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    );
                  })}

                  {filteredDocuments.length > 25 && (
                    <button
                      type="button"
                      onClick={() => setShowAllDocuments((prev) => !prev)}
                      className="w-full py-1.5 text-[11px] font-bold text-primary hover:underline text-center cursor-pointer"
                    >
                      {showAllDocuments
                        ? "Show fewer"
                        : `Show all ${filteredDocuments.length} documents`}
                    </button>
                  )}
                </div>
              )}
            </CollapsibleContent>
          </div>
        )}
      </div>

      {/* ── Usage Quota Widget & User Menu ─────────────────── */}
      <div className="border-t-2 border-[var(--nb-border-subtle)] p-3 space-y-2.5 shrink-0 bg-sidebar-bg">
        <div className="p-2.5 rounded-[4px] bg-card border-2 border-[var(--nb-border)] shadow-nb-xs space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-foreground text-[11px] flex items-center gap-1.5">
              {isPro ? (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                  Pro Plan
                </>
              ) : (
                <>
                  <Zap className="w-3.5 h-3.5 text-[var(--nb-orange)]" />
                  Daily actions
                </>
              )}
            </span>
            <span className="text-[10px] font-mono font-bold text-foreground">
              {isPro ? "Unlimited" : `${creditsUsed}/${dailyLimit}`}
            </span>
          </div>

          {!isPro && (
            <div className="w-full h-2 rounded-[2px] bg-secondary overflow-hidden border border-[var(--nb-border)]">
              <div
                className="h-full bg-[var(--nb-orange)] transition-all duration-300"
                style={{ width: `${Math.min(100, usagePct)}%` }}
              />
            </div>
          )}

          {!isPro && (
            <Link
              href="/pricing"
              onClick={() => mobile && setIsMobileOpen(false)}
              className="flex items-center justify-between text-[11px] font-bold text-primary hover:underline pt-0.5"
            >
              <span>Upgrade to Pro</span>
              <ChevronDown className="w-3.5 h-3.5 -rotate-90" />
            </Link>
          )}
        </div>

        {/* User menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-[4px] border-2 border-transparent hover:border-[var(--nb-border)] hover:bg-card hover:shadow-nb-xs transition-all text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <div className="w-8 h-8 rounded-[4px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] flex items-center justify-center shrink-0">
                <span className="font-display text-xs font-bold text-[#171717]">
                  {(user?.name || user?.email || "U")[0].toUpperCase()}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-foreground truncate leading-tight">
                  {user?.name || user?.email?.split("@")[0] || "User"}
                </p>
                <p className="text-[10px] text-muted-foreground truncate">
                  {user?.email}
                </p>
              </div>
              <MoreHorizontal className="w-4 h-4 text-muted-foreground shrink-0 group-hover:text-foreground transition-colors" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" className="w-56 mb-1">
            <div className="px-2.5 py-1.5">
              <p className="text-xs font-bold text-foreground truncate">
                {user?.name || user?.email?.split("@")[0]}
              </p>
              <p className="text-[10px] text-muted-foreground truncate">
                {user?.email}
              </p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link
                href="/dashboard/profile"
                className="gap-2 cursor-pointer text-xs"
              >
                <User className="w-3.5 h-3.5 text-muted-foreground" />
                Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link
                href="/dashboard/settings"
                className="gap-2 cursor-pointer text-xs"
              >
                <Settings className="w-3.5 h-3.5 text-muted-foreground" />
                Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/pricing" className="gap-2 cursor-pointer text-xs">
                {isPro ? (
                  <Crown className="w-3.5 h-3.5 text-primary" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                )}
                {isPro ? "Manage plan" : "Upgrade to Pro"}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <form action="/auth/signout" method="post" className="w-full">
                <button
                  type="submit"
                  className="flex items-center gap-2 w-full text-xs text-destructive cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </form>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );

  // Render collapsed sidebar for desktop
  const renderCollapsedSidebar = () => (
    <div className="flex flex-col h-full py-2.5 items-center justify-between select-none">
      <div className="flex flex-col items-center gap-2.5 w-full px-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              href="/dashboard"
              className="w-9 h-9 flex items-center justify-center rounded-[4px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] shadow-nb-xs hover:-translate-y-[1px] transition-transform"
            >
              <img
                src="/logo.png"
                alt="StudyOS"
                className="w-4.5 h-4.5 object-contain"
              />
            </Link>
          </TooltipTrigger>
          <TooltipContent side="right">StudyOS Workspace</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Expand sidebar"
              className="h-8.5 w-8.5"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">Expand sidebar</TooltipContent>
        </Tooltip>

        <div className="w-6 h-[2px] bg-[var(--nb-border)]/25 my-0.5" />

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              size="icon-sm"
              onClick={() => setOpenDialog(true)}
              aria-label="New document"
              className="h-8.5 w-8.5"
            >
              <Plus className="w-4 h-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">New document (⌘N)</TooltipContent>
        </Tooltip>

        <div className="space-y-1.5 w-full flex flex-col items-center pt-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Tooltip key={item.href}>
                <TooltipTrigger asChild>
                  <Link href={item.href}>
                    <div
                      className={cn(
                        "w-8.5 h-8.5 flex items-center justify-center rounded-[4px] border-2 transition-all cursor-pointer",
                        active
                          ? "bg-primary text-primary-foreground border-[var(--nb-border)] shadow-nb-xs"
                          : "border-transparent text-muted-foreground hover:bg-card hover:text-foreground hover:border-[var(--nb-border)]"
                      )}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right">{item.label}</TooltipContent>
              </Tooltip>
            );
          })}
        </div>

        {/* Pinned AI tools quick icons in collapsed bar */}
        {pinnedToolItems.length > 0 && (
          <>
            <div className="w-6 h-[2px] bg-[var(--nb-border)]/25 my-0.5" />
            <div className="space-y-1 w-full flex flex-col items-center">
              {pinnedToolItems.slice(0, 4).map((tool) => {
                const Icon = tool.icon;
                return (
                  <Tooltip key={tool.value}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => handleLaunchPinnedTool(tool.value, false)}
                        aria-label={`Open ${tool.sidebarLabel}`}
                        className="w-8.5 h-8.5 flex items-center justify-center rounded-[4px] border-2 border-transparent text-primary hover:bg-card hover:border-[var(--nb-border)] hover:shadow-nb-xs transition-all cursor-pointer"
                      >
                        <Icon className="w-4 h-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="right">
                      {tool.sidebarLabel}
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          </>
        )}
      </div>

      <div className="flex flex-col items-center gap-2 px-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="w-8.5 h-8.5 rounded-[4px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] shadow-nb-xs flex items-center justify-center hover:-translate-y-[1px] active:translate-y-[1px] active:shadow-none transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              aria-label="User menu"
            >
              <span className="font-display text-xs font-bold text-[#171717]">
                {(user?.name || user?.email || "U")[0].toUpperCase()}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="right" className="w-56 ml-1">
            <div className="px-2.5 py-1.5">
              <p className="text-xs font-bold text-foreground truncate">
                {user?.name || user?.email?.split("@")[0]}
              </p>
              <p className="text-[10px] text-muted-foreground truncate">
                {user?.email}
              </p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link
                href="/dashboard/profile"
                className="gap-2 cursor-pointer text-xs"
              >
                <User className="w-3.5 h-3.5 text-muted-foreground" />
                Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link
                href="/dashboard/settings"
                className="gap-2 cursor-pointer text-xs"
              >
                <Settings className="w-3.5 h-3.5 text-muted-foreground" />
                Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/pricing" className="gap-2 cursor-pointer text-xs">
                {isPro ? (
                  <Crown className="w-3.5 h-3.5 text-primary" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                )}
                {isPro ? "Manage plan" : "Upgrade to Pro"}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <form action="/auth/signout" method="post" className="w-full">
                <button
                  type="submit"
                  className="flex items-center gap-2 w-full text-xs text-destructive cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </form>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );

  return (
    <TooltipProvider delayDuration={300}>
      {/* ── Desktop Sidebar (Hidden on mobile) ───────────────── */}
      <aside
        className={cn(
          "hidden md:flex flex-col h-screen sticky top-0 border-r-2",
          "bg-[var(--sidebar-bg)] border-[var(--nb-border)]",
          "transition-[width] duration-200 ease-in-out shrink-0",
          isCollapsed ? "w-15" : "w-64"
        )}
      >
        {isCollapsed ? renderCollapsedSidebar() : renderSidebarContent(false)}
      </aside>

      {/* ── Mobile Sliding Sheet Drawer (< md) ────────────────── */}
      <Sheet open={isMobileOpen} onOpenChange={setIsMobileOpen}>
        <SheetContent
          side="left"
          className="p-0 w-[290px] max-w-[85vw] bg-[var(--sidebar-bg)] border-r-2 border-[var(--nb-border)]"
        >
          <SheetTitle className="sr-only">Workspace navigation</SheetTitle>
          {renderSidebarContent(true)}
        </SheetContent>
      </Sheet>

      {/* ── Delete Document Confirmation Dialog ───────────────── */}
      <Dialog
        open={Boolean(docToDelete)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDocToDelete(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete document?</DialogTitle>
            <DialogDescription>
              &ldquo;{docToDelete?.title || "Untitled"}&rdquo; and its notes
              will be permanently deleted. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDeleting}
              onClick={() => setDocToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={handleDeleteDocument}
            >
              {isDeleting ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  );
}
