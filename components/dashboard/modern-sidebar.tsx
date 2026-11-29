"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Plus,
  Settings,
  FileText,
  BarChart3,
  Home,
  Sparkles,
  Crown,
  User,
  LogOut,
  Search,
  ChevronDown,
  MoreHorizontal,
  Zap,
  PanelLeftClose,
  PanelLeftOpen,
  FolderOpen,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CreateDocumentDialog } from "./create-document-dialog";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface Document {
  id: string;
  title: string;
  updated_at: string | Date;
  created_at: string | Date;
}

interface ModernSidebarProps {
  user?: {
    name?: string;
    email?: string;
    plan_type?: string;
    ai_credits_used_today?: number;
    study_streak?: number;
  };
}

export function ModernSidebar({ user }: ModernSidebarProps) {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [openDialog, setOpenDialog] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    fetchDocuments();
  }, []);

  // Listen to mobile nav open events from AppHeader
  useEffect(() => {
    const handleOpenMobile = () => setIsMobileOpen(true);
    window.addEventListener("open-mobile-nav", handleOpenMobile);
    return () => window.removeEventListener("open-mobile-nav", handleOpenMobile);
  }, []);

  // Listen to open-create-document events from AppHeader or other buttons
  useEffect(() => {
    const handleOpenNewDoc = () => setOpenDialog(true);
    window.addEventListener("open-create-document", handleOpenNewDoc);
    return () => window.removeEventListener("open-create-document", handleOpenNewDoc);
  }, []);

  // Keyboard shortcut: Cmd/Ctrl+N to create a new document
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "n") {
        e.preventDefault();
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
      const response = await fetch("/api/documents");
      const data = await response.json();
      setDocuments(data.documents || []);
    } catch (error) {
      console.error("Failed to fetch documents:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const getFormattedDate = (date: string | Date) => {
    const d = new Date(date);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days === 0) return "Today";
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days}d ago`;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const handleDocumentCreated = (newDoc: Document) => {
    setDocuments((prev) => [newDoc, ...prev]);
    setOpenDialog(false);
    if (newDoc?.id) {
      router.push(`/dashboard/${newDoc.id}`);
    }
  };

  const filteredDocuments = documents.filter((doc) =>
    doc.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const navItems = [
    { href: "/dashboard", label: "Overview", icon: Home, shortcut: "H" },
    { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3, shortcut: "A" },
  ];

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname?.startsWith(href);
  };

  const isPro = user?.plan_type === "pro";
  const dailyLimit = isPro ? 100 : 10;
  const creditsUsed = user?.ai_credits_used_today || 0;
  const usagePct = Math.min(100, Math.round((creditsUsed / dailyLimit) * 100));

  // Render sidebar contents for both desktop expanded and mobile drawer
  const renderSidebarContent = (mobile = false) => (
    <div className="flex flex-col h-full select-none">
      {/* ── Brand / Header ─────────────────────────────────── */}
      <div className="h-13 px-4 flex items-center justify-between border-b border-[var(--sidebar-border)] shrink-0">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 group min-w-0"
          onClick={() => mobile && setIsMobileOpen(false)}
        >
          <div className="w-6 h-6 shrink-0 flex items-center justify-center rounded-md bg-secondary border border-border/80 group-hover:border-foreground/30 transition-colors">
            <img
              src="/logo.png"
              alt="StudyOS"
              className="w-3.5 h-3.5 object-contain"
            />
          </div>
          <span className="font-semibold text-sm text-foreground tracking-tight truncate">
            StudyOS
          </span>
        </Link>
        {!mobile && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setIsCollapsed(true)}
            aria-label="Collapse sidebar"
            className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary/70 shrink-0"
          >
            <PanelLeftClose className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>

      {/* ── Action / New Document ──────────────────────────── */}
      <div className="px-3 pt-3 pb-2 shrink-0">
        <CreateDocumentDialog
          open={openDialog}
          onOpenChange={setOpenDialog}
          onDocumentCreated={handleDocumentCreated}
        >
          <Button
            size="sm"
            className="w-full h-8 gap-2 text-xs font-medium rounded-md shadow-2xs justify-start px-2.5 bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span className="flex-1 text-left">New document</span>
            <kbd className="text-[9px] font-mono opacity-60 bg-primary-foreground/20 px-1 py-0.5 rounded">
              ⌘N
            </kbd>
          </Button>
        </CreateDocumentDialog>
      </div>

      {/* ── Document Search Filter ─────────────────────────── */}
      <div className="px-3 pb-2 shrink-0">
        <div
          className={cn(
            "flex items-center gap-2 h-7.5 px-2.5 rounded-md border text-xs transition-colors",
            isSearchFocused
              ? "border-foreground/30 bg-background ring-1 ring-foreground/10"
              : "border-border/70 bg-secondary/50 hover:bg-secondary/80 hover:border-border"
          )}
        >
          <Search className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
          <input
            id="sidebar-search"
            type="text"
            placeholder="Filter documents…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setIsSearchFocused(false)}
            className="flex-1 bg-transparent outline-none placeholder:text-muted-foreground/60 text-foreground min-w-0 text-xs"
          />
          {searchQuery ? (
            <button
              onClick={() => setSearchQuery("")}
              className="text-muted-foreground hover:text-foreground transition-colors shrink-0 text-sm leading-none"
              aria-label="Clear search"
            >
              ×
            </button>
          ) : (
            <kbd className="text-[9px] font-mono text-muted-foreground/50 shrink-0">⌘K</kbd>
          )}
        </div>
      </div>

      {/* ── Main Navigation ─────────────────────────────────── */}
      <div className="px-3 pb-2 shrink-0">
        <p className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-wider px-2 mb-1">
          Workspace
        </p>
        <div className="space-y-0.5">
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
                    "flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 cursor-pointer",
                    active
                      ? "bg-secondary text-foreground font-semibold shadow-2xs border border-border/50"
                      : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                  )}
                >
                  <Icon className={cn("w-3.5 h-3.5 shrink-0", active ? "text-primary" : "opacity-75")} />
                  <span className="flex-1 truncate">{item.label}</span>
                  {active && (
                    <div className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* ── Documents Section ──────────────────────────────── */}
      <div className="px-3 flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between px-2 mb-1.5 shrink-0">
          <p className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-wider">
            Documents
          </p>
          <span className="text-[10px] font-semibold text-muted-foreground/70 bg-secondary/80 px-1.5 py-0.5 rounded-full border border-border/40">
            {documents.length}
          </span>
        </div>
        <ScrollArea className="flex-1 -mx-1 px-1">
          {isLoading ? (
            <div className="space-y-1.5 py-1">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-8 rounded-lg bg-secondary/50 animate-pulse" />
              ))}
            </div>
          ) : filteredDocuments.length === 0 ? (
            <div className="py-8 text-center px-2">
              <FolderOpen className="w-6 h-6 mx-auto mb-2 text-muted-foreground/30 stroke-1" />
              <p className="text-xs text-muted-foreground/70 font-medium">
                {searchQuery ? "No matching documents" : "No documents yet"}
              </p>
              <p className="text-[11px] text-muted-foreground/50 mt-0.5">
                {searchQuery ? "Try a different search" : "Create one to begin studying"}
              </p>
            </div>
          ) : (
            <div className="space-y-0.5 pb-2">
              {filteredDocuments.slice(0, 20).map((doc) => {
                const isDocActive = pathname === `/dashboard/${doc.id}`;
                return (
                  <Link
                    key={doc.id}
                    href={`/dashboard/${doc.id}`}
                    onClick={() => mobile && setIsMobileOpen(false)}
                  >
                    <div
                      className={cn(
                        "group flex items-center gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer transition-all duration-150 text-xs",
                        isDocActive
                          ? "bg-secondary text-foreground font-medium shadow-2xs border border-border/50"
                          : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                      )}
                    >
                      <FileText className={cn("w-3.5 h-3.5 shrink-0", isDocActive ? "text-primary" : "opacity-60 group-hover:opacity-100")} />
                      <div className="flex-1 min-w-0">
                        <p className="truncate leading-tight font-medium">
                          {doc.title || "Untitled"}
                        </p>
                        <p className="text-[10px] text-muted-foreground/60 truncate mt-0.5 font-mono">
                          {getFormattedDate(doc.updated_at || doc.created_at)}
                        </p>
                      </div>
                    </div>
                  </Link>
                );
              })}
              {filteredDocuments.length > 20 && (
                <p className="text-[10px] text-muted-foreground/60 text-center py-2 font-mono">
                  +{filteredDocuments.length - 20} more
                </p>
              )}
            </div>
          )}
        </ScrollArea>
      </div>

      {/* ── Usage Quota Widget & User Menu ─────────────────── */}
      <div className="border-t border-[var(--sidebar-border)] p-3 space-y-2 shrink-0">
        {/* Usage quota widget */}
        <div className="p-2.5 rounded-lg bg-secondary/50 border border-border/60 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-foreground text-[11px] flex items-center gap-1.5">
              {isPro ? (
                <>
                  <Sparkles className="w-3 h-3 text-muted-foreground" />
                  Pro Plan
                </>
              ) : (
                <>
                  <Zap className="w-3 h-3 text-muted-foreground" />
                  Daily actions
                </>
              )}
            </span>
            <span className="text-[10px] font-mono text-muted-foreground">
              {isPro ? "Unlimited" : `${creditsUsed}/${dailyLimit}`}
            </span>
          </div>

          {!isPro && (
            <div className="w-full h-1 rounded-full bg-secondary overflow-hidden border border-border/40">
              <div
                className="h-full rounded-full bg-foreground transition-all duration-300"
                style={{ width: `${Math.min(100, usagePct)}%` }}
              />
            </div>
          )}

          {!isPro && (
            <Link
              href="/pricing"
              onClick={() => mobile && setIsMobileOpen(false)}
              className="flex items-center justify-between text-[10px] font-medium text-foreground hover:underline pt-0.5"
            >
              <span>Upgrade to Pro</span>
              <ChevronDown className="w-3 h-3 -rotate-90 text-muted-foreground" />
            </Link>
          )}
        </div>

        {/* User menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-secondary/70 transition-colors text-left group cursor-pointer focus:outline-none">
              <div className="w-7 h-7 rounded-full bg-secondary border border-border/80 flex items-center justify-center shrink-0">
                <span className="text-xs font-semibold text-foreground">
                  {(user?.name || user?.email || "U")[0].toUpperCase()}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-foreground truncate leading-tight">
                  {user?.name || user?.email?.split("@")[0] || "User"}
                </p>
                <p className="text-[10px] text-muted-foreground truncate">
                  {user?.email}
                </p>
              </div>
              <MoreHorizontal className="w-3.5 h-3.5 text-muted-foreground shrink-0 opacity-40 group-hover:opacity-100 transition-opacity" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" className="w-54 mb-1 rounded-xl shadow-dropdown border-border/80">
            <div className="px-2.5 py-1.5">
              <p className="text-xs font-semibold text-foreground truncate">
                {user?.name || user?.email?.split("@")[0]}
              </p>
              <p className="text-[10px] text-muted-foreground truncate">
                {user?.email}
              </p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/dashboard/settings" className="gap-2 cursor-pointer text-xs">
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
                <button type="submit" className="flex items-center gap-2 w-full text-xs text-destructive cursor-pointer">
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
      <div className="flex flex-col items-center gap-3 w-full px-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              href="/dashboard"
              className="w-9 h-9 flex items-center justify-center rounded-lg bg-primary/10 border border-primary/20 hover:border-primary/40 transition-colors"
            >
              <img src="/logo.png" alt="StudyOS" className="w-4.5 h-4.5 object-contain" />
            </Link>
          </TooltipTrigger>
          <TooltipContent side="right">StudyOS Workspace</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setIsCollapsed(false)}
              aria-label="Expand sidebar"
              className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/70"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">Expand sidebar</TooltipContent>
        </Tooltip>

        <div className="w-6 h-px bg-border/60 my-0.5" />

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              size="icon"
              onClick={() => setOpenDialog(true)}
              aria-label="New document"
              className="h-8 w-8 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
            >
              <Plus className="w-4 h-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">New document (⌘N)</TooltipContent>
        </Tooltip>

        <div className="space-y-1 w-full flex flex-col items-center pt-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Tooltip key={item.href}>
                <TooltipTrigger asChild>
                  <Link href={item.href}>
                    <div
                      className={cn(
                        "w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer",
                        active
                          ? "bg-secondary text-primary font-semibold border border-border/50"
                          : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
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
      </div>

      <div className="flex flex-col items-center gap-2 px-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="w-8 h-8 rounded-full bg-secondary border border-border/80 flex items-center justify-center hover:ring-2 hover:ring-primary/20 transition-all focus:outline-none"
              aria-label="User menu"
            >
              <span className="text-xs font-semibold text-foreground">
                {(user?.name || user?.email || "U")[0].toUpperCase()}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="right" className="w-54 ml-1 rounded-xl shadow-dropdown border-border/80">
            <div className="px-2.5 py-1.5">
              <p className="text-xs font-semibold text-foreground truncate">
                {user?.name || user?.email?.split("@")[0]}
              </p>
              <p className="text-[10px] text-muted-foreground truncate">
                {user?.email}
              </p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/dashboard/settings" className="gap-2 cursor-pointer text-xs">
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
                <button type="submit" className="flex items-center gap-2 w-full text-xs text-destructive cursor-pointer">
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
          "hidden md:flex flex-col h-screen sticky top-0 border-r",
          "bg-[var(--sidebar-bg)] border-[var(--sidebar-border)]",
          "transition-[width] duration-200 ease-in-out shrink-0",
          isCollapsed ? "w-14" : "w-60"
        )}
      >
        {isCollapsed ? renderCollapsedSidebar() : renderSidebarContent(false)}
      </aside>

      {/* ── Mobile Sliding Sheet Drawer (< md) ────────────────── */}
      <Sheet open={isMobileOpen} onOpenChange={setIsMobileOpen}>
        <SheetContent
          side="left"
          className="p-0 w-[270px] max-w-[85vw] bg-[var(--sidebar-bg)] border-r border-[var(--sidebar-border)]"
        >
          {renderSidebarContent(true)}
        </SheetContent>
      </Sheet>
    </TooltipProvider>
  );
}
