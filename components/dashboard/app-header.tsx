"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  Menu,
  Search,
  Plus,
  Flame,
  Zap,
  Sparkles,
  ChevronRight,
  Settings,
  LogOut,
  Crown,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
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
import { cn } from "@/lib/utils";

interface AppHeaderProps {
  user?: {
    name?: string;
    email?: string;
    plan_type?: string;
    ai_credits_used_today?: number;
    study_streak?: number;
  };
}

export function AppHeader({ user }: AppHeaderProps) {
  const pathname = usePathname();

  const isPro = user?.plan_type === "pro";
  const dailyLimit = isPro ? 100 : 10;
  const creditsUsed = user?.ai_credits_used_today || 0;
  const creditsRemaining = Math.max(0, dailyLimit - creditsUsed);
  const streak = user?.study_streak || 0;

  const handleOpenSearch = () => {
    window.dispatchEvent(new CustomEvent("open-command-palette"));
  };

  const handleOpenMobileNav = () => {
    window.dispatchEvent(new CustomEvent("open-mobile-nav"));
  };

  const handleOpenNewDoc = () => {
    window.dispatchEvent(new CustomEvent("open-create-document"));
  };

  // Determine breadcrumb label based on pathname
  const getBreadcrumb = () => {
    if (!pathname || pathname === "/dashboard") {
      return { section: "Workspace", current: "Overview" };
    }
    if (pathname.startsWith("/dashboard/analytics")) {
      return { section: "Workspace", current: "Analytics" };
    }
    if (pathname.startsWith("/dashboard/settings")) {
      return { section: "Workspace", current: "Settings" };
    }
    if (pathname.startsWith("/dashboard/new")) {
      return { section: "Workspace", current: "New Document" };
    }
    if (pathname.startsWith("/dashboard/")) {
      return { section: "Workspace", current: "Document" };
    }
    return { section: "Workspace", current: "Dashboard" };
  };

  const breadcrumb = getBreadcrumb();

  return (
    <TooltipProvider delayDuration={300}>
      <header className="h-13 shrink-0 border-b border-border/70 bg-background/80 backdrop-blur-md sticky top-0 z-20 px-3 sm:px-4 flex items-center justify-between gap-3">
        {/* ── Left: Mobile Hamburger & Breadcrumbs ──────────── */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleOpenMobileNav}
            aria-label="Open mobile navigation"
            className="md:hidden h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/70 shrink-0"
          >
            <Menu className="w-4 h-4" />
          </Button>

          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs min-w-0">
            <Link
              href="/dashboard"
              className="text-muted-foreground/75 hover:text-foreground transition-colors truncate hidden sm:inline"
            >
              {breadcrumb.section}
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/40 shrink-0 hidden sm:inline" />
            <span className="font-semibold text-foreground tracking-tight truncate">
              {breadcrumb.current}
            </span>
          </nav>
        </div>

        {/* ── Center: Search Trigger ────────────────────────── */}
        <div className="hidden md:flex items-center flex-1 max-w-sm mx-4">
          <button
            type="button"
            onClick={handleOpenSearch}
            className={cn(
              "w-full h-8 px-2.5 rounded-md border border-border/80 bg-secondary/50",
              "text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/80 hover:border-border",
              "flex items-center justify-between transition-colors group cursor-pointer"
            )}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Search className="w-3.5 h-3.5 text-muted-foreground/60 group-hover:text-foreground transition-colors shrink-0" />
              <span className="truncate">Search or jump to…</span>
            </span>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 text-[10px] font-mono text-muted-foreground/70 bg-background/80 border border-border/60 px-1 py-0.5 rounded">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* ── Right: Indicators, Actions & Profile ──────────── */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quick Search on mobile */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleOpenSearch}
            aria-label="Search"
            className="md:hidden h-8 w-8 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary/70"
          >
            <Search className="w-4 h-4" />
          </Button>

          {/* New Document Button */}
          <Button
            type="button"
            size="sm"
            onClick={handleOpenNewDoc}
            className="h-8 gap-1.5 text-xs font-medium rounded-md px-2.5 sm:px-3 bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New</span>
          </Button>

          {/* Study Streak Pill */}
          <Tooltip>
            <TooltipTrigger asChild>
              <div
                className={cn(
                  "flex items-center gap-1 h-8 px-2 rounded-md text-xs font-mono cursor-default transition-colors",
                  streak > 0
                    ? "text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20"
                    : "text-muted-foreground bg-secondary/50 border border-border/50"
                )}
              >
                <Flame className={cn("w-3.5 h-3.5 shrink-0", streak > 0 ? "text-amber-600 dark:text-amber-400 fill-amber-500/20" : "text-muted-foreground/50")} />
                <span>{streak}d</span>
              </div>
            </TooltipTrigger>
            <TooltipContent side="bottom" align="center" className="text-xs">
              {streak > 0
                ? `${streak}-day study streak`
                : "No active streak today"}
            </TooltipContent>
          </Tooltip>

          {/* AI Credits Pill */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Link href="/pricing" className="cursor-pointer">
                <div
                  className={cn(
                    "flex items-center gap-1 h-8 px-2 rounded-md text-xs font-mono transition-colors border",
                    isPro
                      ? "bg-secondary text-foreground border-border/70"
                      : "bg-secondary/50 text-muted-foreground hover:text-foreground border-border/60"
                  )}
                >
                  <Zap className="w-3 h-3 text-muted-foreground shrink-0" />
                  <span>{isPro ? "Pro" : `${creditsRemaining} left`}</span>
                </div>
              </Link>
            </TooltipTrigger>
            <TooltipContent side="bottom" align="center" className="text-xs">
              {isPro
                ? "Pro plan: Unlimited AI access"
                : `${creditsUsed} of ${dailyLimit} AI credits used today`}
            </TooltipContent>
          </Tooltip>

          {/* Theme Switcher */}
          <ThemeToggle className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/70" />

          {/* User Profile Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center justify-center h-8 w-8 rounded-full bg-secondary border border-border/80 hover:ring-2 hover:ring-primary/20 transition-all focus:outline-none"
                aria-label="User menu"
              >
                <span className="text-xs font-semibold text-foreground">
                  {(user?.name || user?.email || "U")[0].toUpperCase()}
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="bottom" className="w-56 mt-1 rounded-xl shadow-dropdown border-border/80">
              <div className="px-3 py-2">
                <p className="text-xs font-semibold text-foreground truncate">
                  {user?.name || user?.email?.split("@")[0]}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {user?.email}
                </p>
                <div className="mt-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-secondary text-secondary-foreground border border-border/60">
                  {isPro ? "Pro Member" : "Free Plan"}
                </div>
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
                  {isPro ? "Manage Subscription" : "Upgrade to Pro"}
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
      </header>
    </TooltipProvider>
  );
}
