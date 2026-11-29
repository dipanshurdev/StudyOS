import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { getOrFetchUser } from "@/lib/db";
import { AnalyticsView } from "@/components/dashboard/analytics-view";

export default async function AnalyticsPage() {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser) {
    redirect("/login");
  }

  // Real user profile data
  const userDetails =
    (await getOrFetchUser({
      id: authUser.id,
      email: authUser.email!,
      display_name:
        authUser.user_metadata?.full_name || authUser.email!.split("@")[0] || "Student",
    })) ??
    ({
      id: authUser.id,
      plan_type: "free",
      ai_credits_used_today: 0,
      display_name: authUser.email!.split("@")[0] || "Student",
      study_streak: 0,
      longest_streak: 0,
    } as any);

  // Real documents data
  const { data: rawDocuments } = await supabase
    .from("documents")
    .select("id, title, content, created_at, updated_at")
    .eq("user_id", authUser.id)
    .order("updated_at", { ascending: false });

  // Real AI requests history
  const { data: rawAiRequests } = await supabase
    .from("ai_requests")
    .select("id, action_type, created_at, document_id")
    .eq("user_id", authUser.id)
    .order("created_at", { ascending: true });

  // Real flashcards count
  const { count: flashcardsCount } = await supabase
    .from("flashcards")
    .select("*", { count: "exact", head: true })
    .eq("user_id", authUser.id);

  const userData = {
    id: authUser.id,
    name: userDetails.display_name,
    email: authUser.email,
    plan_type: userDetails.plan_type || "free",
    ai_credits_used_today: userDetails.ai_credits_used_today || 0,
    study_streak: userDetails.study_streak || 0,
    longest_streak: userDetails.longest_streak || 0,
    created_at: userDetails.created_at || authUser.created_at,
  };

  const documents = (rawDocuments || []).map((doc: any) => ({
    id: doc.id,
    title: doc.title || "Untitled Document",
    content: doc.content || "",
    created_at: doc.created_at,
    updated_at: doc.updated_at,
  }));

  const aiRequests = (rawAiRequests || []).map((req: any) => ({
    id: req.id,
    action_type: req.action_type || "summarize",
    created_at: req.created_at,
    document_id: req.document_id,
  }));

  return (
    <AnalyticsView
      user={userData}
      aiRequests={aiRequests}
      documents={documents}
      flashcardsCount={flashcardsCount || 0}
    />
  );
}
