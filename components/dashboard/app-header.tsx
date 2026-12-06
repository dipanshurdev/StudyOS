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
import { Badge } from "@/components/ui/badge";
import { Kbd } from "@/components/ui/kbd";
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
    if (pathname.startsWith("/dashboard/analytics") || pathname.startsWith("/preview/analytics")) {
      return { section: "Workspace", current: "Analytics" };
    }
    if (pathname.startsWith("/dashboard/profile") || pathname.startsWith("/preview/profile")) {
      return { section: "Workspace", current: "Profile" };
    }
    if (pathname.startsWith("/dashboard/settings") || pathname.startsWith("/preview/settings")) {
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
      <header className="h-14 shrink-0 border-b-2 border-[var(--nb-border)] bg-background sticky top-0 z-20 px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-3 min-w-0">
        {/* ── Left: Mobile Hamburger & Breadcrumbs ──────────── */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={handleOpenMobileNav}
            aria-label="Open mobile navigation"
            className="md:hidden h-9 w-9 shrink-0"
          >
            <Menu className="w-4 h-4" />
          </Button>

          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs min-w-0">
            <Link
              href="/dashboard"
              className="text-muted-foreground hover:text-foreground font-medium transition-colors truncate hidden lg:inline"
            >
              {breadcrumb.section}
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground shrink-0 hidden lg:inline" />
            <span className="font-display font-bold text-sm text-foreground tracking-tight truncate">
              {breadcrumb.current}
            </span>
          </nav>
        </div>

        {/* ── Center: Search Trigger ────────────────────────── */}
        <div className="hidden lg:flex items-center flex-1 max-w-sm mx-3">
          <button
            type="button"
            onClick={handleOpenSearch}
            className={cn(
              "w-full h-9 px-3 rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb-xs",
              "text-xs font-medium text-muted-foreground hover:text-foreground hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-nb-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none",
              "flex items-center justify-between transition-all group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            )}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Search className="w-3.5 h-3.5 text-foreground/70 group-hover:text-primary transition-colors shrink-0" />
              <span className="truncate">Search or jump to…</span>
            </span>
            <Kbd className="hidden sm:inline-flex h-5 px-1.5 text-[10px]">
              ⌘K
            </Kbd>
          </button>
        </div>

        {/* ── Right: Indicators, Actions & Profile ──────────── */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quick Search on mobile & compact tablet */}
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={handleOpenSearch}
            aria-label="Search"
            className="lg:hidden h-9 w-9"
          >
            <Search className="w-4 h-4" />
          </Button>

          {/* New Document Button (Mobile uses MobileBottomNav FAB) */}
          <Button
            type="button"
            size="sm"
            onClick={handleOpenNewDoc}
            className="hidden sm:inline-flex h-9 gap-1.5 text-xs font-bold px-3 sm:px-3.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </Button>

          {/* Study Streak Pill */}
          <Tooltip>
            <TooltipTrigger asChild>
              <div
                className={cn(
                  "flex items-center gap-1 h-9 px-2 sm:px-2.5 rounded-[4px] border-2 border-[var(--nb-border)] text-xs font-mono font-bold shadow-nb-xs cursor-default transition-colors",
                  streak > 0
                    ? "bg-[var(--nb-orange)] text-[#171717]"
                    : "bg-card text-muted-foreground"
                )}
              >
                <Flame className={cn("w-3.5 h-3.5 shrink-0", streak > 0 ? "text-[#171717] fill-[#171717]/20" : "text-muted-foreground")} />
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
              <Link href="/pricing" className="hidden sm:inline-flex cursor-pointer">
                <div
                  className={cn(
                    "flex items-center gap-1 h-9 px-2.5 rounded-[4px] border-2 border-[var(--nb-border)] text-xs font-mono font-bold shadow-nb-xs transition-all hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-nb-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none",
                    isPro
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-foreground hover:bg-secondary"
                  )}
                >
                  <Zap className={cn("w-3.5 h-3.5 shrink-0", isPro ? "text-primary-foreground" : "text-primary")} />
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
          <ThemeToggle className="h-9 w-9" />

          {/* User Profile Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center justify-center h-9 w-9 rounded-[4px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] shadow-nb-xs hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-nb-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 cursor-pointer"
                aria-label="User menu"
              >
                <span className="font-display text-xs font-bold text-[#171717]">
                  {(user?.name || user?.email || "U")[0].toUpperCase()}
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="bottom" className="w-58 mt-1.5">
              <div className="px-2.5 py-2">
                <p className="text-xs font-bold text-foreground truncate">
                  {user?.name || user?.email?.split("@")[0]}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {user?.email}
                </p>
                <Badge variant={isPro ? "brand" : "orange"} className="mt-2 px-2 py-0 text-[10px]">
                  {isPro ? "Pro Member" : "Free Plan"}
                </Badge>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/dashboard/profile" className="gap-2 cursor-pointer text-xs">
                  <User className="w-3.5 h-3.5 text-muted-foreground" />
                  Profile
                </Link>
              </DropdownMenuItem>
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
