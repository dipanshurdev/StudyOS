import { supabaseAdmin } from "./supabase";

/**
 * Plan daily AI action limits.
 * Quotas:
 * - Free: 10 actions/day
 * - Pro: 100 actions/day
 * - Enterprise: 999 actions/day
 */
export const PLAN_LIMITS = {
  free: 10,
  pro: 100,
  enterprise: 999,
} as const;

export type PlanType = keyof typeof PLAN_LIMITS;

export type AIActionType =
  | "summarize"
  | "explain"
  | "questions"
  | "flashcards"
  | "mindmap"
  | "chat";

// -----------------------------------------------------------------------------
// Reservation & Idempotency Types (Server-Side Internal)
// -----------------------------------------------------------------------------

export interface TryConsumeParams {
  userId: string;
  idempotencyKey: string;
  requestHash: string;
  actionType: AIActionType;
  documentId?: string | null;
  conversationId?: string | null;
  clientMessageId?: string | null;
  leaseDurationSeconds?: number;
}

export interface ReservationSuccess {
  allowed: true;
  status: "reserved";
  reservationId: string;
  leaseToken: string;
  leaseExpiresAt: string;
  remainingCredits: number;
  limit: number;
  httpStatus: 200;
}

export interface SettledReplay {
  allowed: true;
  status: "already_settled";
  reservationId: string;
  result: unknown;
  remainingCredits: number;
  limit: number;
  httpStatus: 200;
}

export interface ReservationFailure {
  allowed: false;
  status?: "mismatch" | "in_flight" | "lease_expired" | "quota_exceeded" | string;
  error: string;
  message?: string;
  retryAfterSeconds?: number;
  remainingCredits?: number;
  limit?: number;
  httpStatus: number;
}

export type ReservationResult = ReservationSuccess | SettledReplay | ReservationFailure;

export interface FinalizeParams {
  reservationId: string;
  leaseToken: string;
  result: unknown;
  chatAssistantMessage?: string | null;
  chatUserMessage?: string | null;
}

export interface FinalizeSuccess {
  success: true;
  status: "settled" | "already_settled";
  reservationId: string;
  result?: unknown;
  studyStreak?: number;
  longestStreak?: number;
  httpStatus: 200;
}

export interface FinalizeFailure {
  success: false;
  error: string;
  message?: string;
  httpStatus: number;
}

export type FinalizeResult = FinalizeSuccess | FinalizeFailure;

export interface RenewLeaseParams {
  reservationId: string;
  leaseToken: string;
  extendSeconds?: number;
}

export interface RenewLeaseResult {
  success: boolean;
  status?: string;
  leaseExpiresAt?: string;
  error?: string;
  httpStatus: number;
}

export interface ReleaseCreditParams {
  reservationId: string;
  leaseToken: string;
  reason?: string;
}

export interface ReleaseCreditResult {
  success: boolean;
  status?: string;
  refunded?: boolean;
  reason?: string;
  error?: string;
  httpStatus: number;
}

// -----------------------------------------------------------------------------
// Client-Safe DTO
// -----------------------------------------------------------------------------

/**
 * Sanitized reservation representation safe to send to browsers.
 * Never includes lease tokens, internal reservation IDs, or service-role metadata.
 */
export interface ClientReservationSummary {
  allowed: boolean;
  status: "reserved" | "already_settled" | "quota_exceeded" | "in_flight" | "error";
  remainingCredits: number;
  limit: number;
  cachedResult?: unknown;
  retryAfterSeconds?: number;
}

export function sanitizeReservationForClient(
  res: ReservationResult,
): ClientReservationSummary {
  if (res.allowed && res.status === "reserved") {
    return {
      allowed: true,
      status: "reserved",
      remainingCredits: res.remainingCredits,
      limit: res.limit,
    };
  }
  if (res.allowed && res.status === "already_settled") {
    return {
      allowed: true,
      status: "already_settled",
      remainingCredits: res.remainingCredits,
      limit: res.limit,
      cachedResult: res.result,
    };
  }
  return {
    allowed: false,
    status:
      res.status === "in_flight"
        ? "in_flight"
        : res.status === "quota_exceeded"
        ? "quota_exceeded"
        : "error",
    remainingCredits: res.remainingCredits ?? 0,
    limit: res.limit ?? 10,
    retryAfterSeconds: res.retryAfterSeconds,
  };
}

// -----------------------------------------------------------------------------
// Core Stored Procedure Callers (Security Definer RPCs via service_role)
// -----------------------------------------------------------------------------

/**
 * Atomically attempts to reserve 1 AI credit under row-level database locks.
 * Evaluates UTC daily reset and quotas.
 * Supports safe retry after a previously released reservation.
 */
export async function reserveAICredit(
  params: TryConsumeParams,
): Promise<ReservationResult> {
  try {
    const { data, error } = await supabaseAdmin.rpc("try_consume_ai_credit", {
      p_user_id: params.userId,
      p_idempotency_key: params.idempotencyKey,
      p_request_hash: params.requestHash,
      p_action_type: params.actionType,
      p_document_id: params.documentId || null,
      p_conversation_id: params.conversationId || null,
      p_client_message_id: params.clientMessageId || null,
      p_lease_duration_seconds: params.leaseDurationSeconds ?? 180,
    });

    if (error) {
      console.error("Database error in try_consume_ai_credit RPC:", error);
      return {
        allowed: false,
        error: "DATABASE_RPC_ERROR",
        message: error.message || "Failed to execute credit reservation RPC",
        httpStatus: 500,
      };
    }

    if (!data || typeof data !== "object") {
      return {
        allowed: false,
        error: "INVALID_RPC_RESPONSE",
        httpStatus: 500,
      };
    }

    // Success: New reservation or safe retry
    if (data.allowed === true && data.status === "reserved") {
      return {
        allowed: true,
        status: "reserved",
        reservationId: data.reservation_id,
        leaseToken: data.lease_token,
        leaseExpiresAt: data.lease_expires_at,
        remainingCredits: data.remaining_credits ?? 0,
        limit: data.limit ?? 10,
        httpStatus: 200,
      };
    }

    // Success: Settled replay (idempotent result cache hit)
    if (data.allowed === true && data.status === "already_settled") {
      return {
        allowed: true,
        status: "already_settled",
        reservationId: data.reservation_id,
        result: data.result,
        remainingCredits: data.remaining_credits ?? 0,
        limit: data.limit ?? 10,
        httpStatus: 200,
      };
    }

    // Handled rejection
    return {
      allowed: false,
      status: data.status,
      error: data.error || "RESERVATION_REJECTED",
      message: data.message,
      retryAfterSeconds: data.retry_after_seconds,
      remainingCredits: data.remaining_credits,
      limit: data.limit,
      httpStatus: data.http_status ?? 400,
    };
  } catch (err) {
    console.error("Unexpected error in reserveAICredit:", err);
    return {
      allowed: false,
      error: "INTERNAL_RESERVATION_ERROR",
      message: err instanceof Error ? err.message : "Unknown error",
      httpStatus: 500,
    };
  }
}

/**
 * Atomically finalizes an active reservation.
 * Validates lease token, verifies conversation ownership, persists messages,
 * commits the audit row, updates study streaks, and marks the reservation 'settled'.
 */
export async function finalizeAIRequest(
  params: FinalizeParams,
): Promise<FinalizeResult> {
  try {
    const { data, error } = await supabaseAdmin.rpc("finalize_ai_request", {
      p_reservation_id: params.reservationId,
      p_lease_token: params.leaseToken,
      p_result: params.result,
      p_chat_assistant_message: params.chatAssistantMessage || null,
      p_chat_user_message: params.chatUserMessage || null,
    });

    if (error) {
      console.error("Database error in finalize_ai_request RPC:", error);
      return {
        success: false,
        error: "DATABASE_RPC_ERROR",
        message: error.message || "Failed to finalize AI request",
        httpStatus: 500,
      };
    }

    if (!data || typeof data !== "object") {
      return {
        success: false,
        error: "INVALID_RPC_RESPONSE",
        httpStatus: 500,
      };
    }

    if (data.success === true) {
      return {
        success: true,
        status: data.status || "settled",
        reservationId: data.reservation_id,
        result: data.result,
        studyStreak: data.study_streak,
        longestStreak: data.longest_streak,
        httpStatus: 200,
      };
    }

    return {
      success: false,
      error: data.error || "FINALIZATION_FAILED",
      message: data.message,
      httpStatus: data.http_status ?? 400,
    };
  } catch (err) {
    console.error("Unexpected error in finalizeAIRequest:", err);
    return {
      success: false,
      error: "INTERNAL_FINALIZATION_ERROR",
      message: err instanceof Error ? err.message : "Unknown error",
      httpStatus: 500,
    };
  }
}

/**
 * Extends an in-flight reservation lease during long-running streaming or model inference.
 */
export async function renewAILease(
  params: RenewLeaseParams,
): Promise<RenewLeaseResult> {
  try {
    const { data, error } = await supabaseAdmin.rpc("renew_ai_lease", {
      p_reservation_id: params.reservationId,
      p_lease_token: params.leaseToken,
      p_extend_seconds: params.extendSeconds ?? 60,
    });

    if (error) {
      console.error("Database error in renew_ai_lease RPC:", error);
      return {
        success: false,
        error: "DATABASE_RPC_ERROR",
        httpStatus: 500,
      };
    }

    if (!data || typeof data !== "object") {
      return {
        success: false,
        error: "INVALID_RPC_RESPONSE",
        httpStatus: 500,
      };
    }

    if (data.success === true) {
      return {
        success: true,
        status: data.status || "renewed",
        leaseExpiresAt: data.lease_expires_at,
        httpStatus: 200,
      };
    }

    return {
      success: false,
      error: data.error || "LEASE_RENEWAL_FAILED",
      httpStatus: data.http_status ?? 400,
    };
  } catch (err) {
    console.error("Unexpected error in renewAILease:", err);
    return {
      success: false,
      error: "INTERNAL_RENEWAL_ERROR",
      httpStatus: 500,
    };
  }
}

/**
 * Releases a reserved credit back to the user upon upstream provider failure or client abort.
 * Rotates the lease token to fence out late upstream responses.
 */
export async function releaseAICredit(
  params: ReleaseCreditParams,
): Promise<ReleaseCreditResult> {
  try {
    const { data, error } = await supabaseAdmin.rpc("release_ai_credit", {
      p_reservation_id: params.reservationId,
      p_lease_token: params.leaseToken,
      p_reason: params.reason || "upstream_failure",
    });

    if (error) {
      console.error("Database error in release_ai_credit RPC:", error);
      return {
        success: false,
        error: "DATABASE_RPC_ERROR",
        httpStatus: 500,
      };
    }

    if (!data || typeof data !== "object") {
      return {
        success: false,
        error: "INVALID_RPC_RESPONSE",
        httpStatus: 500,
      };
    }

    if (data.success === true) {
      return {
        success: true,
        status: data.status || "released",
        refunded: Boolean(data.refunded),
        reason: data.reason,
        httpStatus: 200,
      };
    }

    return {
      success: false,
      error: data.error || "RELEASE_FAILED",
      httpStatus: data.http_status ?? 400,
    };
  } catch (err) {
    console.error("Unexpected error in releaseAICredit:", err);
    return {
      success: false,
      error: "INTERNAL_RELEASE_ERROR",
      httpStatus: 500,
    };
  }
}

// -----------------------------------------------------------------------------
// UTC Day Quota & Read-Only User Plan Utilities
// -----------------------------------------------------------------------------

/**
 * Checks if the user's credits need to be reset based on UTC midnight.
 * Used primarily by telemetry endpoints (/api/usage) before rendering dashboards.
 */
export async function checkAndResetCredits(userId: string): Promise<boolean> {
  const { data: user } = await supabaseAdmin
    .from("users")
    .select("last_credit_reset")
    .eq("id", userId)
    .single();

  if (!user) return false;

  const todayUTC = new Date().toISOString().split("T")[0];
  const lastResetDate = user.last_credit_reset
    ? new Date(user.last_credit_reset).toISOString().split("T")[0]
    : null;

  const isNewDay = !lastResetDate || lastResetDate < todayUTC;

  if (isNewDay) {
    const nowISO = new Date().toISOString();
    await supabaseAdmin
      .from("users")
      .update({
        ai_credits_used_today: 0,
        last_credit_reset: nowISO,
        updated_at: nowISO,
      })
      .eq("id", userId);

    return true;
  }

  return false;
}

/**
 * Read-only quota check utility using UTC day boundaries.
 * Does NOT decrement or mutate credits.
 */
export async function checkRateLimit(
  userId: string,
): Promise<{ allowed: boolean; remaining: number }> {
  await checkAndResetCredits(userId);

  const { data: user, error } = await supabaseAdmin
    .from("users")
    .select("plan_type, ai_credits_used_today")
    .eq("id", userId)
    .single();

  if (error || !user) {
    console.error("Error checking rate limit:", error);
    return { allowed: false, remaining: 0 };
  }

  const limit =
    PLAN_LIMITS[(user.plan_type as keyof typeof PLAN_LIMITS) || "free"];
  const used = user.ai_credits_used_today || 0;
  const remaining = Math.max(0, limit - used);

  return {
    allowed: remaining > 0,
    remaining,
  };
}

/**
 * Retrieves user plan and credit usage details.
 */
export async function getUserPlan(userId: string) {
  const { data, error } = await supabaseAdmin
    .from("users")
    .select("plan_type, ai_credits_used_today, ai_credits_monthly")
    .eq("id", userId)
    .single();

  if (error) {
    console.error("Error getting user plan:", error);
    return {
      plan_type: "free",
      ai_credits_used_today: 0,
      ai_credits_monthly: 5,
    };
  }

  return data;
}

/**
 * Transitional legacy usage recorder.
 * Note: Track 4D migrates /api/ai and /api/chat to use finalizeAIRequest atomically.
 */
export async function recordAIUsage(
  userId: string,
  actionType: AIActionType,
  documentId?: string,
) {
  console.warn(
    "[DEPRECATED] recordAIUsage called directly. In Phase A Track 4D, credit finalization must be performed via finalizeAIRequest.",
  );

  const { data: user } = await supabaseAdmin
    .from("users")
    .select("ai_credits_used_today")
    .eq("id", userId)
    .single();

  const newCount = (user?.ai_credits_used_today || 0) + 1;

  await supabaseAdmin.from("ai_requests").insert({
    user_id: userId,
    document_id: documentId || null,
    action_type: actionType,
  });

  await supabaseAdmin
    .from("users")
    .update({
      ai_credits_used_today: newCount,
    })
    .eq("id", userId);
}
