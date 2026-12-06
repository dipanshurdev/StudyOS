import type React from "react";
import { ModernSidebar } from "@/components/dashboard/modern-sidebar";
import { AppHeader } from "@/components/dashboard/app-header";
import { MobileBottomNav } from "@/components/dashboard/mobile-bottom-nav";
import { CommandPalette } from "@/components/dashboard/command-palette";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { getOrFetchUser } from "@/lib/db";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const userDetails =
    (await getOrFetchUser({
      id: user.id,
      email: user.email!,
      display_name:
        user.user_metadata?.full_name || user.email?.split("@")[0] || "Student",
    })) ??
    ({
      plan_type: "free",
      display_name: user.email?.split("@")[0] || "Student",
      ai_credits_used_today: 0,
      study_streak: 0,
    } as any);

  const userData = {
    id: user.id,
    email: user.email,
    name: userDetails.display_name,
    plan_type: userDetails.plan_type || "free",
    ai_credits_used_today: userDetails.ai_credits_used_today || 0,
    study_streak: userDetails.study_streak || 0,
  };

  return (
    <div className="flex h-screen bg-background overflow-hidden antialiased">
      <CommandPalette />
      <ModernSidebar user={userData} />
      <div className="flex-1 flex flex-col overflow-hidden min-w-0 relative">
        <AppHeader user={userData} />
        <main className="flex-1 overflow-y-auto min-w-0 bg-background pb-16 md:pb-0">
          {children}
        </main>
        <MobileBottomNav />
      </div>
    </div>
  );
}
