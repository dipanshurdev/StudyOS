"use client";

import { useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useRef, Suspense } from "react";
import { ModernSidebar } from "@/components/dashboard/modern-sidebar";
import { AppHeader } from "@/components/dashboard/app-header";
import { MobileBottomNav } from "@/components/dashboard/mobile-bottom-nav";
import { CommandPalette } from "@/components/dashboard/command-palette";
import { ProfileView } from "@/components/dashboard/profile-view";

const SAMPLE_USER = {
  id: "preview-user-123",
  name: "Alex Rivera",
  email: "alex.rivera@stanford.edu",
  avatar_url: null,
  plan_type: "free",
  ai_credits_used_today: 4,
  study_streak: 5,
  longest_streak: 12,
  last_study_date: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
  created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 45).toISOString(),
  updated_at: new Date().toISOString(),
  auth_provider: "google",
  email_verified: true,
};

const SAMPLE_STATS = {
  documentsCount: 6,
  flashcardsCount: 28,
  dueFlashcardsCount: 5,
  totalAiActions: 64,
  recentDocuments: [
    {
      id: "doc-1",
      title: "Cognitive Neuroscience — Memory Consolidation & Hippocampal Replay",
      created_at: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
      updated_at: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    },
    {
      id: "doc-2",
      title: "Microeconomics — Price Elasticity of Demand & Consumer Surplus",
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
      updated_at: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
    },
    {
      id: "doc-3",
      title: "Computer Architecture — Instruction Pipelining & Branch Prediction",
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 52).toISOString(),
      updated_at: new Date(Date.now() - 1000 * 60 * 60 * 52).toISOString(),
    },
  ],
};

function ProfilePreviewContent() {
  const searchParams = useSearchParams();
  const { setTheme } = useTheme();
  const themeParam = searchParams.get("theme");
  const appliedParamRef = useRef<string | null>(null);

  useEffect(() => {
    if (
      (themeParam === "dark" || themeParam === "light") &&
      appliedParamRef.current !== themeParam
    ) {
      appliedParamRef.current = themeParam;
      setTheme(themeParam);
    }
  }, [themeParam, setTheme]);

  return (
    <div className="flex h-screen bg-background overflow-hidden antialiased">
      <CommandPalette />
      <ModernSidebar user={SAMPLE_USER} />
      <div className="flex-1 flex flex-col overflow-hidden min-w-0 relative">
        <AppHeader user={SAMPLE_USER} />
        <main className="flex-1 overflow-y-auto min-w-0 bg-background pb-16 md:pb-0">
          <ProfileView user={SAMPLE_USER} stats={SAMPLE_STATS} isPreview />
        </main>
        <MobileBottomNav />
      </div>
    </div>
  );
}

export default function PreviewProfilePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <ProfilePreviewContent />
    </Suspense>
  );
}
