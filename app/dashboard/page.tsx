import { createClient } from "@/lib/supabase/server";
import { getUserDocuments, getOrFetchUser } from "@/lib/db";
import { extractDocumentPreview } from "@/lib/library";
import { redirect } from "next/navigation";
import { DashboardView } from "@/components/dashboard/dashboard-view";

export default async function DashboardPage() {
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

  const rawDocuments = await getUserDocuments(authUser.id);

  const documents = (rawDocuments || []).map((doc: any) => {
    const { wordCount, excerpt } = extractDocumentPreview(doc.content, 220);
    return {
      id: doc.id,
      user_id: doc.user_id,
      title: doc.title || "Untitled Document",
      wordCount,
      excerpt,
      created_at: doc.created_at,
      updated_at: doc.updated_at,
    };
  });

  const userData = {
    id: authUser.id,
    email: authUser.email,
    name: userDetails.display_name,
    plan_type: userDetails.plan_type || "free",
    ai_credits_used_today: userDetails.ai_credits_used_today || 0,
    study_streak: userDetails.study_streak || 0,
    longest_streak: userDetails.longest_streak || 0,
  };

  return <DashboardView user={userData} documents={documents} />;
}
