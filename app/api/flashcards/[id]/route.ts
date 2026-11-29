import { createClient } from "@/lib/supabase/server";
import { updateFlashcardReview } from "@/lib/db";
import { type NextRequest, NextResponse } from "next/server";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } },
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const resolvedParams = await params;
    const { id } = resolvedParams;

    if (!id || typeof id !== "string") {
      return NextResponse.json(
        { error: "Flashcard ID is required" },
        { status: 400 },
      );
    }

    const body = await request.json();
    const { quality } = body; // Quality: 0-5 (0=complete blackout, 5=perfect recall)

    if (typeof quality !== "number" || quality < 0 || quality > 5) {
      return NextResponse.json(
        { error: "Quality must be a number between 0 and 5" },
        { status: 400 },
      );
    }

    const result = await updateFlashcardReview(user.id, id, quality);

    if (result.status !== 200) {
      return NextResponse.json(
        { error: result.error || "Failed to update flashcard review" },
        { status: result.status },
      );
    }

    return NextResponse.json({ flashcard: result.flashcard, success: true });
  } catch (error) {
    console.error("Flashcard review error:", error);
    return NextResponse.json(
      { error: "Failed to update flashcard review" },
      { status: 500 },
    );
  }
}
