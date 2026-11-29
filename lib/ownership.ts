export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface OwnershipVerificationResult {
  valid: boolean;
  status?: number;
  error?: string;
  document?: {
    id: string;
    user_id: string;
    title: string;
  };
}

/**
 * Validates documentId format and verifies that the document exists
 * and belongs to the specified userId.
 *
 * Uses the user-scoped supabase client (RLS-enabled) to prevent data leakage.
 * Returns:
 * - status: 400 for malformed documentId
 * - status: 404 for non-existent or unowned document (does not leak existence)
 * - status: 500 for database query errors
 */
export async function verifyDocumentOwnership(
  supabase: any,
  userId: string,
  documentId: string,
): Promise<OwnershipVerificationResult> {
  if (!documentId || typeof documentId !== "string" || !UUID_REGEX.test(documentId.trim())) {
    return {
      valid: false,
      status: 400,
      error: "Invalid document ID format",
    };
  }

  const trimmedId = documentId.trim();

  const { data, error } = await supabase
    .from("documents")
    .select("id, user_id, title")
    .eq("id", trimmedId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    console.error("Error verifying document ownership:", error);
    return {
      valid: false,
      status: 500,
      error: "Failed to verify document ownership",
    };
  }

  if (!data) {
    return {
      valid: false,
      status: 404,
      error: "Document not found",
    };
  }

  return {
    valid: true,
    document: data,
  };
}

export interface ConversationOwnershipResult {
  valid: boolean;
  status?: number;
  error?: string;
  conversation?: {
    id: string;
    user_id: string;
    document_id: string | null;
  };
}

/**
 * Validates conversationId format and verifies that the conversation exists
 * and belongs to the specified userId.
 *
 * Uses the user-scoped supabase client (RLS-enabled) to prevent data leakage.
 * Returns:
 * - status: 400 for malformed conversationId
 * - status: 404 for non-existent or unowned conversation (does not leak existence)
 * - status: 500 for database query errors
 */
export async function verifyConversationOwnership(
  supabase: any,
  userId: string,
  conversationId: string,
): Promise<ConversationOwnershipResult> {
  if (
    !conversationId ||
    typeof conversationId !== "string" ||
    !UUID_REGEX.test(conversationId.trim())
  ) {
    return {
      valid: false,
      status: 400,
      error: "Invalid conversation ID format",
    };
  }

  const trimmedId = conversationId.trim();

  const { data, error } = await supabase
    .from("ai_conversations")
    .select("id, user_id, document_id")
    .eq("id", trimmedId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    console.error("Error verifying conversation ownership:", error);
    return {
      valid: false,
      status: 500,
      error: "Failed to verify conversation",
    };
  }

  if (!data) {
    return {
      valid: false,
      status: 404,
      error: "Conversation not found",
    };
  }

  return {
    valid: true,
    conversation: data,
  };
}

export interface ChatHistoryMessage {
  role: "user" | "assistant";
  content: string;
}

/**
 * Loads conversation history directly from the database (ai_messages)
 * ordered chronologically and capped to a maximum limit.
 * Completely isolates the AI context from untrusted client-supplied history.
 */
export async function loadConversationHistory(
  client: any,
  conversationId: string,
  limit: number = 20,
): Promise<ChatHistoryMessage[]> {
  const { data: dbMessages, error: historyError } = await client
    .from("ai_messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(limit);

  if (historyError) {
    console.error("Error loading conversation history from DB:", historyError);
    return [];
  }

  if (!dbMessages || !Array.isArray(dbMessages)) {
    return [];
  }

  return dbMessages
    .filter((m: any) => m.role === "user" || m.role === "assistant")
    .map((m: any) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    }));
}

