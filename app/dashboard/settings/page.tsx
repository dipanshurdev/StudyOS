import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { getOrFetchUser } from "@/lib/db";
import { SettingsView } from "@/components/dashboard/settings-view";

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser) {
    redirect("/login");
  }

  const userDetails =
    (await getOrFetchUser({
      id: authUser.id,
      email: authUser.email!,
      display_name:
        authUser.user_metadata?.full_name ||
        authUser.email?.split("@")[0] ||
        "Student",
    })) ??
    ({
      id: authUser.id,
      email: authUser.email!,
      display_name:
        authUser.user_metadata?.full_name ||
        authUser.email?.split("@")[0] ||
        "Student",
      avatar_url: authUser.user_metadata?.avatar_url || null,
      plan_type: "free",
      ai_credits_used_today: 0,
      study_streak: 0,
      created_at: authUser.created_at,
    } as any);

  const userData = {
    id: authUser.id,
    name:
      userDetails.display_name ||
      authUser.user_metadata?.full_name ||
      authUser.email?.split("@")[0] ||
      "Student",
    email: authUser.email || userDetails.email || "",
    avatar_url:
      userDetails.avatar_url || authUser.user_metadata?.avatar_url || null,
    plan_type: userDetails.plan_type || "free",
    ai_credits_used_today: userDetails.ai_credits_used_today || 0,
    study_streak: userDetails.study_streak || 0,
    created_at: userDetails.created_at || authUser.created_at,
    auth_provider:
      (authUser.app_metadata?.provider as string | undefined) || "email",
    email_verified: Boolean(authUser.email_confirmed_at),
  };

  return <SettingsView user={userData} />;
}
