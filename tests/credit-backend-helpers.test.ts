import { test, describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { supabaseAdmin } from "../lib/supabase";
import {
  PLAN_LIMITS,
  reserveAICredit,
  finalizeAIRequest,
  renewAILease,
  releaseAICredit,
  sanitizeReservationForClient,
  checkAndResetCredits,
  checkRateLimit,
  ReservationResult,
} from "../lib/api-limits";

describe("Track 4C: Credit Backend Helpers (lib/api-limits.ts)", () => {
  const userId = "11111111-1111-4111-8111-111111111111";
  const idempotencyKey = "test-key-abc-123";
  const requestHash = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
  const reservationId = "22222222-2222-4222-8222-222222222222";
  const leaseToken = "33333333-3333-4333-8333-333333333333";

  let originalAdminRpc: any;
  let originalAdminFrom: any;

  beforeEach(() => {
    originalAdminRpc = supabaseAdmin.rpc;
    originalAdminFrom = supabaseAdmin.from;
  });

  afterEach(() => {
    supabaseAdmin.rpc = originalAdminRpc;
    supabaseAdmin.from = originalAdminFrom;
  });

  describe("PLAN_LIMITS", () => {
    test("preserves required quotas: free 10, pro 100, enterprise 999", () => {
      assert.equal(PLAN_LIMITS.free, 10);
      assert.equal(PLAN_LIMITS.pro, 100);
      assert.equal(PLAN_LIMITS.enterprise, 999);
    });
  });

  describe("reserveAICredit (try_consume_ai_credit RPC wrapper)", () => {
    test("handles successful reservation (status: reserved)", async () => {
      let rpcName = "";
      let rpcParams: any = null;

      supabaseAdmin.rpc = async (fn: string, params: any) => {
        rpcName = fn;
        rpcParams = params;
        return {
          data: {
            allowed: true,
            status: "reserved",
            reservation_id: reservationId,
            lease_token: leaseToken,
            lease_expires_at: "2026-11-28T10:00:00Z",
            remaining_credits: 9,
            limit: 10,
            http_status: 200,
          },
          error: null,
        };
      };

      const result = await reserveAICredit({
        userId,
        idempotencyKey,
        requestHash,
        actionType: "summarize",
        documentId: "doc-123",
        leaseDurationSeconds: 180,
      });

      assert.equal(rpcName, "try_consume_ai_credit");
      assert.deepEqual(rpcParams, {
        p_user_id: userId,
        p_idempotency_key: idempotencyKey,
        p_request_hash: requestHash,
        p_action_type: "summarize",
        p_document_id: "doc-123",
        p_conversation_id: null,
        p_client_message_id: null,
        p_lease_duration_seconds: 180,
      });

      assert.equal(result.allowed, true);
      assert.equal(result.status, "reserved");
      if (result.allowed && result.status === "reserved") {
        assert.equal(result.reservationId, reservationId);
        assert.equal(result.leaseToken, leaseToken);
        assert.equal(result.remainingCredits, 9);
        assert.equal(result.limit, 10);
      }
    });

    test("handles settled replay (status: already_settled)", async () => {
      const cachedResult = { summary: "Cached summary text" };

      supabaseAdmin.rpc = async () => ({
        data: {
          allowed: true,
          status: "already_settled",
          reservation_id: reservationId,
          result: cachedResult,
          remaining_credits: 8,
          limit: 10,
          http_status: 200,
        },
        error: null,
      });

      const result = await reserveAICredit({
        userId,
        idempotencyKey,
        requestHash,
        actionType: "summarize",
      });

      assert.equal(result.allowed, true);
      assert.equal(result.status, "already_settled");
      if (result.allowed && result.status === "already_settled") {
        assert.deepEqual(result.result, cachedResult);
        assert.equal(result.remainingCredits, 8);
      }
    });

    test("handles payload mismatch (422)", async () => {
      supabaseAdmin.rpc = async () => ({
        data: {
          allowed: false,
          status: "mismatch",
          error: "IDEMPOTENCY_KEY_PAYLOAD_MISMATCH",
          http_status: 422,
        },
        error: null,
      });

      const result = await reserveAICredit({
        userId,
        idempotencyKey,
        requestHash,
        actionType: "summarize",
      });

      assert.equal(result.allowed, false);
      assert.equal(result.status, "mismatch");
      assert.equal(result.error, "IDEMPOTENCY_KEY_PAYLOAD_MISMATCH");
      assert.equal(result.httpStatus, 422);
    });

    test("handles in-flight concurrent request (409)", async () => {
      supabaseAdmin.rpc = async () => ({
        data: {
          allowed: false,
          status: "in_flight",
          error: "CONCURRENT_REQUEST",
          retry_after_seconds: 5,
          http_status: 409,
        },
        error: null,
      });

      const result = await reserveAICredit({
        userId,
        idempotencyKey,
        requestHash,
        actionType: "chat",
      });

      assert.equal(result.allowed, false);
      assert.equal(result.status, "in_flight");
      assert.equal(result.error, "CONCURRENT_REQUEST");
      assert.equal(result.retryAfterSeconds, 5);
      assert.equal(result.httpStatus, 409);
    });

    test("handles daily quota exceeded (429)", async () => {
      supabaseAdmin.rpc = async () => ({
        data: {
          allowed: false,
          status: "quota_exceeded",
          error: "DAILY_QUOTA_EXCEEDED",
          limit: 10,
          remaining_credits: 0,
          http_status: 429,
        },
        error: null,
      });

      const result = await reserveAICredit({
        userId,
        idempotencyKey,
        requestHash,
        actionType: "explain",
      });

      assert.equal(result.allowed, false);
      assert.equal(result.status, "quota_exceeded");
      assert.equal(result.error, "DAILY_QUOTA_EXCEEDED");
      assert.equal(result.remainingCredits, 0);
      assert.equal(result.httpStatus, 429);
    });

    test("handles database RPC transport error (500)", async () => {
      supabaseAdmin.rpc = async () => ({
        data: null,
        error: { message: "connection timeout", code: "PGRST000" },
      });

      const result = await reserveAICredit({
        userId,
        idempotencyKey,
        requestHash,
        actionType: "summarize",
      });

      assert.equal(result.allowed, false);
      assert.equal(result.error, "DATABASE_RPC_ERROR");
      assert.equal(result.httpStatus, 500);
    });
  });

  describe("finalizeAIRequest (finalize_ai_request RPC wrapper)", () => {
    test("successfully settles reservation with streak update", async () => {
      let rpcParams: any = null;

      supabaseAdmin.rpc = async (fn: string, params: any) => {
        assert.equal(fn, "finalize_ai_request");
        rpcParams = params;
        return {
          data: {
            success: true,
            status: "settled",
            reservation_id: reservationId,
            study_streak: 4,
            longest_streak: 7,
            http_status: 200,
          },
          error: null,
        };
      };

      const result = await finalizeAIRequest({
        reservationId,
        leaseToken,
        result: { answer: "SM-2 calculation" },
        chatAssistantMessage: "Assistant response",
        chatUserMessage: "User prompt",
      });

      assert.deepEqual(rpcParams, {
        p_reservation_id: reservationId,
        p_lease_token: leaseToken,
        p_result: { answer: "SM-2 calculation" },
        p_chat_assistant_message: "Assistant response",
        p_chat_user_message: "User prompt",
      });

      assert.equal(result.success, true);
      assert.equal(result.status, "settled");
      if (result.success) {
        assert.equal(result.studyStreak, 4);
        assert.equal(result.longestStreak, 7);
      }
    });

    test("handles stale/invalid lease token (409)", async () => {
      supabaseAdmin.rpc = async () => ({
        data: {
          success: false,
          error: "INVALID_OR_STALE_LEASE_TOKEN",
          http_status: 409,
        },
        error: null,
      });

      const result = await finalizeAIRequest({
        reservationId,
        leaseToken,
        result: { ok: true },
      });

      assert.equal(result.success, false);
      assert.equal(result.error, "INVALID_OR_STALE_LEASE_TOKEN");
      assert.equal(result.httpStatus, 409);
    });
  });

  describe("renewAILease (renew_ai_lease RPC wrapper)", () => {
    test("successfully extends lease", async () => {
      supabaseAdmin.rpc = async (fn: string, params: any) => {
        assert.equal(fn, "renew_ai_lease");
        assert.equal(params.p_extend_seconds, 60);
        return {
          data: {
            success: true,
            status: "renewed",
            lease_expires_at: "2026-11-28T10:05:00Z",
            http_status: 200,
          },
          error: null,
        };
      };

      const result = await renewAILease({
        reservationId,
        leaseToken,
        extendSeconds: 60,
      });

      assert.equal(result.success, true);
      assert.equal(result.status, "renewed");
      assert.equal(result.leaseExpiresAt, "2026-11-28T10:05:00Z");
    });
  });

  describe("releaseAICredit (release_ai_credit RPC wrapper)", () => {
    test("successfully releases credit with refund confirmation", async () => {
      supabaseAdmin.rpc = async (fn: string, params: any) => {
        assert.equal(fn, "release_ai_credit");
        assert.equal(params.p_reason, "groq_rate_limit");
        return {
          data: {
            success: true,
            status: "released",
            refunded: true,
            reason: "groq_rate_limit",
            http_status: 200,
          },
          error: null,
        };
      };

      const result = await releaseAICredit({
        reservationId,
        leaseToken,
        reason: "groq_rate_limit",
      });

      assert.equal(result.success, true);
      assert.equal(result.status, "released");
      assert.equal(result.refunded, true);
    });
  });

  describe("sanitizeReservationForClient", () => {
    test("strips leaseToken and reservationId from successful reservation", () => {
      const serverRes: ReservationResult = {
        allowed: true,
        status: "reserved",
        reservationId: "secret-res-id",
        leaseToken: "secret-lease-token",
        leaseExpiresAt: "2026-11-28T10:00:00Z",
        remainingCredits: 9,
        limit: 10,
        httpStatus: 200,
      };

      const clientDto = sanitizeReservationForClient(serverRes);

      assert.equal(clientDto.allowed, true);
      assert.equal(clientDto.status, "reserved");
      assert.equal(clientDto.remainingCredits, 9);
      assert.equal(clientDto.limit, 10);
      assert.equal("leaseToken" in clientDto, false);
      assert.equal("reservationId" in clientDto, false);
    });

    test("strips leaseToken and reservationId from settled replay", () => {
      const serverRes: ReservationResult = {
        allowed: true,
        status: "already_settled",
        reservationId: "secret-res-id",
        result: { data: "cached" },
        remainingCredits: 9,
        limit: 10,
        httpStatus: 200,
      };

      const clientDto = sanitizeReservationForClient(serverRes);

      assert.equal(clientDto.allowed, true);
      assert.equal(clientDto.status, "already_settled");
      assert.deepEqual(clientDto.cachedResult, { data: "cached" });
      assert.equal("leaseToken" in clientDto, false);
      assert.equal("reservationId" in clientDto, false);
    });
  });

  describe("checkAndResetCredits (UTC Daily Boundary)", () => {
    test("resets credits when last reset was previous UTC day", async () => {
      let updatedPayload: any = null;

      // Mock user whose last reset was yesterday
      supabaseAdmin.from = (table: string) => {
        assert.equal(table, "users");
        return {
          select() {
            return {
              eq() {
                return {
                  async single() {
                    return {
                      data: {
                        last_credit_reset: "2020-01-01T00:00:00.000Z",
                      },
                      error: null,
                    };
                  },
                };
              },
            };
          },
          update(payload: any) {
            updatedPayload = payload;
            return {
              eq() {
                return { error: null };
              },
            };
          },
        } as any;
      };

      const didReset = await checkAndResetCredits(userId);
      assert.equal(didReset, true);
      assert.ok(updatedPayload);
      assert.equal(updatedPayload.ai_credits_used_today, 0);
    });

    test("does not reset credits when last reset was today in UTC", async () => {
      let updateCalled = false;

      supabaseAdmin.from = (table: string) => {
        return {
          select() {
            return {
              eq() {
                return {
                  async single() {
                    return {
                      data: {
                        last_credit_reset: new Date().toISOString(),
                      },
                      error: null,
                    };
                  },
                };
              },
            };
          },
          update() {
            updateCalled = true;
            return { eq: () => ({ error: null }) };
          },
        } as any;
      };

      const didReset = await checkAndResetCredits(userId);
      assert.equal(didReset, false);
      assert.equal(updateCalled, false);
    });
  });

  describe("checkRateLimit (read-only quota check)", () => {
    test("calculates remaining credits accurately without mutating user", async () => {
      supabaseAdmin.from = (table: string) => {
        return {
          select() {
            return {
              eq() {
                return {
                  async single() {
                    return {
                      data: {
                        plan_type: "pro",
                        ai_credits_used_today: 45,
                        last_credit_reset: new Date().toISOString(),
                      },
                      error: null,
                    };
                  },
                };
              },
            };
          },
          update() {
            throw new Error("checkRateLimit should never mutate user credits directly");
          },
        } as any;
      };

      const res = await checkRateLimit(userId);
      assert.equal(res.allowed, true);
      assert.equal(res.remaining, 55); // 100 - 45
    });
  });
});
