// Pure Supabase database utilities
import { supabaseAdmin } from "./supabase";
import type { User, Document } from "./models";

export async function getUserById(userId: string): Promise<User | null> {
  const { data, error } = await supabaseAdmin
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

  if (error) return null;
  return data as User;
}

export async function createUser(user: Partial<User>) {
  const { data, error } = await supabaseAdmin
    .from("users")
    .insert(user as any)
    .select()
    .single();

  if (error) throw error;
  return data as User;
}

export async function getOrCreateUser(user: {
  id: string;
  email: string;
  display_name: string;
}): Promise<User> {
  // Use try/catch to handle potential errors including uniqueness violations
  try {
    const { data, error } = await supabaseAdmin
      .from("users")
      .upsert(
        {
          id: user.id,
          email: user.email,
          display_name: user.display_name,
          updated_at: new Date().toISOString(),
        } as any,
        { onConflict: "id" },
      )
      .select()
      .single();

    if (error) {
      // Check for email uniqueness violation (23505)
      // This happens if the user exists with a different ID
      if (error.code === "23505" && error.message.includes("email")) {
        console.warn(
          "Email conflict detected for",
          user.email,
          "Attempting to fix staleness...",
        );

        // Delete the old record that has this email but different ID
        await supabaseAdmin.from("users").delete().eq("email", user.email);

        // Retry the upsert
        const { data: retryData, error: retryError } = await supabaseAdmin
          .from("users")
          .upsert(
            {
              id: user.id,
              email: user.email,
              display_name: user.display_name,
              updated_at: new Date().toISOString(),
            } as any,
            { onConflict: "id" },
          )
          .select()
          .single();

        if (retryError) throw retryError;
        return retryData as User;
      }
      throw error;
    }

    if (data) return data as User;

    // Fallback: fetch the user
    const existingUser = await getUserById(user.id);
    if (!existingUser) {
      throw new Error("Failed to create or retrieve user");
    }
    return existingUser;
  } catch (error) {
    console.error("Error in getOrCreateUser:", error);
    throw error;
  }
}

// Read-mostly path for server components: avoids a write (upsert) on every
// page navigation. Only creates the record when it does not exist yet.
export async function getOrFetchUser(user: {
  id: string;
  email: string;
  display_name: string;
}): Promise<User | null> {
  const existing = await getUserById(user.id);
  if (existing) return existing;

  try {
    return await getOrCreateUser(user);
  } catch (error) {
    console.error("Error creating user record:", error);
    return null;
  }
}

export async function getUserDocuments(userId: string): Promise<Document[]> {
  const { data, error } = await supabaseAdmin
    .from("documents")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) return [];
  return (data || []) as Document[];
}

export async function createDocument(
  userId: string,
  title: string,
  content: string,
): Promise<Document> {
  const { data, error } = await supabaseAdmin
    .from("documents")
    .insert({
      user_id: userId,
      title,
      content,
    } as any)
    .select()
    .single();

  if (error) throw error;
  return data as Document;
}

// Flashcard functions
export async function createFlashcards(
  userId: string,
  documentId: string | null,
  flashcards: Array<{ front: string; back: string }>,
): Promise<any[]> {
  const flashcardsData = flashcards.map((fc) => ({
    user_id: userId,
    document_id: documentId,
    front: fc.front,
    back: fc.back,
    difficulty: 2.5,
    interval_days: 1,
    repetitions: 0,
    ease_factor: 2.5,
    next_review_date: new Date().toISOString(),
  }));

  const { data, error } = await supabaseAdmin
    .from("flashcards")
    .insert(flashcardsData as any)
    .select();

  if (error) throw error;
  return data || [];
}

export async function getUserFlashcards(
  userId: string,
  documentId?: string,
): Promise<any[]> {
  let query = supabaseAdmin
    .from("flashcards")
    .select("*")
    .eq("user_id", userId)
    .order("next_review_date", { ascending: true });

  if (documentId) {
    query = query.eq("document_id", documentId);
  }

  const { data, error } = await query;

  if (error) return [];
  return data || [];
}

export interface UpdateFlashcardReviewResult {
  flashcard?: any;
  error?: string;
  status: 200 | 400 | 404 | 500;
}

export async function updateFlashcardReview(
  userId: string,
  flashcardId: string,
  quality: number,
): Promise<UpdateFlashcardReviewResult> {
  if (!userId || typeof userId !== "string") {
    return { status: 400, error: "User ID is required" };
  }

  if (!flashcardId || typeof flashcardId !== "string") {
    return { status: 400, error: "Flashcard ID is required" };
  }

  if (typeof quality !== "number" || isNaN(quality) || quality < 0 || quality > 5) {
    return { status: 400, error: "Quality must be a number between 0 and 5" };
  }

  const trimmedId = flashcardId.trim();

  // SM-2 algorithm implementation scoped to BOTH flashcard ID and user ID.
  // Avoid selecting unnecessary columns.
  const { data: card, error: fetchError }: any = await supabaseAdmin
    .from("flashcards")
    .select("id, user_id, ease_factor, interval_days, repetitions")
    .eq("id", trimmedId)
    .eq("user_id", userId)
    .maybeSingle();

  if (fetchError) {
    console.error("Error fetching flashcard for review:", fetchError);
    return { status: 500, error: "Database error fetching flashcard" };
  }

  if (!card) {
    // Return 404 for missing or unowned flashcards without leaking existence
    return { status: 404, error: "Flashcard not found" };
  }

  let ease_factor: number = Number(card.ease_factor) || 2.5;
  let interval_days: number = Number(card.interval_days) || 1;
  let repetitions: number = Number(card.repetitions) || 0;

  if (quality >= 3) {
    if (repetitions === 0) {
      interval_days = 1;
    } else if (repetitions === 1) {
      interval_days = 6;
    } else {
      interval_days = Math.round(interval_days * ease_factor);
    }
    repetitions += 1;
  } else {
    repetitions = 0;
    interval_days = 1;
  }

  ease_factor = Math.max(
    1.3,
    ease_factor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)),
  );

  const nextReviewDate = new Date();
  nextReviewDate.setDate(nextReviewDate.getDate() + interval_days);

  const { data, error: updateError }: any = await (supabaseAdmin as any)
    .from("flashcards")
    .update({
      ease_factor,
      interval_days,
      repetitions,
      next_review_date: nextReviewDate.toISOString(),
      last_reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    } as any)
    .eq("id", trimmedId)
    .eq("user_id", userId)
    .select("id, user_id, document_id, front, back, difficulty, interval_days, repetitions, ease_factor, next_review_date, last_reviewed_at, updated_at")
    .single();

  if (updateError) {
    console.error("Error updating flashcard review:", updateError);
    return { status: 500, error: "Failed to update flashcard review" };
  }

  return { status: 200, flashcard: data };
}

// Study streak functions
export async function updateStudyStreak(userId: string): Promise<void> {
  const { error } = await supabaseAdmin.rpc("update_study_streak", {
    user_id_param: userId,
  });

  if (error) {
    // Fallback manual update if function doesn't exist
    const user = await getUserById(userId);
    if (!user) return;

    const today = new Date().toISOString().split("T")[0];
    const lastStudyDate = user.last_study_date;

    if (!lastStudyDate) {
      await supabaseAdmin
        .from("users")
        .update({
          study_streak: 1,
          last_study_date: today,
          longest_streak: 1,
        } as any)
        .eq("id", userId);
    } else if (lastStudyDate !== today) {
      const lastDate = new Date(lastStudyDate);
      const todayDate = new Date(today);
      const diffDays = Math.floor(
        (todayDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24),
      );

      if (diffDays === 1) {
        // Continue streak
        await supabaseAdmin
          .from("users")
          .update({
            study_streak: (user.study_streak || 0) + 1,
            last_study_date: today,
            longest_streak: Math.max(
              user.longest_streak || 0,
              (user.study_streak || 0) + 1,
            ),
          } as any)
          .eq("id", userId);
      } else {
        // Reset streak
        await supabaseAdmin
          .from("users")
          .update({
            study_streak: 1,
            last_study_date: today,
          } as any)
          .eq("id", userId);
      }
    }
  }
}
