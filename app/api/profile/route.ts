import { createClient } from "@/lib/supabase/server";
import { validateDisplayName } from "@/lib/profile";
import { type NextRequest, NextResponse } from "next/server";

export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const rawName =
      body && typeof body === "object"
        ? (body as Record<string, unknown>).display_name
        : undefined;

    const validation = validateDisplayName(rawName);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const now = new Date().toISOString();

    const { data: updatedUser, error: updateError } = await supabase
      .from("users")
      .update({
        display_name: validation.value,
        updated_at: now,
      })
      .eq("id", user.id)
      .select(
        "id, email, display_name, avatar_url, plan_type, ai_credits_used_today, study_streak, longest_streak, updated_at"
      )
      .single();

    if (updateError) {
      console.error("Profile update error:", updateError);
      return NextResponse.json(
        { error: "Failed to update profile name" },
        { status: 500 }
      );
    }

    // Best-effort sync to auth metadata so auth session metadata stays consistent.
    await supabase.auth
      .updateUser({ data: { full_name: validation.value } })
      .catch(() => null);

    return NextResponse.json({
      user: updatedUser,
      message: "Display name updated.",
    });
  } catch (error) {
    console.error("Profile PATCH error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
