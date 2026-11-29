import { createClient } from "@/lib/supabase/server";
import { generateAIResponse } from "@/lib/ai";
import { AILimitError } from "@/lib/ai-errors";
import {
  reserveAICredit,
  finalizeAIRequest,
  renewAILease,
  releaseAICredit,
} from "@/lib/api-limits";
import {
  extractIdempotencyKey,
  isValidIdempotencyKey,
  buildCanonicalPayload,
  hashRequestPayload,
} from "@/lib/idempotency";
import { supabaseAdmin } from "@/lib/supabase";
import {
  verifyDocumentOwnership,
  verifyConversationOwnership,
  loadConversationHistory,
  UUID_REGEX,
} from "@/lib/ownership";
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

    const { message, conversationId, documentId } = body;

    if (!message || typeof message !== "string" || message.trim().length === 0) {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 },
      );
    }

    // 1. Verify document ownership if documentId is supplied
    let docContextText = "";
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

      const docCheck = await verifyDocumentOwnership(supabase, user.id, documentId.trim());
      if (!docCheck.valid) {
        return NextResponse.json(
          { error: docCheck.error },
          { status: docCheck.status },
        );
      }

      const { data: docRecord }: any = await supabaseAdmin
        .from("documents")
        .select("title, content")
        .eq("id", documentId.trim())
        .maybeSingle();

      if (docRecord?.content) {
        docContextText = `Study Material [${docRecord.title || "Document"}]:\n${docRecord.content.slice(0, 15000)}\n\n`;
      }
    }

    // 2. Verify conversation ownership if conversationId is supplied
    let convId =
      conversationId && typeof conversationId === "string"
        ? conversationId.trim()
        : null;

    if (convId) {
      if (!UUID_REGEX.test(convId)) {
        return NextResponse.json(
          {
            error: "Invalid conversation ID format",
            message: "conversationId must be a valid UUID",
          },
          { status: 400 },
        );
      }

      const convCheck = await verifyConversationOwnership(supabase, user.id, convId);
      if (!convCheck.valid) {
        return NextResponse.json(
          { error: convCheck.error },
          { status: convCheck.status },
        );
      }
    }

    // 3. Extract and validate idempotency key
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

    // 4. Extract and validate client_message_id (stable message deduplication identifier)
    const rawClientMsgId =
      body.clientMessageId ||
      body.client_message_id ||
      request.headers.get("x-client-message-id");

    if (
      !rawClientMsgId ||
      typeof rawClientMsgId !== "string" ||
      !UUID_REGEX.test(rawClientMsgId.trim())
    ) {
      return NextResponse.json(
        {
          error: "Invalid client_message_id",
          message: "A valid UUID client_message_id is required",
        },
        { status: 400 },
      );
    }

    const clientMessageId = rawClientMsgId.trim();

    // 5. Conversation Resolution & Creation
    let isNewConv = false;
    if (!convId) {
      // Check if this client_message_id was already persisted in a previous settled attempt for THIS user
      const { data: existingMsg, error: msgLookupError }: any = await supabaseAdmin
        .from("ai_messages")
        .select("conversation_id, ai_conversations!inner(user_id)")
        .eq("client_message_id", clientMessageId)
        .eq("ai_conversations.user_id", user.id)
        .maybeSingle();

      if (msgLookupError) {
        // If multiple matching records exist across different conversations for this user,
        // PostgREST returns code PGRST116 (JSON object requested, multiple rows returned)
        const isMultipleRows =
          msgLookupError.code === "PGRST116" ||
          msgLookupError.message?.toLowerCase().includes("multiple") ||
          (msgLookupError as any).details?.toLowerCase().includes("multiple") ||
          (msgLookupError as any).details?.toLowerCase().includes("results contain");

        if (isMultipleRows) {
          return NextResponse.json(
            {
              error:
                "Ambiguous client_message_id found across multiple conversations. Specify conversationId explicitly.",
            },
            { status: 409 },
          );
        }

        console.error("Error looking up existing client_message_id:", msgLookupError);
        return NextResponse.json(
          { error: "Failed to verify message idempotency" },
          { status: 500 },
        );
      }

      if (existingMsg?.conversation_id) {
        // Verify conversation ownership with the authenticated user-scoped client
        const convCheck = await verifyConversationOwnership(
          supabase,
          user.id,
          existingMsg.conversation_id,
        );
        if (convCheck.valid) {
          convId = existingMsg.conversation_id;
        }
      }

      if (!convId) {
        isNewConv = true;
        const { data: newConv, error: convCreateError }: any = await supabaseAdmin
          .from("ai_conversations")
          .insert({
            user_id: user.id,
            document_id: documentId ? documentId.trim() : null,
            title: message.trim().substring(0, 50),
          } as any)
          .select()
          .single();

        if (convCreateError || !newConv) {
          console.error("Error creating conversation:", convCreateError);
          return NextResponse.json(
            { error: "Failed to create conversation" },
            { status: 500 },
          );
        }
        convId = newConv.id;
      }
    }

    // 6. Build canonical payload and hash
    // Note: Use caller-provided conversationId so initial attempts and lost-response retries
    // produce identical canonical hashes for new chats.
    const canonicalPayload = buildCanonicalPayload({
      action: "chat",
      message: message.trim(),
      documentId: documentId ? documentId.trim() : null,
      conversationId:
        conversationId && typeof conversationId === "string"
          ? conversationId.trim()
          : null,
      clientMessageId,
    });
    const requestHash = hashRequestPayload(canonicalPayload);

    // 7. Atomically reserve AI credit under PostgreSQL row-level locks
    const reservation = await reserveAICredit({
      userId: user.id,
      idempotencyKey,
      requestHash,
      actionType: "chat",
      documentId: documentId ? documentId.trim() : null,
      conversationId: convId,
      clientMessageId,
    });

    // Settled Replay: return cached assistant response without generating again or charging
    if (reservation.allowed && reservation.status === "already_settled") {
      const cachedResult = reservation.result as any;
      const cachedMessage = cachedResult?.message ?? cachedResult;
      const originalConvId = cachedResult?.conversationId ?? convId;

      // Defense-in-depth: clean up newly created empty conversation if replaying a previously settled chat
      if (isNewConv && convId && originalConvId && convId !== originalConvId) {
        try {
          await supabaseAdmin.from("ai_conversations").delete().eq("id", convId);
        } catch {}
        convId = originalConvId;
      }

      return NextResponse.json({
        message: cachedMessage,
        conversationId: originalConvId,
        success: true,
        remaining: reservation.remainingCredits,
      });
    }

    // Reservation Rejected / In-Flight / Quota Exceeded
    if (!reservation.allowed) {
      // Clean up empty newly-created conversation on rejected reservation
      if (isNewConv && convId) {
        try {
          await supabaseAdmin.from("ai_conversations").delete().eq("id", convId);
        } catch {}
      }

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

    // 8. Load conversation history from DB - never trust client-supplied history
    const history = await loadConversationHistory(supabaseAdmin, convId || "", 20);

    // 9. Execution with Active Lease Fencing & Heartbeat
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

    let assistantResult: string;
    try {
      // Generate AI response without inserting orphan user messages prior to upstream completion
      const chatInputContent = docContextText
        ? `${docContextText}Student Question:\n${message.trim()}`
        : message.trim();

      assistantResult = await generateAIResponse(
        "chat",
        chatInputContent,
        history,
      );
    } catch (providerError) {
      console.error("Chat AI generation failed:", providerError);

      // Clean up empty newly-created conversation on provider failure
      if (isNewConv && convId) {
        try {
          await supabaseAdmin.from("ai_conversations").delete().eq("id", convId);
        } catch {}
      }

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
          { error: "Invalid request", message: providerError.message },
          { status: providerError.status },
        );
      }

      const errorMessage =
        providerError instanceof Error
          ? providerError.message
          : "An unknown error occurred";

      if (errorMessage.includes("temporarily unavailable")) {
        return NextResponse.json(
          { error: "Service unavailable", message: errorMessage },
          { status: 503 },
        );
      }

      return NextResponse.json(
        {
          error: "Failed to process chat message",
          message:
            errorMessage || "Unable to process your message. Please try again.",
        },
        { status: 500 },
      );
    } finally {
      if (renewalTimer) clearInterval(renewalTimer);
    }

    // 10. Atomic Double-Message Persistence & Finalization via SECURITY DEFINER RPC
    const finalizeRes = await finalizeAIRequest({
      reservationId: reservation.reservationId,
      leaseToken: reservation.leaseToken,
      result: { message: assistantResult, conversationId: convId },
      chatAssistantMessage: assistantResult,
      chatUserMessage: message.trim(),
    });

    if (!finalizeRes.success) {
      console.error(
        "Finalization failed for chat reservation:",
        reservation.reservationId,
        finalizeRes,
      );
      // Provider succeeded: preserve reservation row for reconciliation; DO NOT refund credit
      if (finalizeRes.httpStatus === 409) {
        return NextResponse.json(
          {
            error: finalizeRes.error,
            message:
              finalizeRes.message || "Conflict finalizing chat message",
          },
          { status: 409 },
        );
      }

      return NextResponse.json(
        {
          error: "Finalization failed",
          message:
            "AI message generated but failed to persist and finalize.",
        },
        { status: finalizeRes.httpStatus || 500 },
      );
    }

    return NextResponse.json({
      message: assistantResult,
      conversationId: convId,
      success: true,
      remaining: reservation.remainingCredits,
    });
  } catch (error) {
    console.error("Chat API unexpected error:", error);

    const errorMessage =
      error instanceof Error ? error.message : "An unknown error occurred";

    return NextResponse.json(
      {
        error: "Failed to process chat message",
        message:
          errorMessage || "Unable to process your message. Please try again.",
      },
      { status: 500 },
    );
  }
}
