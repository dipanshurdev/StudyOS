import { createClient } from "@/lib/supabase/server";
import { generateAIResponse } from "@/lib/ai";
import { AILimitError } from "@/lib/ai-errors";
import {
  reserveAICredit,
  finalizeAIRequest,
  renewAILease,
  releaseAICredit,
  AIActionType,
} from "@/lib/api-limits";
import {
  extractIdempotencyKey,
  isValidIdempotencyKey,
  buildCanonicalPayload,
  hashRequestPayload,
} from "@/lib/idempotency";
import { verifyDocumentOwnership, UUID_REGEX } from "@/lib/ownership";
import { type NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = user.id;
    const body = await request.json().catch(() => null);

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        {
          error: "Invalid JSON body",
          message: "Request body must be a valid JSON object",
        },
        { status: 400 },
      );
    }

    const { action, content, documentId } = body;

    if (!action || !content) {
      return NextResponse.json(
        {
          error: "Missing required fields",
          message: "Please provide action and content",
        },
        { status: 400 },
      );
    }

    if (
      !["summarize", "explain", "questions", "flashcards", "mindmap"].includes(
        action,
      )
    ) {
      return NextResponse.json(
        {
          error: "Invalid action",
          message:
            "Action must be summarize, explain, questions, flashcards, or mindmap",
        },
        { status: 400 },
      );
    }

    if (typeof content !== "string" || content.trim().length === 0) {
      return NextResponse.json(
        {
          error: "Invalid content",
          message: "Content must be a non-empty string",
        },
        { status: 400 },
      );
    }

    // Validate documentId format and verify ownership before consuming quota or calling AI
    if (documentId) {
      if (typeof documentId !== "string" || !UUID_REGEX.test(documentId.trim())) {
        return NextResponse.json(
          {
            error: "Invalid document ID format",
            message: "documentId must be a valid UUID",
          },
          { status: 400 },
        );
      }

      const docCheck = await verifyDocumentOwnership(supabase, userId, documentId.trim());
      if (!docCheck.valid) {
        return NextResponse.json(
          {
            error: docCheck.error,
            message: docCheck.error,
          },
          { status: docCheck.status },
        );
      }
    }

    // Extract and validate idempotency key
    const rawIdempotencyKey =
      extractIdempotencyKey(request.headers) ||
      (typeof body.idempotencyKey === "string" ? body.idempotencyKey : null) ||
      (typeof body.idempotency_key === "string" ? body.idempotency_key : null);

    if (!rawIdempotencyKey || !isValidIdempotencyKey(rawIdempotencyKey)) {
      return NextResponse.json(
        {
          error: "Invalid idempotency key",
          message: "A valid Idempotency-Key header is required",
        },
        { status: 400 },
      );
    }

    const idempotencyKey = rawIdempotencyKey.trim();

    // Build canonical payload for deterministic SHA-256 hashing
    const canonicalPayload = buildCanonicalPayload({
      action,
      content: content.trim(),
      documentId: documentId ? documentId.trim() : null,
    });
    const requestHash = hashRequestPayload(canonicalPayload);

    // Atomically reserve AI credit under PostgreSQL row-level locks
    const reservation = await reserveAICredit({
      userId,
      idempotencyKey,
      requestHash,
      actionType: action as AIActionType,
      documentId: documentId ? documentId.trim() : null,
    });

    // 1. Settled Replay: return cached result without re-executing or charging
    if (reservation.allowed && reservation.status === "already_settled") {
      const cached =
        (reservation.result as any)?.result ?? reservation.result;
      return NextResponse.json({
        result: cached,
        remaining: reservation.remainingCredits,
        success: true,
      });
    }

    // 2. Reservation Rejected / In-Flight / Quota Exceeded
    if (!reservation.allowed) {
      if (reservation.status === "quota_exceeded") {
        return NextResponse.json(
          {
            error: "Rate limit reached",
            message:
              "You've used all your AI actions for today. Upgrade to Pro for more.",
          },
          { status: 429 },
        );
      }

      if (reservation.status === "in_flight") {
        return NextResponse.json(
          {
            error: "Concurrent request in progress",
            message:
              "A request with this idempotency key is currently processing. Please retry shortly.",
          },
          {
            status: 409,
            headers: reservation.retryAfterSeconds
              ? { "Retry-After": String(reservation.retryAfterSeconds) }
              : undefined,
          },
        );
      }

      if (reservation.status === "mismatch") {
        return NextResponse.json(
          {
            error: "Idempotency key payload mismatch",
            message:
              "This idempotency key was previously used with a different request payload.",
          },
          { status: 422 },
        );
      }

      if (reservation.status === "lease_expired") {
        return NextResponse.json(
          {
            error: "Reservation lease expired",
            message:
              "Previous reservation lease expired and requires reconciliation.",
          },
          { status: 409 },
        );
      }

      return NextResponse.json(
        {
          error: "Credit reservation failed",
          message: reservation.message || "Failed to reserve credit",
        },
        { status: reservation.httpStatus || 500 },
      );
    }

    // 3. Execution with Active Lease Fencing & Heartbeat
    let renewalTimer: NodeJS.Timeout | null = null;
    if (reservation.leaseToken) {
      renewalTimer = setInterval(async () => {
        try {
          await renewAILease({
            reservationId: reservation.reservationId,
            leaseToken: reservation.leaseToken,
            extendSeconds: 60,
          });
        } catch (e) {
          console.warn("Background lease renewal attempt failed:", e);
        }
      }, 60_000);
      if (renewalTimer.unref) renewalTimer.unref();
    }

    let generatedResult: unknown;
    try {
      console.log(`Processing ${action}, content length: ${content.length}`);
      const conversationHistory = body.conversationHistory || undefined;
      generatedResult = await generateAIResponse(
        action as any,
        content,
        conversationHistory,
      );
    } catch (providerError) {
      console.error("AI generation failed:", providerError);

      // Release credit and rotate lease fencing token upon provider failure
      await releaseAICredit({
        reservationId: reservation.reservationId,
        leaseToken: reservation.leaseToken,
        reason:
          providerError instanceof Error
            ? providerError.message
            : "Provider failure",
      });

      if (providerError instanceof AILimitError) {
        return NextResponse.json(
          {
            error: "Invalid request",
            message: providerError.message,
          },
          { status: providerError.status },
        );
      }

      const errorMessage =
        providerError instanceof Error
          ? providerError.message
          : "An unknown error occurred";

      if (errorMessage.includes("temporarily unavailable")) {
        return NextResponse.json(
          {
            error: "Service unavailable",
            message: errorMessage,
          },
          { status: 503 },
        );
      }

      return NextResponse.json(
        {
          error: "Processing failed",
          message:
            errorMessage || "Unable to process your request. Please try again.",
        },
        { status: 500 },
      );
    } finally {
      if (renewalTimer) clearInterval(renewalTimer);
    }

    // 4. Finalize Reservation Atomically
    const finalizeRes = await finalizeAIRequest({
      reservationId: reservation.reservationId,
      leaseToken: reservation.leaseToken,
      result: { result: generatedResult },
    });

    if (!finalizeRes.success) {
      console.error(
        "Finalization failed for reservation:",
        reservation.reservationId,
        finalizeRes,
      );
      // Provider succeeded: preserve reservation row for reconciliation; DO NOT refund credit
      return NextResponse.json(
        {
          error: "Finalization failed",
          message:
            "AI generation succeeded but failed to settle credit reservation.",
        },
        { status: finalizeRes.httpStatus || 500 },
      );
    }

    return NextResponse.json({
      result: generatedResult,
      remaining: reservation.remainingCredits,
      success: true,
    });
  } catch (error) {
    console.error("AI API unexpected error:", error);

    const errorMessage =
      error instanceof Error ? error.message : "An unknown error occurred";

    return NextResponse.json(
      {
        error: "Processing failed",
        message:
          errorMessage || "Unable to process your request. Please try again.",
      },
      { status: 500 },
    );
  }
}
