/**
 * Client-Side Idempotency Helpers (Track 4E)
 *
 * Provides browser-safe, deterministic state management for:
 * 1. AI Action requests (/api/ai): Idempotency-Key tracking and reuse across retries.
 * 2. Chat requests (/api/chat): client_message_id and Idempotency-Key tracking across retries.
 *
 * Guarantees:
 * - Pure client-safe implementation (no Node-only modules like node:crypto).
 * - Generates conformant RFC 4122 v4 UUIDs via globalThis.crypto or fallback.
 * - Identifiers are reused if and only if the logical operation matches (retry).
 * - Identifiers are reset upon definitive success or when prompt/action parameters change.
 * - No sensitive prompt data persisted to localStorage/sessionStorage.
 */

/**
 * Generates an RFC 4122 v4 compliant UUID in browser and Node environments.
 */
export function generateClientUUID(): string {
  if (
    typeof globalThis !== "undefined" &&
    globalThis.crypto &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return globalThis.crypto.randomUUID();
  }

  // RFC 4122 v4 compliant fallback
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * In-flight state tracking a pending or failed AI generation operation.
 */
export interface AIOperationState {
  action: string;
  content: string;
  documentId: string | null;
  idempotencyKey: string;
}

export interface AIOperationParams {
  action: string;
  content: string;
  documentId: string | null;
}

export interface AIOperationResult {
  state: AIOperationState;
  isRetry: boolean;
}

/**
 * Resolves or initializes the client-side idempotency state for an AI generation request.
 * If the parameters match a pending (un-settled or failed) operation, the previous
 * idempotency key is preserved for the retry. If parameters differ or no pending operation
 * exists, a brand new idempotency key is generated.
 */
export function getOrStartAIOperation(
  current: AIOperationState | null,
  params: AIOperationParams,
): AIOperationResult {
  const normAction = params.action.trim().toLowerCase();
  const normContent = params.content.trim();
  const normDocId = params.documentId ? params.documentId.trim() : null;

  if (
    current &&
    current.action === normAction &&
    current.content === normContent &&
    current.documentId === normDocId
  ) {
    return {
      state: current,
      isRetry: true,
    };
  }

  const newState: AIOperationState = {
    action: normAction,
    content: normContent,
    documentId: normDocId,
    idempotencyKey: generateClientUUID(),
  };

  return {
    state: newState,
    isRetry: false,
  };
}

/**
 * In-flight state tracking a pending or failed Chat message operation.
 */
export interface ChatOperationState {
  message: string;
  conversationId: string | null;
  documentId: string | null;
  clientMessageId: string;
  idempotencyKey: string;
}

export interface ChatOperationParams {
  message: string;
  conversationId: string | null;
  documentId: string | null;
}

export interface ChatOperationResult {
  state: ChatOperationState;
  isRetry: boolean;
}

/**
 * Resolves or initializes the client-side idempotency state for a chat message request.
 *
 * Rules:
 * - If the message text and document match the pending operation, it is treated as a retry.
 * - For a new conversation (conversationId === null), retrying after a lost response
 *   preserves the client_message_id and idempotencyKey even if conversationId is still null.
 * - For an existing conversation, the conversationId is preserved.
 * - If the message content changes, new identifiers are generated.
 */
export function getOrStartChatOperation(
  current: ChatOperationState | null,
  params: ChatOperationParams,
): ChatOperationResult {
  const normMessage = params.message.trim();
  const normDocId = params.documentId ? params.documentId.trim() : null;
  const normConvId = params.conversationId ? params.conversationId.trim() : null;

  if (current && current.message === normMessage && current.documentId === normDocId) {
    // If conversation was null and remains null, or matches existing convId: valid retry
    const convMatches =
      current.conversationId === normConvId ||
      current.conversationId === null ||
      normConvId === null;

    if (convMatches) {
      return {
        state: {
          ...current,
          // If conversationId was discovered in the interim, update it while preserving IDs
          conversationId: normConvId || current.conversationId,
        },
        isRetry: true,
      };
    }
  }

  const newState: ChatOperationState = {
    message: normMessage,
    conversationId: normConvId,
    documentId: normDocId,
    clientMessageId: generateClientUUID(),
    idempotencyKey: generateClientUUID(),
  };

  return {
    state: newState,
    isRetry: false,
  };
}
