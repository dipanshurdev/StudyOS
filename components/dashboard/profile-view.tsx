"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Calendar,
  Check,
  Copy,
  Crown,
  FileText,
  Flame,
  Layers,
  Loader2,
  Mail,
  Settings,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  Zap,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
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

export interface ProfileRecentDocument {
  id: string;
  title: string;
  updated_at?: string | null;
  created_at: string;
}

export interface ProfileViewProps {
  user: {
    id: string;
    name: string;
    email: string;
    avatar_url?: string | null;
    plan_type: PlanType | string;
    ai_credits_used_today: number;
    study_streak: number;
    longest_streak: number;
    last_study_date?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
    auth_provider?: string | null;
    email_verified?: boolean;
  };
  stats: {
    documentsCount: number;
    flashcardsCount: number;
    dueFlashcardsCount: number;
    totalAiActions: number;
    recentDocuments: ProfileRecentDocument[];
  };
  isPreview?: boolean;
}

export function ProfileView({
  user,
  stats,
  isPreview = false,
}: ProfileViewProps) {
  const router = useRouter();
  const [savedName, setSavedName] = useState(user.name);
  const [draftName, setDraftName] = useState(user.name);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);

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
    : "Active account";

  const lastStudyLabel = user.last_study_date
    ? format(new Date(user.last_study_date), "MMM d, yyyy")
    : "No sessions recorded yet";

  const validation = validateDisplayName(draftName);
  const normalizedDraft = validation.valid ? validation.value : draftName.trim();
  const isDirty = normalizedDraft !== savedName.trim();

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const check = validateDisplayName(draftName);
    if (!check.valid) {
      setErrorMsg(check.error);
      return;
    }

    if (check.value === savedName.trim()) {
      return;
    }

    if (isPreview) {
      setSavedName(check.value);
      setDraftName(check.value);
      toast.success("Display name updated (preview)");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ display_name: check.value }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = payload?.error || "Could not update display name.";
        setErrorMsg(msg);
        toast.error(msg);
        return;
      }

      const persistedName = payload?.user?.display_name || check.value;
      setSavedName(persistedName);
      setDraftName(persistedName);
      toast.success("Display name updated");
      router.refresh();
    } catch {
      const msg = "Network error while saving profile.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setIsSaving(false);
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

  const settingsHref = isPreview ? "/preview/settings" : "/dashboard/settings";
  const analyticsHref = isPreview ? "/preview/analytics" : "/dashboard/analytics";
  const dashboardHref = isPreview ? "/preview/dashboard" : "/dashboard";

  return (
    <div className="min-h-full">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9 space-y-7 pb-16">
        {/* ── Top Breadcrumb & Quick Actions ─────────────────────────── */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link href={dashboardHref}>
              <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Workspace</span>
              </Button>
            </Link>
            <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              Account Profile
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link href={settingsHref}>
              <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                <Settings className="w-3.5 h-3.5" />
                <span>Settings</span>
              </Button>
            </Link>
            <Link href="/pricing">
              <Button size="sm" className="gap-1.5 text-xs">
                {planKey === "free" ? (
                  <Sparkles className="w-3.5 h-3.5" />
                ) : (
                  <Crown className="w-3.5 h-3.5" />
                )}
                <span>{planKey === "free" ? "Upgrade Plan" : "Manage Plan"}</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* ── Hero Identity Block ────────────────────────────────────── */}
        <section className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb overflow-hidden">
          <div className="h-2.5 bg-[var(--nb-orange)] border-b-2 border-[var(--nb-border)]" />
          <div className="p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4 sm:gap-5 min-w-0">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={savedName}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-[4px] border-2 border-[var(--nb-border)] shadow-nb-xs object-cover shrink-0 bg-secondary"
                />
              ) : (
                <div
                  aria-label="User avatar initials"
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-[4px] border-2 border-[var(--nb-border)] bg-[var(--nb-orange)] shadow-nb-xs flex items-center justify-center shrink-0"
                >
                  <span className="font-display text-2xl sm:text-3xl font-bold text-[#171717]">
                    {initials}
                  </span>
                </div>
              )}

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground tracking-tight truncate">
                    {savedName}
                  </h1>
                  <Badge
                    variant={planKey === "free" ? "orange" : "brand"}
                    className="font-mono text-[11px]"
                  >
                    {planLabel}
                  </Badge>
                </div>

                <p className="font-mono text-xs sm:text-sm text-muted-foreground truncate">
                  {user.email}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] font-medium text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                    {providerLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    Joined {memberSince}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-2 shrink-0">
              <div className="inline-flex items-center gap-2 rounded-[4px] border-2 border-[var(--nb-border)] bg-secondary px-3 py-2 shadow-nb-xs">
                <Zap className="w-4 h-4 text-primary shrink-0" />
                <div className="text-left">
                  <p className="font-mono text-xs font-bold text-foreground leading-tight">
                    {creditsRemaining} / {dailyLimit} left
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    Daily AI actions
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Study Activity Summary Strip (Partitioned Grid) ────────── */}
        <section
          aria-label="Study activity summary"
          className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb grid grid-cols-2 lg:grid-cols-4 divide-y-2 lg:divide-y-0 lg:divide-x-2 divide-[var(--nb-border)] overflow-hidden"
        >
          <div className="p-4 sm:p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Study Streak</span>
              <Flame className="w-4 h-4 text-amber-500" />
            </div>
            <p className="font-display text-2xl sm:text-3xl font-bold text-foreground">
              {user.study_streak}d
            </p>
            <p className="font-mono text-[11px] text-muted-foreground">
              Best streak: {Math.max(user.longest_streak, user.study_streak)}d
            </p>
          </div>

          <div className="p-4 sm:p-5 space-y-1.5 border-l-2 lg:border-l-0 border-[var(--nb-border)]/15">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Study Library</span>
              <BookOpen className="w-4 h-4 text-primary" />
            </div>
            <p className="font-display text-2xl sm:text-3xl font-bold text-foreground">
              {stats.documentsCount}
            </p>
            <p className="font-mono text-[11px] text-muted-foreground">
              {stats.documentsCount === 1 ? "Document saved" : "Documents saved"}
            </p>
          </div>

          <div className="p-4 sm:p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Flashcards</span>
              <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="font-display text-2xl sm:text-3xl font-bold text-foreground">
              {stats.flashcardsCount}
            </p>
            <p className="font-mono text-[11px] text-muted-foreground">
              {stats.dueFlashcardsCount} due for review
            </p>
          </div>

          <div className="p-4 sm:p-5 space-y-1.5 border-l-2 lg:border-l-0 border-[var(--nb-border)]/15">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>AI Generations</span>
              <Sparkles className="w-4 h-4 text-primary" />
            </div>
            <p className="font-display text-2xl sm:text-3xl font-bold text-foreground">
              {stats.totalAiActions}
            </p>
            <Link
              href={analyticsHref}
              className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-primary hover:underline"
            >
              <span>View analytics</span>
              <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
        </section>

        {/* ── Main Content Grid: Identity Form & Account Info ────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Left (2 cols): Profile Details + Recent Notes */}
          <div className="lg:col-span-2 space-y-6">
            {/* Profile Form */}
            <section className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-[var(--nb-border-subtle)]">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-[4px] bg-[var(--nb-blue-soft)] border-2 border-[var(--nb-border)] flex items-center justify-center shrink-0">
                    <UserIcon className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <h2 className="font-display text-base font-bold text-foreground">
                      Profile Identity
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Update how your name appears across StudyOS
                    </p>
                  </div>
                </div>
              </div>

              <form onSubmit={handleSaveName} className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label
                      htmlFor="profile-display-name"
                      className="text-xs font-bold uppercase tracking-wider text-foreground"
                    >
                      Display Name
                    </Label>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {draftName.trim().length}/{DISPLAY_NAME_MAX_LENGTH}
                    </span>
                  </div>
                  <Input
                    id="profile-display-name"
                    value={draftName}
                    onChange={(e) => {
                      setDraftName(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    maxLength={DISPLAY_NAME_MAX_LENGTH}
                    placeholder="Enter your display name"
                    aria-invalid={!!errorMsg}
                  />
                  {errorMsg ? (
                    <p className="text-xs font-semibold text-destructive" role="alert">
                      {errorMsg}
                    </p>
                  ) : (
                    <p className="text-[11px] text-muted-foreground">
                      Shown in your workspace header, sidebar switcher, and greetings.
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="profile-email"
                    className="text-xs font-bold uppercase tracking-wider text-foreground"
                  >
                    Email Address
                  </Label>
                  <div className="relative">
                    <Input
                      id="profile-email"
                      value={user.email}
                      disabled
                      className="pr-9 bg-secondary/70"
                    />
                    <Mail className="w-4 h-4 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Managed via {providerLabel}. Email changes are handled by your sign-in provider.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--nb-border)]/15">
                  {isDirty && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setDraftName(savedName);
                        setErrorMsg(null);
                      }}
                      disabled={isSaving}
                      className="text-xs"
                    >
                      Reset
                    </Button>
                  )}
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isSaving || !isDirty || !validation.valid}
                    className="gap-1.5 text-xs"
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving…</span>
                      </>
                    ) : (
                      <span>Save Name</span>
                    )}
                  </Button>
                </div>
              </form>
            </section>

            {/* Recent Study Notes */}
            <section className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-[var(--nb-border-subtle)]">
                <div>
                  <h2 className="font-display text-base font-bold text-foreground">
                    Recent Study Material
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Jump back into your latest documents
                  </p>
                </div>
                <Link
                  href={dashboardHref}
                  className="font-mono text-xs font-bold text-primary hover:underline inline-flex items-center gap-1"
                >
                  <span>All notes</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {stats.recentDocuments.length === 0 ? (
                <div className="rounded-[4px] border-2 border-dashed border-[var(--nb-border-subtle)] bg-secondary/40 p-6 text-center space-y-2">
                  <FileText className="w-6 h-6 text-muted-foreground mx-auto" />
                  <p className="text-sm font-semibold text-foreground">
                    No documents yet
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Create your first study note from the workspace to start tracking activity.
                  </p>
                </div>
              ) : (
                <div className="divide-y-2 divide-[var(--nb-border)]/10">
                  {stats.recentDocuments.map((doc) => {
                    const timestamp = doc.updated_at || doc.created_at;
                    const docHref = isPreview
                      ? "/preview/document"
                      : `/dashboard/${doc.id}`;
                    return (
                      <Link
                        key={doc.id}
                        href={docHref}
                        className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1 group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-[4px] border-2 border-[var(--nb-border)] bg-secondary flex items-center justify-center shrink-0 group-hover:bg-[var(--nb-orange)] transition-colors">
                            <FileText className="w-4 h-4 text-foreground" />
                          </div>
                          <span className="text-sm font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                            {doc.title || "Untitled Document"}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-muted-foreground shrink-0">
                          {formatDistanceToNow(new Date(timestamp), {
                            addSuffix: true,
                          })}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Right (1 col): Account Snapshot */}
          <aside className="space-y-6">
            <section className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb p-5 space-y-4">
              <div className="pb-3 border-b-2 border-[var(--nb-border-subtle)]">
                <h2 className="font-display text-base font-bold text-foreground">
                  Account Details
                </h2>
                <p className="text-xs text-muted-foreground">
                  Membership & quota metadata
                </p>
              </div>

              <dl className="space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2 py-1">
                  <dt className="text-muted-foreground font-medium">Current Tier</dt>
                  <dd>
                    <Badge
                      variant={planKey === "free" ? "orange" : "brand"}
                      className="font-mono text-[11px]"
                    >
                      {planLabel}
                    </Badge>
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2 py-1 border-t border-[var(--nb-border-subtle)]">
                  <dt className="text-muted-foreground font-medium">Daily AI Quota</dt>
                  <dd className="font-mono font-bold text-foreground">
                    {dailyLimit} / day
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2 py-1 border-t border-[var(--nb-border-subtle)]">
                  <dt className="text-muted-foreground font-medium">Last Study Date</dt>
                  <dd className="font-mono text-foreground">{lastStudyLabel}</dd>
                </div>

                <div className="flex items-center justify-between gap-2 py-1 border-t border-[var(--nb-border-subtle)]">
                  <dt className="text-muted-foreground font-medium">Sign-in Method</dt>
                  <dd className="font-semibold text-foreground">{providerLabel}</dd>
                </div>

                <div className="flex items-center justify-between gap-2 py-1 border-t border-[var(--nb-border-subtle)]">
                  <dt className="text-muted-foreground font-medium">Email Status</dt>
                  <dd>
                    <Badge
                      variant={user.email_verified ? "sage" : "secondary"}
                      className="font-mono text-[10px]"
                    >
                      {user.email_verified ? "Verified" : "Unverified"}
                    </Badge>
                  </dd>
                </div>

                <div className="pt-2 border-t border-[var(--nb-border-subtle)] space-y-1.5">
                  <dt className="text-muted-foreground font-medium">Account ID</dt>
                  <dd className="flex items-center justify-between gap-2 rounded-[4px] border-2 border-[var(--nb-border)] bg-secondary px-2.5 py-1.5">
                    <span className="font-mono text-[11px] text-foreground truncate">
                      {user.id}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyUserId}
                      aria-label="Copy account ID"
                      className="text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
                    >
                      {copiedId ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </dd>
                </div>
              </dl>

              <div className="pt-2 border-t border-[var(--nb-border)]/15 flex flex-col gap-2">
                <Link href={analyticsHref}>
                  <Button variant="outline" size="sm" className="w-full justify-between text-xs">
                    <span className="flex items-center gap-1.5">
                      <BarChart3 className="w-3.5 h-3.5" />
                      Learning Analytics
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
                <Link href={settingsHref}>
                  <Button variant="secondary" size="sm" className="w-full justify-between text-xs">
                    <span className="flex items-center gap-1.5">
                      <Settings className="w-3.5 h-3.5" />
                      Workspace Settings
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
