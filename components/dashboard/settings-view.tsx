"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  CreditCard,
  Crown,
  Download,
  Laptop,
  Loader2,
  LogOut,
  Mail,
  Moon,
  Palette,
  Pin,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  User as UserIcon,
  Zap,
} from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useWorkspacePreferences } from "@/hooks/use-workspace-preferences";
import { AI_ACTIONS } from "@/lib/ai-tools";
import { PLAN_LIMITS, type PlanType } from "@/lib/api-limits";
import {
  DISPLAY_NAME_MAX_LENGTH,
  formatAuthProvider,
  getSafeAvatarUrl,
  getUserInitials,
  validateDisplayName,
} from "@/lib/profile";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export interface SettingsViewProps {
  user: {
    id: string;
    name: string;
    email: string;
    avatar_url?: string | null;
    plan_type: PlanType | string;
    ai_credits_used_today: number;
    study_streak: number;
    created_at?: string | null;
    auth_provider?: string | null;
    email_verified?: boolean;
  };
  isPreview?: boolean;
}

const SECTION_LINKS = [
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "workspace", label: "Workspace", icon: SlidersHorizontal },
  { id: "account", label: "Account", icon: UserIcon },
  { id: "subscription", label: "Subscription", icon: CreditCard },
  { id: "security", label: "Security & Sign-out", icon: ShieldCheck },
] as const;

export function SettingsView({ user, isPreview = false }: SettingsViewProps) {
  const router = useRouter();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const {
    prefs,
    isHydrated,
    setSidebarCollapsed,
    toggleShowDocTimestamps,
    togglePinnedTool,
    resetPinnedTools,
    clearRecent,
  } = useWorkspacePreferences(user.id);

  // Account name editing state
  const [savedName, setSavedName] = useState(user.name);
  const [draftName, setDraftName] = useState(user.name);
  const [isSavingName, setIsSavingName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  // Export & copy states
  const [isExporting, setIsExporting] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);

  useEffect(() => {
    setSavedName(user.name);
    setDraftName(user.name);
  }, [user.name]);

  const planKey: PlanType =
    user.plan_type === "pro" || user.plan_type === "enterprise"
      ? user.plan_type
      : "free";
  const dailyLimit = PLAN_LIMITS[planKey];
  const creditsUsed = Math.max(0, user.ai_credits_used_today || 0);
  const creditsRemaining = Math.max(0, dailyLimit - creditsUsed);
  const usagePct = Math.min(100, Math.round((creditsUsed / dailyLimit) * 100));

  const planLabel =
    planKey === "enterprise"
      ? "Enterprise"
      : planKey === "pro"
      ? "Pro Plan"
      : "Free Plan";

  const avatarUrl = getSafeAvatarUrl(user.avatar_url);
  const initials = getUserInitials(savedName, user.email);
  const providerLabel = formatAuthProvider(user.auth_provider);
  const memberSince = user.created_at
    ? format(new Date(user.created_at), "MMM d, yyyy")
    : "Active";

  const activeTheme = mounted ? theme || "system" : "system";
  const resolvedLabel =
    mounted && resolvedTheme === "dark" ? "Matte Charcoal (Dark)" : "Warm Paper (Light)";

  const nameValidation = validateDisplayName(draftName);
  const normalizedDraft = nameValidation.valid
    ? nameValidation.value
    : draftName.trim();
  const isNameDirty = normalizedDraft !== savedName.trim();

  const profileHref = isPreview ? "/preview/profile" : "/dashboard/profile";
  const dashboardHref = isPreview ? "/preview/dashboard" : "/dashboard";

  const handleThemeSelect = (nextTheme: "light" | "dark" | "system") => {
    setTheme(nextTheme);
    const labelMap = {
      light: "Light (Warm Paper)",
      dark: "Dark (Matte Charcoal)",
      system: "System preference",
    };
    toast.success(`Appearance set to ${labelMap[nextTheme]}`);
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setNameError(null);

    const check = validateDisplayName(draftName);
    if (!check.valid) {
      setNameError(check.error);
      return;
    }

    if (check.value === savedName.trim()) return;

    if (isPreview) {
      setSavedName(check.value);
      setDraftName(check.value);
      toast.success("Display name updated (preview)");
      return;
    }

    setIsSavingName(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ display_name: check.value }),
      });
      const payload = await res.json().catch(() => ({}));

      if (!res.ok) {
        const msg = payload?.error || "Failed to update display name.";
        setNameError(msg);
        toast.error(msg);
        return;
      }

      const persistedName = payload?.user?.display_name || check.value;
      setSavedName(persistedName);
      setDraftName(persistedName);
      toast.success("Display name saved");
      router.refresh();
    } catch {
      const msg = "Network error while saving settings.";
      setNameError(msg);
      toast.error(msg);
    } finally {
      setIsSavingName(false);
    }
  };

  const handleExportBackup = async () => {
    setIsExporting(true);
    try {
      let documents: unknown[] = [];

      if (!isPreview) {
        const res = await fetch("/api/documents");
        if (!res.ok) {
          throw new Error("Failed to fetch documents for export");
        }
        const payload = await res.json();
        documents = Array.isArray(payload?.documents) ? payload.documents : [];
      }

      const exportBundle = {
        exportedAt: new Date().toISOString(),
        app: "StudyOS",
        account: {
          id: user.id,
          name: savedName,
          email: user.email,
          plan_type: planKey,
          study_streak: user.study_streak,
        },
        workspacePreferences: prefs,
        documents,
      };

      const blob = new Blob([JSON.stringify(exportBundle, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const dateStamp = new Date().toISOString().split("T")[0];
      a.href = url;
      a.download = `studyos-backup-${dateStamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success(
        isPreview
          ? "Preview backup downloaded"
          : `Exported ${documents.length} document${documents.length === 1 ? "" : "s"}`
      );
    } catch {
      toast.error("Could not export workspace backup. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyUserId = async () => {
    try {
      await navigator.clipboard.writeText(user.id);
      setCopiedId(true);
      toast.success("Account ID copied");
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      toast.error("Unable to copy account ID");
    }
  };

  return (
    <div className="min-h-full">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9 pb-16 space-y-7">
        {/* ── Page Header ───────────────────────────────────────────── */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b-2 border-[var(--nb-border)]/20">
          <div className="space-y-2">
            <Link
              href={dashboardHref}
              className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Workspace</span>
            </Link>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-foreground tracking-tight">
              Settings
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-xl">
              Configure your StudyOS theme, workspace layout, profile details, AI limits, and session security.
            </p>
          </div>

          <Link href={profileHref} className="shrink-0 self-start sm:self-auto">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <UserIcon className="w-3.5 h-3.5" />
              <span>View Profile</span>
            </Button>
          </Link>
        </header>

        {/* Quick Section Jump Pills (< lg) */}
        <nav
          aria-label="Settings sections"
          className="flex lg:hidden flex-wrap items-center gap-2"
        >
          {SECTION_LINKS.map((sec) => {
            const Icon = sec.icon;
            return (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] border-2 border-[var(--nb-border)] bg-card text-xs font-bold text-foreground shadow-nb-xs whitespace-nowrap hover:bg-[var(--nb-orange)] hover:text-[#171717] transition-colors"
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{sec.label}</span>
              </a>
            );
          })}
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Sticky Section Index on Desktop */}
          <aside className="hidden lg:block lg:col-span-3 sticky top-6">
            <nav aria-label="Settings navigation" className="space-y-1.5">
              {SECTION_LINKS.map((sec) => {
                const Icon = sec.icon;
                return (
                  <a
                    key={sec.id}
                    href={`#${sec.id}`}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-[4px] border-2 border-transparent hover:border-[var(--nb-border)] hover:bg-card hover:shadow-nb-xs text-xs font-bold text-muted-foreground hover:text-foreground transition-all"
                  >
                    <Icon className="w-4 h-4 text-primary shrink-0" />
                    <span>{sec.label}</span>
                  </a>
                );
              })}
            </nav>
          </aside>

          {/* Main Settings Sections */}
          <div className="lg:col-span-9 space-y-6">
            {/* ── 1. Appearance ──────────────────────────────────────── */}
            <section
              id="appearance"
              className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb overflow-hidden scroll-mt-6"
            >
              <div className="px-5 py-4 border-b-2 border-[var(--nb-border-subtle)] flex flex-wrap items-center justify-between gap-2 bg-secondary/40">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-[4px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] flex items-center justify-center shrink-0">
                    <Palette className="w-4 h-4 text-[#171717]" />
                  </div>
                  <div>
                    <h2 className="font-display text-base font-bold text-foreground">
                      Appearance
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Choose your preferred reading and study contrast mode
                    </p>
                  </div>
                </div>
                <Badge variant="secondary" className="font-mono text-[10px]">
                  {resolvedLabel}
                </Badge>
              </div>

              <div className="p-5 space-y-3">
                <div
                  role="radiogroup"
                  aria-label="Theme mode"
                  className="grid grid-cols-1 sm:grid-cols-3 gap-3"
                >
                  {[
                    {
                      value: "light" as const,
                      label: "Light",
                      desc: "Warm paper & ink",
                      icon: Sun,
                      swatch: "bg-[#F4F1E9] border-[#171717]",
                      accent: "bg-[#E9823B]",
                    },
                    {
                      value: "dark" as const,
                      label: "Dark",
                      desc: "Matte charcoal",
                      icon: Moon,
                      swatch: "bg-[#171717] border-[#F2EFE8]",
                      accent: "bg-[#3478F6]",
                    },
                    {
                      value: "system" as const,
                      label: "System",
                      desc: "Match device OS",
                      icon: Laptop,
                      swatch:
                        "bg-gradient-to-br from-[#F4F1E9] via-[#F4F1E9] to-[#171717] border-[var(--nb-border)]",
                      accent: "bg-primary",
                    },
                  ].map((option) => {
                    const Icon = option.icon;
                    const selected = activeTheme === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => handleThemeSelect(option.value)}
                        className={cn(
                          "flex flex-col items-start gap-2.5 p-3.5 rounded-[4px] border-2 text-left transition-all cursor-pointer",
                          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                          selected
                            ? "border-[var(--nb-border)] bg-[var(--nb-blue-soft)] shadow-nb-xs"
                            : "border-[var(--nb-border-subtle)] bg-background hover:border-[var(--nb-border)] hover:shadow-nb-xs"
                        )}
                      >
                        <div className="flex items-center justify-between w-full">
                          <div
                            className={cn(
                              "w-9 h-6 rounded-[3px] border-2 flex items-center justify-end p-1",
                              option.swatch
                            )}
                          >
                            <span
                              className={cn(
                                "w-2.5 h-2.5 rounded-[1px] border border-[#171717]",
                                option.accent
                              )}
                            />
                          </div>
                          {selected && (
                            <span className="w-5 h-5 rounded-[3px] bg-primary text-primary-foreground border-2 border-[var(--nb-border)] flex items-center justify-center">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <Icon className="w-3.5 h-3.5 text-foreground" />
                            <span className="font-display text-sm font-bold text-foreground">
                              {option.label}
                            </span>
                          </div>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            {option.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* ── 2. Workspace Preferences ───────────────────────────── */}
            <section
              id="workspace"
              className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb overflow-hidden scroll-mt-6"
            >
              <div className="px-5 py-4 border-b-2 border-[var(--nb-border-subtle)] flex flex-wrap items-center justify-between gap-2 bg-secondary/40">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-[4px] bg-[var(--nb-blue-soft)] border-2 border-[var(--nb-border)] flex items-center justify-center shrink-0">
                    <SlidersHorizontal className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <h2 className="font-display text-base font-bold text-foreground">
                      Workspace Preferences
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Sidebar layout, pinned AI tools, and local navigation defaults
                    </p>
                  </div>
                </div>
                <Badge variant="outline" className="font-mono text-[10px]">
                  This browser
                </Badge>
              </div>

              <div className="p-5 divide-y-2 divide-[var(--nb-border)]/10 space-y-1">
                {/* Collapsed sidebar toggle */}
                <div className="flex items-center justify-between gap-4 py-3 first:pt-0">
                  <div className="space-y-0.5">
                    <Label
                      htmlFor="pref-collapsed-sidebar"
                      className="text-sm font-bold text-foreground cursor-pointer"
                    >
                      Compact desktop sidebar
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Start with the narrow icon rail on desktop screens for maximum reading space.
                    </p>
                  </div>
                  <Switch
                    id="pref-collapsed-sidebar"
                    checked={isHydrated ? prefs.sidebarCollapsed : false}
                    onCheckedChange={(checked) => {
                      setSidebarCollapsed(checked);
                      toast.success(
                        checked
                          ? "Sidebar collapsed to compact rail"
                          : "Sidebar expanded"
                      );
                    }}
                  />
                </div>

                {/* Document timestamps toggle */}
                <div className="flex items-center justify-between gap-4 py-3.5">
                  <div className="space-y-0.5">
                    <Label
                      htmlFor="pref-doc-timestamps"
                      className="text-sm font-bold text-foreground cursor-pointer"
                    >
                      Show document timestamps
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Display relative edit dates beneath documents in the sidebar library.
                    </p>
                  </div>
                  <Switch
                    id="pref-doc-timestamps"
                    checked={isHydrated ? prefs.showDocTimestamps : true}
                    onCheckedChange={() => {
                      toggleShowDocTimestamps();
                      toast.success("Sidebar timestamp display updated");
                    }}
                  />
                </div>

                {/* Pinned AI Tools */}
                <div className="py-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-foreground flex items-center gap-1.5">
                        <Pin className="w-3.5 h-3.5 text-primary" />
                        <span>Pinned AI Tools</span>
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Choose which AI engines appear as one-click shortcuts in your sidebar.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        resetPinnedTools();
                        toast.success("Pinned AI tools reset to defaults");
                      }}
                      className="h-7 px-2.5 text-xs gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset defaults</span>
                    </Button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {AI_ACTIONS.map((tool) => {
                      const Icon = tool.icon;
                      const pinned =
                        isHydrated && prefs.pinnedTools.includes(tool.value);
                      return (
                        <button
                          key={tool.value}
                          type="button"
                          aria-pressed={pinned}
                          onClick={() => {
                            const nextPinned = togglePinnedTool(tool.value);
                            toast.success(
                              nextPinned
                                ? `Pinned ${tool.sidebarLabel} to sidebar`
                                : `Unpinned ${tool.sidebarLabel}`
                            );
                          }}
                          className={cn(
                            "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] border-2 text-xs font-bold transition-all cursor-pointer",
                            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            pinned
                              ? "bg-primary text-primary-foreground border-[var(--nb-border)] shadow-nb-xs"
                              : "bg-background text-muted-foreground border-[var(--nb-border-subtle)] hover:border-[var(--nb-border)] hover:text-foreground"
                          )}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span>{tool.sidebarLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Clear Recent History */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-3.5 pb-0.5">
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-foreground">
                      Recent documents history
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {isHydrated
                        ? prefs.recentDocs.length === 0
                          ? "No recent documents recorded in this browser."
                          : `${prefs.recentDocs.length} recent document${prefs.recentDocs.length === 1 ? "" : "s"} tracked locally.`
                        : "Loading local history…"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!isHydrated || prefs.recentDocs.length === 0}
                    onClick={() => {
                      clearRecent();
                      toast.success("Recent document history cleared");
                    }}
                    className="gap-1.5 text-xs"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear recent</span>
                  </Button>
                </div>
              </div>
            </section>

            {/* ── 3. Account Information ─────────────────────────────── */}
            <section
              id="account"
              className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb overflow-hidden scroll-mt-6"
            >
              <div className="px-5 py-4 border-b-2 border-[var(--nb-border-subtle)] flex flex-wrap items-center justify-between gap-2 bg-secondary/40">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-[4px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] flex items-center justify-center shrink-0">
                    <UserIcon className="w-4 h-4 text-[#171717]" />
                  </div>
                  <div>
                    <h2 className="font-display text-base font-bold text-foreground">
                      Account Information
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Profile identity, display name, and sign-in email
                    </p>
                  </div>
                </div>
                <Link
                  href={profileHref}
                  className="font-mono text-xs font-bold text-primary hover:underline inline-flex items-center gap-1"
                >
                  <span>Full profile</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="p-5 space-y-5">
                <div className="flex items-center gap-4 pb-4 border-b border-[var(--nb-border-subtle)]">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={savedName}
                      className="w-12 h-12 rounded-[4px] border-2 border-[var(--nb-border)] shadow-nb-xs object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-[4px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] shadow-nb-xs flex items-center justify-center shrink-0">
                      <span className="font-display text-base font-bold text-[#171717]">
                        {initials}
                      </span>
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-display text-base font-bold text-foreground truncate">
                      {savedName}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground truncate">
                      {user.email}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSaveName} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label
                          htmlFor="settings-display-name"
                          className="text-xs font-bold uppercase tracking-wider"
                        >
                          Display name
                        </Label>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {draftName.trim().length}/{DISPLAY_NAME_MAX_LENGTH}
                        </span>
                      </div>
                      <Input
                        id="settings-display-name"
                        value={draftName}
                        onChange={(e) => {
                          setDraftName(e.target.value);
                          if (nameError) setNameError(null);
                        }}
                        maxLength={DISPLAY_NAME_MAX_LENGTH}
                        placeholder="Your display name"
                        aria-invalid={!!nameError}
                      />
                      {nameError ? (
                        <p className="text-xs font-semibold text-destructive" role="alert">
                          {nameError}
                        </p>
                      ) : (
                        <p className="text-[11px] text-muted-foreground">
                          Displayed across your workspace.
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label
                        htmlFor="settings-email"
                        className="text-xs font-bold uppercase tracking-wider"
                      >
                        Email address
                      </Label>
                      <div className="relative">
                        <Input
                          id="settings-email"
                          value={user.email}
                          disabled
                          className="pr-9 bg-secondary/70"
                        />
                        <Mail className="w-4 h-4 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        Managed via {providerLabel} (read-only).
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    {isNameDirty && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setDraftName(savedName);
                          setNameError(null);
                        }}
                        disabled={isSavingName}
                        className="text-xs"
                      >
                        Cancel
                      </Button>
                    )}
                    <Button
                      type="submit"
                      size="sm"
                      disabled={
                        isSavingName || !isNameDirty || !nameValidation.valid
                      }
                      className="gap-1.5 text-xs"
                    >
                      {isSavingName ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Saving…</span>
                        </>
                      ) : (
                        <span>Save Changes</span>
                      )}
                    </Button>
                  </div>
                </form>
              </div>
            </section>

            {/* ── 4. Subscription & Usage ────────────────────────────── */}
            <section
              id="subscription"
              className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb overflow-hidden scroll-mt-6"
            >
              <div className="px-5 py-4 border-b-2 border-[var(--nb-border-subtle)] flex flex-wrap items-center justify-between gap-2 bg-secondary/40">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-[4px] bg-[var(--nb-blue-soft)] border-2 border-[var(--nb-border)] flex items-center justify-center shrink-0">
                    <Zap className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <h2 className="font-display text-base font-bold text-foreground">
                      Subscription & AI Usage
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Daily AI action quota and plan tier
                    </p>
                  </div>
                </div>
                <Badge
                  variant={planKey === "free" ? "orange" : "brand"}
                  className="font-mono text-[11px]"
                >
                  {planLabel}
                </Badge>
              </div>

              <div className="p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-[4px] border-2 border-[var(--nb-border)] bg-secondary/50 p-4">
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                        Today&apos;s AI Allowance
                      </span>
                      <span className="font-mono text-xs font-bold text-foreground">
                        {creditsUsed} / {dailyLimit} used
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-valuenow={creditsUsed}
                      aria-valuemin={0}
                      aria-valuemax={dailyLimit}
                      aria-label="Daily AI credits used"
                      className="h-3 w-full rounded-[2px] border-2 border-[var(--nb-border)] bg-background overflow-hidden"
                    >
                      <div
                        className={cn(
                          "h-full transition-all",
                          usagePct >= 90 ? "bg-destructive" : "bg-[var(--nb-orange)]"
                        )}
                        style={{ width: `${usagePct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground pt-0.5">
                      {creditsRemaining} AI action{creditsRemaining === 1 ? "" : "s"} remaining today · Resets at 00:00 UTC.
                    </p>
                  </div>

                  <Link href="/pricing" className="shrink-0">
                    <Button
                      size="sm"
                      variant={planKey === "free" ? "default" : "outline"}
                      className="gap-1.5 text-xs w-full sm:w-auto"
                    >
                      {planKey === "free" ? (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Upgrade to Pro</span>
                        </>
                      ) : (
                        <>
                          <Crown className="w-3.5 h-3.5" />
                          <span>Manage Plan</span>
                        </>
                      )}
                    </Button>
                  </Link>
                </div>
              </div>
            </section>

            {/* ── 5. Security, Export & Sign-Out ─────────────────────── */}
            <section
              id="security"
              className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb overflow-hidden scroll-mt-6"
            >
              <div className="px-5 py-4 border-b-2 border-[var(--nb-border-subtle)] flex items-center gap-2.5 bg-secondary/40">
                <div className="w-8 h-8 rounded-[4px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4 text-[#171717]" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-foreground">
                    Security, Export & Session
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Backup your notes, review authentication status, or sign out
                  </p>
                </div>
              </div>

              <div className="p-5 divide-y-2 divide-[var(--nb-border)]/10">
                {/* Working Data Export */}
                <div className="flex flex-wrap items-center justify-between gap-4 py-3 first:pt-0">
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-foreground">
                      Export workspace backup
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Download all saved documents and local workspace preferences as a JSON archive.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleExportBackup}
                    disabled={isExporting}
                    className="gap-1.5 text-xs"
                  >
                    {isExporting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Exporting…</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        <span>Export JSON</span>
                      </>
                    )}
                  </Button>
                </div>

                {/* Auth provider & verification */}
                <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-foreground">
                      Authentication & verification
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Signed in via {providerLabel} · Member since {memberSince}
                    </p>
                  </div>
                  <Badge
                    variant={user.email_verified ? "sage" : "secondary"}
                    className="font-mono text-[10px]"
                  >
                    {user.email_verified ? "Verified email" : "TLS encrypted"}
                  </Badge>
                </div>

                {/* Copyable Account ID */}
                <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-bold text-foreground">
                      Account identifier
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground truncate max-w-[260px] sm:max-w-sm">
                      {user.id}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopyUserId}
                    className="gap-1.5 text-xs"
                  >
                    {copiedId ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy ID</span>
                      </>
                    )}
                  </Button>
                </div>

                {/* Sign out */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-4 pb-0.5">
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-destructive">
                      Sign out of StudyOS
                    </p>
                    <p className="text-xs text-muted-foreground">
                      End your current authenticated session on this device.
                    </p>
                  </div>

                  {isPreview ? (
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => toast.info("Sign-out disabled in preview mode")}
                      className="gap-1.5 text-xs"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign out</span>
                    </Button>
                  ) : (
                    <Dialog open={signOutOpen} onOpenChange={setSignOutOpen}>
                      <DialogTrigger asChild>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          className="gap-1.5 text-xs"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>Sign out</span>
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Sign out of StudyOS?</DialogTitle>
                          <DialogDescription>
                            You will be signed out of {user.email} and redirected to the home page. Unsaved browser-only drafts won&apos;t sync.
                          </DialogDescription>
                        </DialogHeader>
                        <DialogFooter>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setSignOutOpen(false)}
                          >
                            Cancel
                          </Button>
                          <form action="/auth/signout" method="post">
                            <Button
                              type="submit"
                              variant="destructive"
                              className="gap-1.5 w-full sm:w-auto"
                            >
                              <LogOut className="w-3.5 h-3.5" />
                              <span>Confirm sign out</span>
                            </Button>
                          </form>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
