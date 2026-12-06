"use client";

import { useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useRef, Suspense } from "react";
import { ModernSidebar } from "@/components/dashboard/modern-sidebar";
import { AppHeader } from "@/components/dashboard/app-header";
import { MobileBottomNav } from "@/components/dashboard/mobile-bottom-nav";
import { CommandPalette } from "@/components/dashboard/command-palette";
import { SettingsView } from "@/components/dashboard/settings-view";

const SAMPLE_USER = {
  id: "preview-user-123",
  name: "Alex Rivera",
  email: "alex.rivera@stanford.edu",
  avatar_url: null,
  plan_type: "free",
  ai_credits_used_today: 4,
  study_streak: 5,
  created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 45).toISOString(),
  auth_provider: "google",
  email_verified: true,
};

function SettingsPreviewContent() {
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
          <SettingsView user={SAMPLE_USER} isPreview />
        </main>
        <MobileBottomNav />
      </div>
    </div>
  );
}

export default function PreviewSettingsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <SettingsPreviewContent />
    </Suspense>
  );
}
