import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { getOrFetchUser } from "@/lib/db";
import { ProfileView } from "@/components/dashboard/profile-view";

export default async function ProfilePage() {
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
      longest_streak: 0,
      last_study_date: null,
      created_at: authUser.created_at,
      updated_at: authUser.updated_at || authUser.created_at,
    } as any);

  const nowIso = new Date().toISOString();

  const [
    { count: documentsCount, data: recentDocsData },
    { count: flashcardsCount },
    { count: dueFlashcardsCount },
    { count: totalAiActions },
  ] = await Promise.all([
    supabase
      .from("documents")
      .select("id, title, created_at, updated_at", { count: "exact" })
      .eq("user_id", authUser.id)
      .order("updated_at", { ascending: false })
      .limit(4),
    supabase
      .from("flashcards")
      .select("*", { count: "exact", head: true })
      .eq("user_id", authUser.id),
    supabase
      .from("flashcards")
      .select("*", { count: "exact", head: true })
      .eq("user_id", authUser.id)
      .lte("next_review_date", nowIso),
    supabase
      .from("ai_requests")
      .select("*", { count: "exact", head: true })
      .eq("user_id", authUser.id),
  ]);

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
    longest_streak: userDetails.longest_streak || 0,
    last_study_date: userDetails.last_study_date || null,
    created_at: userDetails.created_at || authUser.created_at,
    updated_at: userDetails.updated_at || null,
    auth_provider:
      (authUser.app_metadata?.provider as string | undefined) || "email",
    email_verified: Boolean(authUser.email_confirmed_at),
  };

  return (
    <ProfileView
      user={userData}
      stats={{
        documentsCount: documentsCount || 0,
        flashcardsCount: flashcardsCount || 0,
        dueFlashcardsCount: dueFlashcardsCount || 0,
        totalAiActions: totalAiActions || 0,
        recentDocuments: (recentDocsData || []).map((doc: any) => ({
          id: doc.id,
          title: doc.title || "Untitled Document",
          created_at: doc.created_at,
          updated_at: doc.updated_at,
        })),
      }}
    />
  );
}
