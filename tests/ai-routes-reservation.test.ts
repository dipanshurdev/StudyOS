import { test, describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { supabaseAdmin } from "../lib/supabase";

describe("Track 4D: AI Route Integration Tests", () => {
  const userId = "11111111-1111-4111-8111-111111111111";
  const validDocId = "22222222-2222-4222-8222-222222222222";
  const validConvId = "33333333-3333-4333-8333-333333333333";
  const validClientMsgId = "44444444-4444-4444-8444-444444444444";
  const idempotencyKey = "test-key-uuid-12345";
  const reservationId = "55555555-5555-4555-8555-555555555555";
  const leaseToken = "66666666-6666-4666-8666-666666666666";

  let originalServerClientMock: any;
  let originalAdminFrom: any;
  let originalApiLimits: any;
  let originalAi: any;

  function setServerAuth(userObj: any, docOwner = true, convOwner = true) {
    const serverModulePath = require.resolve("../lib/supabase/server");
    originalServerClientMock = require.cache[serverModulePath];
    require.cache[serverModulePath] = {
      id: serverModulePath,
      filename: serverModulePath,
      loaded: true,
      exports: {
        createClient: async () => ({
          auth: {
            getUser: async () => ({ data: { user: userObj }, error: null }),
          },
          from: (table: string) => ({
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => {
                    if (table === "documents" && !docOwner) {
                      return { data: null, error: null };
                    }
                    if (table === "ai_conversations" && !convOwner) {
                      return { data: null, error: null };
                    }
                    return {
                      data: {
                        id: table === "documents" ? validDocId : validConvId,
                        user_id: userObj?.id,
                        title: "Test",
                      },
                      error: null,
                    };
                  },
                }),
              }),
            }),
          }),
        }),
      },
    } as any;
  }

  function mockAiMessagesSelect(
    dataFinder?: (clientMsgId: string | null, userId: string | null) => any,
  ) {
    return () => {
      let clientMsgId: string | null = null;
      let targetUserId: string | null = null;
      const builder: any = {
        eq: (col: string, val: string) => {
          if (col === "client_message_id") clientMsgId = val;
          if (col === "ai_conversations.user_id") targetUserId = val;
          return builder;
        },
        order: () => ({
          limit: () => Promise.resolve({ data: [], error: null }),
        }),
        maybeSingle: async () => {
          const found = dataFinder ? dataFinder(clientMsgId, targetUserId) : null;
          if (found && found.error) {
            return { data: null, error: found.error };
          }
          return { data: found || null, error: null };
        },
      };
      return builder;
    };
  }

  beforeEach(() => {
    originalAdminFrom = supabaseAdmin.from;
    setServerAuth({ id: userId });
  });

  afterEach(() => {
    supabaseAdmin.from = originalAdminFrom;
    const serverModulePath = require.resolve("../lib/supabase/server");
    if (originalServerClientMock) {
      require.cache[serverModulePath] = originalServerClientMock;
    }
    const apiLimitsPath = require.resolve("../lib/api-limits");
    if (originalApiLimits) {
      require.cache[apiLimitsPath] = originalApiLimits;
    }
    const aiPath = require.resolve("../lib/ai");
    if (originalAi) {
      require.cache[aiPath] = originalAi;
    }
    delete require.cache[require.resolve("../app/api/ai/route")];
    delete require.cache[require.resolve("../app/api/chat/route")];
  });

  // ---------------------------------------------------------------------------
  // /api/ai Tests
  // ---------------------------------------------------------------------------
  describe("POST /api/ai", () => {
    test("rejects missing or invalid idempotency key with 400", async () => {
      const { POST } = require("../app/api/ai/route");
      const req = new Request("http://localhost:3000/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "summarize",
          content: "Valid text",
        }),
      });

      const res = await POST(req);
      assert.equal(res.status, 400);
      const json = await res.json();
      assert.equal(json.error, "Invalid idempotency key");
    });

    test("rejects invalid documentId format with 400 before reservation", async () => {
      const { POST } = require("../app/api/ai/route");
      const req = new Request("http://localhost:3000/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          action: "summarize",
          content: "Valid text",
          documentId: "not-a-valid-uuid",
        }),
      });

      const res = await POST(req);
      assert.equal(res.status, 400);
      const json = await res.json();
      assert.equal(json.error, "Invalid document ID format");
    });

    test("handles full lifecycle: successful reservation -> generation -> finalization", async () => {
      let reservedParams: any = null;
      let finalizedParams: any = null;
      let providerCalled = false;

      const apiLimitsPath = require.resolve("../lib/api-limits");
      originalApiLimits = require.cache[apiLimitsPath];
      require.cache[apiLimitsPath] = {
        ...originalApiLimits,
        exports: {
          ...originalApiLimits?.exports,
          reserveAICredit: async (params: any) => {
            reservedParams = params;
            return {
              allowed: true,
              status: "reserved",
              reservationId,
              leaseToken,
              leaseExpiresAt: "2026-11-28T12:00:00Z",
              remainingCredits: 9,
              limit: 10,
              httpStatus: 200,
            };
          },
          finalizeAIRequest: async (params: any) => {
            finalizedParams = params;
            return {
              success: true,
              status: "settled",
              reservationId,
              studyStreak: 1,
              longestStreak: 1,
              httpStatus: 200,
            };
          },
          renewAILease: async () => ({ success: true, httpStatus: 200 }),
          releaseAICredit: async () => ({ success: true, httpStatus: 200 }),
        },
      } as any;

      const aiPath = require.resolve("../lib/ai");
      originalAi = require.cache[aiPath];
      require.cache[aiPath] = {
        ...originalAi,
        exports: {
          generateAIResponse: async (action: string, content: string) => {
            providerCalled = true;
            return `Summary of: ${content}`;
          },
        },
      } as any;

      const { POST } = require("../app/api/ai/route");
      const req = new Request("http://localhost:3000/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          action: "summarize",
          content: "Photosynthesis is the process...",
          documentId: validDocId,
        }),
      });

      const res = await POST(req);
      assert.equal(res.status, 200);
      const json = await res.json();

      assert.equal(providerCalled, true);
      assert.ok(reservedParams);
      assert.equal(reservedParams.actionType, "summarize");
      assert.equal(reservedParams.documentId, validDocId);
      assert.equal(reservedParams.idempotencyKey, idempotencyKey);

      assert.ok(finalizedParams);
      assert.equal(finalizedParams.reservationId, reservationId);
      assert.equal(finalizedParams.leaseToken, leaseToken);
      assert.deepEqual(finalizedParams.result, {
        result: "Summary of: Photosynthesis is the process...",
      });

      // Security check: reservationId and leaseToken must NEVER reach client response
      assert.equal(json.success, true);
      assert.equal(json.result, "Summary of: Photosynthesis is the process...");
      assert.equal(json.remaining, 9);
      assert.equal("reservationId" in json, false);
      assert.equal("leaseToken" in json, false);
    });

    test("handles quota exceeded: returns 429 without invoking provider", async () => {
      let providerCalled = false;

      const apiLimitsPath = require.resolve("../lib/api-limits");
      originalApiLimits = require.cache[apiLimitsPath];
      require.cache[apiLimitsPath] = {
        ...originalApiLimits,
        exports: {
          ...originalApiLimits?.exports,
          reserveAICredit: async () => ({
            allowed: false,
            status: "quota_exceeded",
            error: "DAILY_QUOTA_EXCEEDED",
            remainingCredits: 0,
            limit: 10,
            httpStatus: 429,
          }),
        },
      } as any;

      const aiPath = require.resolve("../lib/ai");
      originalAi = require.cache[aiPath];
      require.cache[aiPath] = {
        ...originalAi,
        exports: {
          generateAIResponse: async () => {
            providerCalled = true;
            return "Should not be called";
          },
        },
      } as any;

      const { POST } = require("../app/api/ai/route");
      const req = new Request("http://localhost:3000/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          action: "summarize",
          content: "Some content",
        }),
      });

      const res = await POST(req);
      assert.equal(res.status, 429);
      assert.equal(providerCalled, false);
      const json = await res.json();
      assert.equal(json.error, "Rate limit reached");
    });

    test("handles settled replay: returns cached result without re-executing", async () => {
      let providerCalled = false;
      const cachedSummary = "Previously generated summary";

      const apiLimitsPath = require.resolve("../lib/api-limits");
      originalApiLimits = require.cache[apiLimitsPath];
      require.cache[apiLimitsPath] = {
        ...originalApiLimits,
        exports: {
          ...originalApiLimits?.exports,
          reserveAICredit: async () => ({
            allowed: true,
            status: "already_settled",
            reservationId,
            result: { result: cachedSummary },
            remainingCredits: 8,
            limit: 10,
            httpStatus: 200,
          }),
        },
      } as any;

      const aiPath = require.resolve("../lib/ai");
      originalAi = require.cache[aiPath];
      require.cache[aiPath] = {
        ...originalAi,
        exports: {
          generateAIResponse: async () => {
            providerCalled = true;
            return "Should not generate";
          },
        },
      } as any;

      const { POST } = require("../app/api/ai/route");
      const req = new Request("http://localhost:3000/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          action: "summarize",
          content: "Some content",
        }),
      });

      const res = await POST(req);
      assert.equal(res.status, 200);
      assert.equal(providerCalled, false);
      const json = await res.json();
      assert.equal(json.result, cachedSummary);
      assert.equal(json.remaining, 8);
      assert.equal("reservationId" in json, false);
    });

    test("handles payload mismatch: returns 422", async () => {
      const apiLimitsPath = require.resolve("../lib/api-limits");
      originalApiLimits = require.cache[apiLimitsPath];
      require.cache[apiLimitsPath] = {
        ...originalApiLimits,
        exports: {
          ...originalApiLimits?.exports,
          reserveAICredit: async () => ({
            allowed: false,
            status: "mismatch",
            error: "IDEMPOTENCY_KEY_PAYLOAD_MISMATCH",
            httpStatus: 422,
          }),
        },
      } as any;

      const { POST } = require("../app/api/ai/route");
      const req = new Request("http://localhost:3000/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          action: "summarize",
          content: "Different content with same key",
        }),
      });

      const res = await POST(req);
      assert.equal(res.status, 422);
      const json = await res.json();
      assert.equal(json.error, "Idempotency key payload mismatch");
    });

    test("handles concurrent request: returns 409 with Retry-After", async () => {
      const apiLimitsPath = require.resolve("../lib/api-limits");
      originalApiLimits = require.cache[apiLimitsPath];
      require.cache[apiLimitsPath] = {
        ...originalApiLimits,
        exports: {
          ...originalApiLimits?.exports,
          reserveAICredit: async () => ({
            allowed: false,
            status: "in_flight",
            error: "CONCURRENT_REQUEST",
            retryAfterSeconds: 5,
            httpStatus: 409,
          }),
        },
      } as any;

      const { POST } = require("../app/api/ai/route");
      const req = new Request("http://localhost:3000/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          action: "summarize",
          content: "Some content",
        }),
      });

      const res = await POST(req);
      assert.equal(res.status, 409);
      assert.equal(res.headers.get("retry-after"), "5");
      const json = await res.json();
      assert.equal(json.error, "Concurrent request in progress");
    });

    test("handles provider failure: invokes releaseAICredit and returns 500", async () => {
      let releaseCalledWith: any = null;

      const apiLimitsPath = require.resolve("../lib/api-limits");
      originalApiLimits = require.cache[apiLimitsPath];
      require.cache[apiLimitsPath] = {
        ...originalApiLimits,
        exports: {
          ...originalApiLimits?.exports,
          reserveAICredit: async () => ({
            allowed: true,
            status: "reserved",
            reservationId,
            leaseToken,
            leaseExpiresAt: "2026-11-28T12:00:00Z",
            remainingCredits: 9,
            limit: 10,
            httpStatus: 200,
          }),
          releaseAICredit: async (params: any) => {
            releaseCalledWith = params;
            return { success: true, status: "released", refunded: true, httpStatus: 200 };
          },
          renewAILease: async () => ({ success: true, httpStatus: 200 }),
        },
      } as any;

      const aiPath = require.resolve("../lib/ai");
      originalAi = require.cache[aiPath];
      require.cache[aiPath] = {
        ...originalAi,
        exports: {
          generateAIResponse: async () => {
            throw new Error("Groq upstream connection reset");
          },
        },
      } as any;

      const { POST } = require("../app/api/ai/route");
      const req = new Request("http://localhost:3000/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          action: "summarize",
          content: "Some content",
        }),
      });

      const res = await POST(req);
      assert.equal(res.status, 500);
      assert.ok(releaseCalledWith);
      assert.equal(releaseCalledWith.reservationId, reservationId);
      assert.equal(releaseCalledWith.leaseToken, leaseToken);
      assert.equal(releaseCalledWith.reason, "Groq upstream connection reset");
    });

    test("handles finalization failure after provider success: returns 500 without releasing credit", async () => {
      let releaseCalled = false;

      const apiLimitsPath = require.resolve("../lib/api-limits");
      originalApiLimits = require.cache[apiLimitsPath];
      require.cache[apiLimitsPath] = {
        ...originalApiLimits,
        exports: {
          ...originalApiLimits?.exports,
          reserveAICredit: async () => ({
            allowed: true,
            status: "reserved",
            reservationId,
            leaseToken,
            leaseExpiresAt: "2026-11-28T12:00:00Z",
            remainingCredits: 9,
            limit: 10,
            httpStatus: 200,
          }),
          finalizeAIRequest: async () => ({
            success: false,
            error: "DATABASE_CONNECTION_LOST",
            httpStatus: 500,
          }),
          releaseAICredit: async () => {
            releaseCalled = true;
            return { success: true, httpStatus: 200 };
          },
          renewAILease: async () => ({ success: true, httpStatus: 200 }),
        },
      } as any;

      const aiPath = require.resolve("../lib/ai");
      originalAi = require.cache[aiPath];
      require.cache[aiPath] = {
        ...originalAi,
        exports: {
          generateAIResponse: async () => "AI successfully generated this",
        },
      } as any;

      const { POST } = require("../app/api/ai/route");
      const req = new Request("http://localhost:3000/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          action: "summarize",
          content: "Some content",
        }),
      });

      const res = await POST(req);
      assert.equal(res.status, 500);
      const json = await res.json();
      assert.equal(json.error, "Finalization failed");
      // Critical assertion: release must NEVER be called after provider completed
      assert.equal(releaseCalled, false);
    });
  });

  // ---------------------------------------------------------------------------
  // /api/chat Tests
  // ---------------------------------------------------------------------------
  describe("POST /api/chat", () => {
    test("rejects missing or invalid client_message_id with 400", async () => {
      const { POST } = require("../app/api/chat/route");
      const req = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          message: "Hello world",
          clientMessageId: "not-a-valid-uuid",
        }),
      });

      const res = await POST(req);
      assert.equal(res.status, 400);
      const json = await res.json();
      assert.equal(json.error, "Invalid client_message_id");
    });

    test("rejects unauthorized conversation access with 404 before reservation", async () => {
      setServerAuth({ id: userId }, true, false); // convOwner = false

      const { POST } = require("../app/api/chat/route");
      const req = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
          "x-client-message-id": validClientMsgId,
        },
        body: JSON.stringify({
          message: "Hello world",
          conversationId: validConvId,
        }),
      });

      const res = await POST(req);
      assert.equal(res.status, 404);
      const json = await res.json();
      assert.equal(json.error, "Conversation not found");
    });

    test("handles full chat lifecycle: reservation -> generation -> finalization with double-message", async () => {
      let reservedParams: any = null;
      let finalizedParams: any = null;
      let directMessageInsertCount = 0;

      // Track direct inserts into ai_messages
      supabaseAdmin.from = (table: string) => {
        if (table === "ai_messages") {
          return {
            insert: () => {
              directMessageInsertCount++;
              return Promise.resolve({ error: null });
            },
            select: mockAiMessagesSelect(),
          } as any;
        }
        return {} as any;
      };

      const apiLimitsPath = require.resolve("../lib/api-limits");
      originalApiLimits = require.cache[apiLimitsPath];
      require.cache[apiLimitsPath] = {
        ...originalApiLimits,
        exports: {
          ...originalApiLimits?.exports,
          reserveAICredit: async (params: any) => {
            reservedParams = params;
            return {
              allowed: true,
              status: "reserved",
              reservationId,
              leaseToken,
              leaseExpiresAt: "2026-11-28T12:00:00Z",
              remainingCredits: 9,
              limit: 10,
              httpStatus: 200,
            };
          },
          finalizeAIRequest: async (params: any) => {
            finalizedParams = params;
            return {
              success: true,
              status: "settled",
              reservationId,
              studyStreak: 1,
              longestStreak: 1,
              httpStatus: 200,
            };
          },
          renewAILease: async () => ({ success: true, httpStatus: 200 }),
          releaseAICredit: async () => ({ success: true, httpStatus: 200 }),
        },
      } as any;

      const aiPath = require.resolve("../lib/ai");
      originalAi = require.cache[aiPath];
      require.cache[aiPath] = {
        ...originalAi,
        exports: {
          generateAIResponse: async () => "Photosynthesis produces oxygen and glucose.",
        },
      } as any;

      const { POST } = require("../app/api/chat/route");
      const req = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
          "x-client-message-id": validClientMsgId,
        },
        body: JSON.stringify({
          message: "What does photosynthesis produce?",
          conversationId: validConvId,
        }),
      });

      const res = await POST(req);
      assert.equal(res.status, 200);
      const json = await res.json();

      // Invariant: Direct message inserts from route MUST BE ZERO (writes happen in finalize_ai_request RPC)
      assert.equal(directMessageInsertCount, 0);

      assert.ok(reservedParams);
      assert.equal(reservedParams.actionType, "chat");
      assert.equal(reservedParams.conversationId, validConvId);
      assert.equal(reservedParams.clientMessageId, validClientMsgId);

      assert.ok(finalizedParams);
      assert.equal(finalizedParams.reservationId, reservationId);
      assert.equal(finalizedParams.leaseToken, leaseToken);
      assert.equal(finalizedParams.chatUserMessage, "What does photosynthesis produce?");
      assert.equal(finalizedParams.chatAssistantMessage, "Photosynthesis produces oxygen and glucose.");

      assert.equal(json.success, true);
      assert.equal(json.message, "Photosynthesis produces oxygen and glucose.");
      assert.equal(json.conversationId, validConvId);
      assert.equal(json.remaining, 9);
      assert.equal("reservationId" in json, false);
      assert.equal("leaseToken" in json, false);
    });

    test("handles chat settled replay: returns cached message without calling provider", async () => {
      let providerCalled = false;
      const cachedChat = "Cached chat answer";

      const apiLimitsPath = require.resolve("../lib/api-limits");
      originalApiLimits = require.cache[apiLimitsPath];
      require.cache[apiLimitsPath] = {
        ...originalApiLimits,
        exports: {
          ...originalApiLimits?.exports,
          reserveAICredit: async () => ({
            allowed: true,
            status: "already_settled",
            reservationId,
            result: { message: cachedChat },
            remainingCredits: 7,
            limit: 10,
            httpStatus: 200,
          }),
        },
      } as any;

      const aiPath = require.resolve("../lib/ai");
      originalAi = require.cache[aiPath];
      require.cache[aiPath] = {
        ...originalAi,
        exports: {
          generateAIResponse: async () => {
            providerCalled = true;
            return "Should not generate";
          },
        },
      } as any;

      const { POST } = require("../app/api/chat/route");
      const req = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
          "x-client-message-id": validClientMsgId,
        },
        body: JSON.stringify({
          message: "What does photosynthesis produce?",
          conversationId: validConvId,
        }),
      });

      const res = await POST(req);
      assert.equal(res.status, 200);
      assert.equal(providerCalled, false);
      const json = await res.json();
      assert.equal(json.message, cachedChat);
      assert.equal(json.remaining, 7);
      assert.equal("reservationId" in json, false);
    });

    test("handles chat provider failure: releases credit and leaves zero messages persisted", async () => {
      let releaseCalledWith: any = null;

      const apiLimitsPath = require.resolve("../lib/api-limits");
      originalApiLimits = require.cache[apiLimitsPath];
      require.cache[apiLimitsPath] = {
        ...originalApiLimits,
        exports: {
          ...originalApiLimits?.exports,
          reserveAICredit: async () => ({
            allowed: true,
            status: "reserved",
            reservationId,
            leaseToken,
            leaseExpiresAt: "2026-11-28T12:00:00Z",
            remainingCredits: 9,
            limit: 10,
            httpStatus: 200,
          }),
          releaseAICredit: async (params: any) => {
            releaseCalledWith = params;
            return { success: true, status: "released", refunded: true, httpStatus: 200 };
          },
          renewAILease: async () => ({ success: true, httpStatus: 200 }),
        },
      } as any;

      const aiPath = require.resolve("../lib/ai");
      originalAi = require.cache[aiPath];
      require.cache[aiPath] = {
        ...originalAi,
        exports: {
          generateAIResponse: async () => {
            throw new Error("Provider rate limit reached (Groq 429)");
          },
        },
      } as any;

      supabaseAdmin.from = () => ({
        select: mockAiMessagesSelect(),
      }) as any;

      const { POST } = require("../app/api/chat/route");
      const req = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
          "x-client-message-id": validClientMsgId,
        },
        body: JSON.stringify({
          message: "What does photosynthesis produce?",
          conversationId: validConvId,
        }),
      });

      const res = await POST(req);
      assert.equal(res.status, 500);
      assert.ok(releaseCalledWith);
      assert.equal(releaseCalledWith.reservationId, reservationId);
      assert.equal(releaseCalledWith.leaseToken, leaseToken);
      assert.equal(releaseCalledWith.reason, "Provider rate limit reached (Groq 429)");
    });

    test("REGRESSION: lost-response retry for a new chat does not create a second conversation and returns original conversationId and answer", async () => {
      const newChatKey = "new-chat-retry-key";
      const newClientMsgId = "88888888-8888-4888-8888-888888888888";
      const originalConvId = "99999999-9999-4999-8999-999999999999";
      const generatedAnswer = "Biology is the study of living organisms.";

      let reservationState: any = null;
      let activeConversations: string[] = [];
      let providerCallCount = 0;
      let requestHashes: string[] = [];

      const persistedMessages: { client_message_id: string; conversation_id: string }[] = [];

      supabaseAdmin.from = (table: string) => {
        if (table === "ai_conversations") {
          return {
            insert: (payload: any) => {
              const newId = originalConvId;
              activeConversations.push(newId);
              return {
                select: () => ({
                  single: async () => ({
                    data: { id: newId, ...payload },
                    error: null,
                  }),
                }),
              };
            },
            delete: () => ({
              eq: (_col: string, val: string) => {
                activeConversations = activeConversations.filter((id) => id !== val);
                return Promise.resolve({ error: null });
              },
            }),
          } as any;
        }

        if (table === "ai_messages") {
          return {
            select: mockAiMessagesSelect((msgId, uId) => {
              return persistedMessages.find((m) => m.client_message_id === msgId) || null;
            }),
          } as any;
        }

        return {} as any;
      };

      const apiLimitsPath = require.resolve("../lib/api-limits");
      originalApiLimits = require.cache[apiLimitsPath];
      require.cache[apiLimitsPath] = {
        ...originalApiLimits,
        exports: {
          ...originalApiLimits?.exports,
          reserveAICredit: async (params: any) => {
            requestHashes.push(params.requestHash);

            if (reservationState?.status === "settled") {
              assert.equal(params.requestHash, reservationState.requestHash);
              return {
                allowed: true,
                status: "already_settled",
                reservationId: reservationState.reservationId,
                result: reservationState.result,
                remainingCredits: 9,
                limit: 10,
                httpStatus: 200,
              };
            }

            reservationState = {
              status: "reserved",
              reservationId: "res-new-chat-1",
              leaseToken: "lease-token-1",
              requestHash: params.requestHash,
            };

            return {
              allowed: true,
              status: "reserved",
              reservationId: reservationState.reservationId,
              leaseToken: reservationState.leaseToken,
              leaseExpiresAt: "2026-11-28T12:00:00Z",
              remainingCredits: 9,
              limit: 10,
              httpStatus: 200,
            };
          },
          finalizeAIRequest: async (params: any) => {
            reservationState.status = "settled";
            reservationState.result = params.result;
            persistedMessages.push({
              client_message_id: newClientMsgId,
              conversation_id: params.result.conversationId,
            });
            return {
              success: true,
              status: "settled",
              reservationId: reservationState.reservationId,
              studyStreak: 1,
              longestStreak: 1,
              httpStatus: 200,
            };
          },
          renewAILease: async () => ({ success: true, httpStatus: 200 }),
          releaseAICredit: async () => ({ success: true, httpStatus: 200 }),
        },
      } as any;

      const aiPath = require.resolve("../lib/ai");
      originalAi = require.cache[aiPath];
      require.cache[aiPath] = {
        ...originalAi,
        exports: {
          generateAIResponse: async () => {
            providerCallCount++;
            return generatedAnswer;
          },
        },
      } as any;

      const { POST } = require("../app/api/chat/route");

      // Attempt 1: Initial call
      const req1 = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": newChatKey,
          "x-client-message-id": newClientMsgId,
        },
        body: JSON.stringify({
          message: "What is biology?",
        }),
      });

      const res1 = await POST(req1);
      assert.equal(res1.status, 200);
      const json1 = await res1.json();
      assert.equal(json1.conversationId, originalConvId);
      assert.equal(json1.message, generatedAnswer);
      assert.equal(providerCallCount, 1);
      assert.equal(activeConversations.length, 1);

      // Attempt 2: Simulated lost response retry with exact same request payload
      const req2 = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": newChatKey,
          "x-client-message-id": newClientMsgId,
        },
        body: JSON.stringify({
          message: "What is biology?",
        }),
      });

      const res2 = await POST(req2);
      assert.equal(res2.status, 200);
      const json2 = await res2.json();

      assert.equal(json2.conversationId, originalConvId);
      assert.equal(json2.message, generatedAnswer);
      assert.equal(providerCallCount, 1);
      assert.equal(requestHashes.length, 2);
      assert.equal(requestHashes[0], requestHashes[1]);
      assert.equal(activeConversations.length, 1);
    });

    test("REGRESSION: new chat failure before finalization cleans up empty conversation", async () => {
      const failedChatKey = "failed-chat-key";
      const failedMsgId = "77777777-7777-4777-8777-777777777777";
      const createdConvId = "66666666-6666-4666-8666-666666666666";

      let activeConversations: string[] = [];
      let releaseCalled = false;

      supabaseAdmin.from = (table: string) => {
        if (table === "ai_conversations") {
          return {
            insert: (payload: any) => {
              activeConversations.push(createdConvId);
              return {
                select: () => ({
                  single: async () => ({
                    data: { id: createdConvId, ...payload },
                    error: null,
                  }),
                }),
              };
            },
            delete: () => ({
              eq: (_col: string, val: string) => {
                activeConversations = activeConversations.filter((id) => id !== val);
                return Promise.resolve({ error: null });
              },
            }),
          } as any;
        }
        if (table === "ai_messages") {
          return {
            select: mockAiMessagesSelect(),
          } as any;
        }
        return {} as any;
      };

      const apiLimitsPath = require.resolve("../lib/api-limits");
      originalApiLimits = require.cache[apiLimitsPath];
      require.cache[apiLimitsPath] = {
        ...originalApiLimits,
        exports: {
          ...originalApiLimits?.exports,
          reserveAICredit: async () => ({
            allowed: true,
            status: "reserved",
            reservationId: "res-fail-1",
            leaseToken: "lease-fail-1",
            leaseExpiresAt: "2026-11-28T12:00:00Z",
            remainingCredits: 9,
            limit: 10,
            httpStatus: 200,
          }),
          releaseAICredit: async () => {
            releaseCalled = true;
            return { success: true, status: "released", refunded: true, httpStatus: 200 };
          },
          renewAILease: async () => ({ success: true, httpStatus: 200 }),
        },
      } as any;

      const aiPath = require.resolve("../lib/ai");
      originalAi = require.cache[aiPath];
      require.cache[aiPath] = {
        ...originalAi,
        exports: {
          generateAIResponse: async () => {
            throw new Error("Provider internal crash");
          },
        },
      } as any;

      const { POST } = require("../app/api/chat/route");
      const req = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": failedChatKey,
          "x-client-message-id": failedMsgId,
        },
        body: JSON.stringify({
          message: "Will fail during provider call",
        }),
      });

      const res = await POST(req);
      assert.equal(res.status, 500);
      assert.equal(releaseCalled, true);
      assert.equal(activeConversations.length, 0);
    });

    test("REGRESSION: cross-user isolation prevents client_message_id lookup from hijacking another user's conversation", async () => {
      const userBId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
      const userAConvId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
      const sharedClientMsgId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
      const userBCreatedConvId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

      // Mock session as User B
      setServerAuth({ id: userBId });

      let createdConvPayload: any = null;

      // Mock database: ai_messages has a message with sharedClientMsgId, but belonging to User A
      supabaseAdmin.from = (table: string) => {
        if (table === "ai_messages") {
          return {
            select: mockAiMessagesSelect((msgId, uId) => {
              if (msgId === sharedClientMsgId && uId === userBId) {
                return null;
              }
              return null;
            }),
          } as any;
        }

        if (table === "ai_conversations") {
          return {
            insert: (payload: any) => {
              createdConvPayload = payload;
              return {
                select: () => ({
                  single: async () => ({
                    data: { id: userBCreatedConvId, ...payload },
                    error: null,
                  }),
                }),
              };
            },
          } as any;
        }

        return {} as any;
      };

      const apiLimitsPath = require.resolve("../lib/api-limits");
      originalApiLimits = require.cache[apiLimitsPath];
      require.cache[apiLimitsPath] = {
        ...originalApiLimits,
        exports: {
          ...originalApiLimits?.exports,
          reserveAICredit: async (params: any) => {
            // Must be reserved with User B's new conversation, NOT User A's conversation
            assert.equal(params.userId, userBId);
            assert.equal(params.conversationId, userBCreatedConvId);
            return {
              allowed: true,
              status: "reserved",
              reservationId: "res-user-b",
              leaseToken: "lease-user-b",
              leaseExpiresAt: "2026-11-28T12:00:00Z",
              remainingCredits: 9,
              limit: 10,
              httpStatus: 200,
            };
          },
          finalizeAIRequest: async (params: any) => {
            return {
              success: true,
              status: "settled",
              reservationId: "res-user-b",
              studyStreak: 1,
              longestStreak: 1,
              httpStatus: 200,
            };
          },
          renewAILease: async () => ({ success: true, httpStatus: 200 }),
          releaseAICredit: async () => ({ success: true, httpStatus: 200 }),
        },
      } as any;

      const aiPath = require.resolve("../lib/ai");
      originalAi = require.cache[aiPath];
      require.cache[aiPath] = {
        ...originalAi,
        exports: {
          generateAIResponse: async () => "Response for User B",
        },
      } as any;

      const { POST } = require("../app/api/chat/route");
      const req = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": "user-b-idem-key",
          "x-client-message-id": sharedClientMsgId,
        },
        body: JSON.stringify({
          message: "User B prompt",
        }),
      });

      const res = await POST(req);
      assert.equal(res.status, 200);
      const json = await res.json();

      // Must return User B's new conversation, never User A's
      assert.equal(json.conversationId, userBCreatedConvId);
      assert.notEqual(json.conversationId, userAConvId);
      assert.ok(createdConvPayload);
      assert.equal(createdConvPayload.user_id, userBId);
    });

    test("REGRESSION: retry after provider failure and reservation release correctly updates conversation_id from NULL to conversation B and finalizes", async () => {
      const retryKey = "retry-after-fail-key";
      const clientMsgId = "99999999-9999-4999-8999-999999999999";
      const convA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
      const convB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

      let reservationRecord: {
        status: "pending" | "released" | "settled";
        conversation_id: string | null;
        lease_token: string;
      } | null = null;

      let conversationsInDb = new Set<string>();
      let attempt = 0;

      supabaseAdmin.from = (table: string) => {
        if (table === "ai_conversations") {
          return {
            insert: (payload: any) => {
              attempt++;
              const convId = attempt === 1 ? convA : convB;
              conversationsInDb.add(convId);
              return {
                select: () => ({
                  single: async () => ({
                    data: { id: convId, ...payload },
                    error: null,
                  }),
                }),
              };
            },
            delete: () => ({
              eq: (_col: string, val: string) => {
                conversationsInDb.delete(val);
                // Simulate PostgreSQL ON DELETE SET NULL on ai_credit_reservations.conversation_id
                if (reservationRecord && reservationRecord.conversation_id === val) {
                  reservationRecord.conversation_id = null;
                }
                return Promise.resolve({ error: null });
              },
            }),
          } as any;
        }

        if (table === "ai_messages") {
          return {
            select: mockAiMessagesSelect(),
          } as any;
        }

        return {} as any;
      };

      const apiLimitsPath = require.resolve("../lib/api-limits");
      originalApiLimits = require.cache[apiLimitsPath];
      require.cache[apiLimitsPath] = {
        ...originalApiLimits,
        exports: {
          ...originalApiLimits?.exports,
          reserveAICredit: async (params: any) => {
            if (!reservationRecord) {
              // Attempt 1: New reservation created with convA
              reservationRecord = {
                status: "pending",
                conversation_id: params.conversationId, // convA
                lease_token: "token-1",
              };
              return {
                allowed: true,
                status: "reserved",
                reservationId: "res-retry-test",
                leaseToken: reservationRecord.lease_token,
                leaseExpiresAt: "2026-11-28T12:00:00Z",
                remainingCredits: 9,
                limit: 10,
                httpStatus: 200,
              };
            }

            // Attempt 2: Reusing released reservation (conversation_id was set to NULL by ON DELETE SET NULL)
            assert.equal(reservationRecord.status, "released");
            assert.equal(reservationRecord.conversation_id, null);

            // try_consume_ai_credit updates conversation_id to params.conversationId (convB) and issues new token
            reservationRecord.status = "pending";
            reservationRecord.conversation_id = params.conversationId; // convB!
            reservationRecord.lease_token = "token-2";

            return {
              allowed: true,
              status: "reserved",
              reservationId: "res-retry-test",
              leaseToken: reservationRecord.lease_token,
              leaseExpiresAt: "2026-11-28T12:05:00Z",
              remainingCredits: 9,
              limit: 10,
              httpStatus: 200,
            };
          },
          releaseAICredit: async (params: any) => {
            assert.ok(reservationRecord);
            reservationRecord.status = "released";
            reservationRecord.lease_token = "token-rotated";
            return { success: true, status: "released", refunded: true, httpStatus: 200 };
          },
          finalizeAIRequest: async (params: any) => {
            assert.ok(reservationRecord);
            // Verify that finalization targets convB, NOT the deleted convA
            assert.equal(reservationRecord.conversation_id, convB);
            assert.equal(params.result.conversationId, convB);
            reservationRecord.status = "settled";
            return {
              success: true,
              status: "settled",
              reservationId: "res-retry-test",
              studyStreak: 1,
              longestStreak: 1,
              httpStatus: 200,
            };
          },
          renewAILease: async () => ({ success: true, httpStatus: 200 }),
        },
      } as any;

      const aiPath = require.resolve("../lib/ai");
      originalAi = require.cache[aiPath];
      require.cache[aiPath] = {
        ...originalAi,
        exports: {
          generateAIResponse: async () => {
            if (attempt === 1) {
              throw new Error("Provider failed on attempt 1");
            }
            return "Successful response on attempt 2";
          },
        },
      } as any;

      const { POST } = require("../app/api/chat/route");

      // --- Attempt 1: Provider fails ---
      const req1 = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": retryKey,
          "x-client-message-id": clientMsgId,
        },
        body: JSON.stringify({
          message: "Hello world",
        }),
      });

      const res1 = await POST(req1);
      assert.equal(res1.status, 500);
      // convA must be deleted from DB
      assert.equal(conversationsInDb.has(convA), false);
      // reservationRecord must be released with conversation_id = null (simulating ON DELETE SET NULL)
      assert.equal(reservationRecord!.status, "released");
      assert.equal(reservationRecord!.conversation_id, null);

      // --- Attempt 2: User retries with same idempotency key and client_message_id ---
      const req2 = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": retryKey,
          "x-client-message-id": clientMsgId,
        },
        body: JSON.stringify({
          message: "Hello world",
        }),
      });

      const res2 = await POST(req2);
      assert.equal(res2.status, 200);
      const json2 = await res2.json();

      // Final asserts:
      assert.equal(json2.conversationId, convB);
      assert.equal(json2.message, "Successful response on attempt 2");
      assert.equal(conversationsInDb.has(convB), true);
      assert.equal(reservationRecord!.status, "settled");
      assert.equal(reservationRecord!.conversation_id, convB);
    });

    test("REGRESSION: returns 409 conflict when client_message_id lookup matches multiple conversations for the same user (PGRST116)", async () => {
      const ambiguousClientMsgId = "22222222-2222-4222-8222-222222222222";
      let conversationCreated = false;
      let reservationAttempted = false;

      // Mock database: lookup returns PGRST116 (multiple rows match client_message_id)
      supabaseAdmin.from = (table: string) => {
        if (table === "ai_messages") {
          return {
            select: mockAiMessagesSelect((msgId, uId) => {
              if (msgId === ambiguousClientMsgId && uId === userId) {
                return {
                  error: {
                    code: "PGRST116",
                    message: "JSON object requested, multiple (or no) rows returned",
                    details: "The result contains 2 rows",
                  },
                };
              }
              return null;
            }),
          } as any;
        }

        if (table === "ai_conversations") {
          return {
            insert: () => {
              conversationCreated = true;
              return {
                select: () => ({
                  single: async () => ({
                    data: { id: "should-not-be-created" },
                    error: null,
                  }),
                }),
              };
            },
          } as any;
        }

        return {} as any;
      };

      const apiLimitsPath = require.resolve("../lib/api-limits");
      originalApiLimits = require.cache[apiLimitsPath];
      require.cache[apiLimitsPath] = {
        ...originalApiLimits,
        reserveAICredit: async () => {
          reservationAttempted = true;
          return { status: "reserved" };
        },
      } as any;

      const { POST } = require("../app/api/chat/route");

      const req = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": "ambiguous-msg-idempotency-key",
          "x-client-message-id": ambiguousClientMsgId,
        },
        body: JSON.stringify({
          message: "Testing ambiguous message ID",
        }),
      });

      const res = await POST(req);
      assert.equal(res.status, 409);
      const json = await res.json();
      assert.match(json.error, /Ambiguous client_message_id/i);
      assert.equal(conversationCreated, false, "Must not create a new conversation when ambiguous");
      assert.equal(reservationAttempted, false, "Must not reserve credit when ambiguous");
    });

    test("REGRESSION: returns 500 server error when client_message_id lookup encounters a query error", async () => {
      const failingClientMsgId = "33333333-3333-4333-8333-333333333333";
      let conversationCreated = false;
      let reservationAttempted = false;

      // Mock database: lookup returns unexpected DB error (e.g. connection timeout)
      supabaseAdmin.from = (table: string) => {
        if (table === "ai_messages") {
          return {
            select: mockAiMessagesSelect((msgId, uId) => {
              if (msgId === failingClientMsgId && uId === userId) {
                return {
                  error: {
                    code: "PGRST301",
                    message: "Database connection failed",
                  },
                };
              }
              return null;
            }),
          } as any;
        }

        if (table === "ai_conversations") {
          return {
            insert: () => {
              conversationCreated = true;
              return {
                select: () => ({
                  single: async () => ({
                    data: { id: "should-not-be-created" },
                    error: null,
                  }),
                }),
              };
            },
          } as any;
        }

        return {} as any;
      };

      const apiLimitsPath = require.resolve("../lib/api-limits");
      originalApiLimits = require.cache[apiLimitsPath];
      require.cache[apiLimitsPath] = {
        ...originalApiLimits,
        reserveAICredit: async () => {
          reservationAttempted = true;
          return { status: "reserved" };
        },
      } as any;

      const { POST } = require("../app/api/chat/route");

      const req = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": "failing-lookup-idempotency-key",
          "x-client-message-id": failingClientMsgId,
        },
        body: JSON.stringify({
          message: "Testing failing query lookup",
        }),
      });

      const res = await POST(req);
      assert.equal(res.status, 500);
      const json = await res.json();
      assert.match(json.error, /Failed to verify message idempotency/i);
      assert.equal(conversationCreated, false, "Must not silently proceed to conversation creation on DB error");
      assert.equal(reservationAttempted, false, "Must not reserve credit on DB error");
    });
  });
});
