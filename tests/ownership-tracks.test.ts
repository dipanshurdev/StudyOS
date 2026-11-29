import { test, describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  verifyDocumentOwnership,
  verifyConversationOwnership,
  loadConversationHistory,
  UUID_REGEX,
} from "../lib/ownership";
import { updateFlashcardReview } from "../lib/db";
import { supabaseAdmin } from "../lib/supabase";

const serverPath = require.resolve("../lib/supabase/server");

// Helper to install mock createClient in require.cache
function setServerClientMock(getUserImpl: () => Promise<any>, fromImpl?: (table: string) => any) {
  require.cache[serverPath] = {
    id: serverPath,
    filename: serverPath,
    loaded: true,
    exports: {
      createClient: async () => ({
        auth: {
          getUser: getUserImpl,
        },
        from: fromImpl || (() => ({
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: null, error: null }),
              }),
            }),
          }),
        })),
      }),
    },
  } as any;
}

// -----------------------------------------------------------------------------
// 1. TRACK 3C: Document Ownership Helper Unit Tests (verifyDocumentOwnership)
// -----------------------------------------------------------------------------
describe("Track 3C: Document Ownership Helper Unit Tests (verifyDocumentOwnership)", () => {
  const validDocId = "11111111-1111-4111-8111-111111111111";
  const userA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const userB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

  test("rejects empty, non-string, or whitespace document ID with 400", async () => {
    const mockSupabase = {};
    const res1 = await verifyDocumentOwnership(mockSupabase, userA, "");
    assert.equal(res1.valid, false);
    assert.equal(res1.status, 400);

    const res2 = await verifyDocumentOwnership(mockSupabase, userA, null as any);
    assert.equal(res2.valid, false);
    assert.equal(res2.status, 400);

    const res3 = await verifyDocumentOwnership(mockSupabase, userA, "   ");
    assert.equal(res3.valid, false);
    assert.equal(res3.status, 400);
  });

  test("rejects malformed UUID format with 400", async () => {
    const mockSupabase = {};
    const res = await verifyDocumentOwnership(mockSupabase, userA, "invalid-uuid-123");
    assert.equal(res.valid, false);
    assert.equal(res.status, 400);
    assert.equal(res.error, "Invalid document ID format");
  });

  test("cross-user document access: returns 404 when document belongs to another user", async () => {
    const mockSupabase = {
      from(table: string) {
        assert.equal(table, "documents");
        return {
          select(cols: string) {
            assert.equal(cols, "id, user_id, title");
            return {
              eq(col1: string, val1: string) {
                assert.equal(col1, "id");
                assert.equal(val1, validDocId);
                return {
                  eq(col2: string, val2: string) {
                    assert.equal(col2, "user_id");
                    assert.equal(val2, userB);
                    return {
                      async maybeSingle() {
                        return { data: null, error: null };
                      },
                    };
                  },
                };
              },
            };
          },
        };
      },
    };

    const res = await verifyDocumentOwnership(mockSupabase, userB, validDocId);
    assert.equal(res.valid, false);
    assert.equal(res.status, 404);
    assert.equal(res.error, "Document not found");
  });

  test("returns 500 when database error occurs during document lookup", async () => {
    const mockSupabase = {
      from() {
        return {
          select() {
            return {
              eq() {
                return {
                  eq() {
                    return {
                      async maybeSingle() {
                        return { data: null, error: { message: "database unreachable" } };
                      },
                    };
                  },
                };
              },
            };
          },
        };
      },
    };

    const res = await verifyDocumentOwnership(mockSupabase, userA, validDocId);
    assert.equal(res.valid, false);
    assert.equal(res.status, 500);
    assert.equal(res.error, "Failed to verify document ownership");
  });

  test("normal owned-resource request: returns valid: true and document record when owned", async () => {
    const mockDoc = { id: validDocId, user_id: userA, title: "Owned Document" };
    const mockSupabase = {
      from() {
        return {
          select() {
            return {
              eq(col1: string, val1: string) {
                assert.equal(val1, validDocId);
                return {
                  eq(col2: string, val2: string) {
                    assert.equal(val2, userA);
                    return {
                      async maybeSingle() {
                        return { data: mockDoc, error: null };
                      },
                    };
                  },
                };
              },
            };
          },
        };
      },
    };

    const res = await verifyDocumentOwnership(mockSupabase, userA, validDocId);
    assert.equal(res.valid, true);
    assert.deepEqual(res.document, mockDoc);
  });
});

// -----------------------------------------------------------------------------
// 2. TRACK 3B: Chat Ownership & History Helper Unit Tests
// -----------------------------------------------------------------------------
describe("Track 3B: Chat Ownership & History Helper Unit Tests", () => {
  const userA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const userB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const convId = "33333333-3333-4333-8333-333333333333";

  test("verifyConversationOwnership: rejects malformed or empty conversationId with 400", async () => {
    const mockSupabase = {};
    const res1 = await verifyConversationOwnership(mockSupabase, userA, "");
    assert.equal(res1.valid, false);
    assert.equal(res1.status, 400);

    const res2 = await verifyConversationOwnership(mockSupabase, userA, "not-a-valid-uuid");
    assert.equal(res2.valid, false);
    assert.equal(res2.status, 400);
    assert.equal(res2.error, "Invalid conversation ID format");
  });

  test("verifyConversationOwnership: returns 404 when conversation belongs to another user", async () => {
    const mockSupabase = {
      from(table: string) {
        assert.equal(table, "ai_conversations");
        return {
          select(cols: string) {
            assert.equal(cols, "id, user_id, document_id");
            return {
              eq(col1: string, val1: string) {
                assert.equal(col1, "id");
                assert.equal(val1, convId);
                return {
                  eq(col2: string, val2: string) {
                    assert.equal(col2, "user_id");
                    assert.equal(val2, userB);
                    return {
                      async maybeSingle() {
                        return { data: null, error: null };
                      },
                    };
                  },
                };
              },
            };
          },
        };
      },
    };

    const res = await verifyConversationOwnership(mockSupabase, userB, convId);
    assert.equal(res.valid, false);
    assert.equal(res.status, 404);
    assert.equal(res.error, "Conversation not found");
  });

  test("verifyConversationOwnership: returns 500 when database query fails", async () => {
    const mockSupabase = {
      from() {
        return {
          select() {
            return {
              eq() {
                return {
                  eq() {
                    return {
                      async maybeSingle() {
                        return { data: null, error: { message: "DB error" } };
                      },
                    };
                  },
                };
              },
            };
          },
        };
      },
    };

    const res = await verifyConversationOwnership(mockSupabase, userA, convId);
    assert.equal(res.valid, false);
    assert.equal(res.status, 500);
    assert.equal(res.error, "Failed to verify conversation");
  });

  test("verifyConversationOwnership: returns valid: true and conversation when owned", async () => {
    const mockConv = { id: convId, user_id: userA, document_id: null };
    const mockSupabase = {
      from() {
        return {
          select() {
            return {
              eq(col1: string, val1: string) {
                assert.equal(val1, convId);
                return {
                  eq(col2: string, val2: string) {
                    assert.equal(val2, userA);
                    return {
                      async maybeSingle() {
                        return { data: mockConv, error: null };
                      },
                    };
                  },
                };
              },
            };
          },
        };
      },
    };

    const res = await verifyConversationOwnership(mockSupabase, userA, convId);
    assert.equal(res.valid, true);
    assert.deepEqual(res.conversation, mockConv);
  });

  test("loadConversationHistory: loads from DB with chronological order and limit, filtering roles", async () => {
    let orderCalledWith = "";
    let limitCalledWith = 0;

    const mockMessages = [
      { role: "user", content: "Question 1" },
      { role: "assistant", content: "Answer 1" },
      { role: "system", content: "Internal prompt" }, // should be filtered out
    ];

    const mockClient = {
      from(table: string) {
        assert.equal(table, "ai_messages");
        return {
          select(cols: string) {
            assert.equal(cols, "role, content");
            return {
              eq(col1: string, val1: string) {
                assert.equal(col1, "conversation_id");
                assert.equal(val1, convId);
                return {
                  order(col2: string, opts: any) {
                    orderCalledWith = `${col2}:${opts.ascending}`;
                    return {
                      limit(num: number) {
                        limitCalledWith = num;
                        return Promise.resolve({ data: mockMessages, error: null });
                      },
                    };
                  },
                };
              },
            };
          },
        };
      },
    };

    const history = await loadConversationHistory(mockClient, convId, 20);

    assert.equal(orderCalledWith, "created_at:true");
    assert.equal(limitCalledWith, 20);
    assert.deepEqual(history, [
      { role: "user", content: "Question 1" },
      { role: "assistant", content: "Answer 1" },
    ]);
  });

  test("loadConversationHistory: returns empty array on database error", async () => {
    const mockClient = {
      from() {
        return {
          select() {
            return {
              eq() {
                return {
                  order() {
                    return {
                      limit() {
                        return Promise.resolve({ data: null, error: { message: "timeout" } });
                      },
                    };
                  },
                };
              },
            };
          },
        };
      },
    };

    const history = await loadConversationHistory(mockClient, convId, 20);
    assert.deepEqual(history, []);
  });
});

// -----------------------------------------------------------------------------
// 3. TRACK 3A: Flashcard Review DB Unit Tests (updateFlashcardReview)
// -----------------------------------------------------------------------------
describe("Track 3A: Flashcard Review DB Unit Tests (updateFlashcardReview)", () => {
  const cardId = "22222222-2222-4222-8222-222222222222";
  const userA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const userB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  let originalFrom: any;

  beforeEach(() => {
    originalFrom = supabaseAdmin.from;
  });

  afterEach(() => {
    supabaseAdmin.from = originalFrom;
  });

  test("rejects missing user ID with 400", async () => {
    const res = await updateFlashcardReview("", cardId, 4);
    assert.equal(res.status, 400);
    assert.equal(res.error, "User ID is required");
  });

  test("rejects missing flashcard ID with 400", async () => {
    const res = await updateFlashcardReview(userA, "", 4);
    assert.equal(res.status, 400);
    assert.equal(res.error, "Flashcard ID is required");
  });

  test("rejects invalid quality scores (< 0 or > 5) with 400", async () => {
    const res1 = await updateFlashcardReview(userA, cardId, -1);
    assert.equal(res1.status, 400);

    const res2 = await updateFlashcardReview(userA, cardId, 6);
    assert.equal(res2.status, 400);
  });

  test("cross-user flashcard access: returns 404 when card not owned and NEVER calls update", async () => {
    let updateCalled = false;

    supabaseAdmin.from = (table: string) => {
      assert.equal(table, "flashcards");
      return {
        select(cols: string) {
          assert.equal(cols, "id, user_id, ease_factor, interval_days, repetitions");
          return {
            eq(col1: string, val1: string) {
              assert.equal(val1, cardId);
              return {
                eq(col2: string, val2: string) {
                  assert.equal(val2, userB);
                  return {
                    async maybeSingle() {
                      return { data: null, error: null };
                    },
                  };
                },
              };
            },
          };
        },
        update() {
          updateCalled = true;
          throw new Error("update should never be called when ownership lookup fails");
        },
      } as any;
    };

    const res = await updateFlashcardReview(userB, cardId, 4);
    assert.equal(res.status, 404);
    assert.equal(res.error, "Flashcard not found");
    assert.equal(updateCalled, false);
  });

  test("returns 500 on database error and NEVER calls update", async () => {
    let updateCalled = false;

    supabaseAdmin.from = (table: string) => {
      return {
        select() {
          return {
            eq() {
              return {
                eq() {
                  return {
                    async maybeSingle() {
                      return { data: null, error: { message: "query timeout" } };
                    },
                  };
                },
              };
            },
          };
        },
        update() {
          updateCalled = true;
          throw new Error("update should never be called on lookup failure");
        },
      } as any;
    };

    const res = await updateFlashcardReview(userA, cardId, 4);
    assert.equal(res.status, 500);
    assert.equal(updateCalled, false);
  });

  test("normal owned-resource request: performs SM-2 calculation and executes update", async () => {
    const initialCard = {
      id: cardId,
      user_id: userA,
      ease_factor: 2.5,
      interval_days: 1,
      repetitions: 0,
    };

    let updatePayload: any = null;
    let updateScopedUser = "";

    supabaseAdmin.from = (table: string) => {
      assert.equal(table, "flashcards");
      return {
        select() {
          return {
            eq() {
              return {
                eq() {
                  return {
                    async maybeSingle() {
                      return { data: initialCard, error: null };
                    },
                  };
                },
              };
            },
          };
        },
        update(payload: any) {
          updatePayload = payload;
          return {
            eq(col1: string, val1: string) {
              assert.equal(val1, cardId);
              return {
                eq(col2: string, val2: string) {
                  updateScopedUser = val2;
                  return {
                    select() {
                      return {
                        async single() {
                          return {
                            data: { ...initialCard, ...updatePayload },
                            error: null,
                          };
                        },
                      };
                    },
                  };
                },
              };
            },
          };
        },
      } as any;
    };

    const res = await updateFlashcardReview(userA, cardId, 4);
    assert.equal(res.status, 200);
    assert.ok(res.flashcard);
    assert.equal(res.flashcard.repetitions, 1);
    assert.equal(updateScopedUser, userA);
    assert.ok(updatePayload);
    assert.ok(updatePayload.next_review_date);
  });
});

// -----------------------------------------------------------------------------
// 4. ROUTE-LEVEL INTEGRATION TESTS: Actual Route Handler Boundary Verification
// -----------------------------------------------------------------------------
describe("Route-Level Integration Tests: Actual Route Handler Boundaries", () => {
  const userA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const userB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const unownedDocId = "44444444-4444-4444-8444-444444444444";
  const ownedDocId = "55555555-5555-4555-8555-555555555555";
  const unownedConvId = "66666666-6666-4666-8666-666666666666";
  const cardId = "77777777-7777-4777-8777-777777777777";

  let originalAdminFrom: any;

  beforeEach(() => {
    originalAdminFrom = supabaseAdmin.from;
  });

  afterEach(() => {
    supabaseAdmin.from = originalAdminFrom;
  });

  test("POST /api/ai: rejects unowned documentId with 404 at route boundary before AI generation", async () => {
    setServerClientMock(
      async () => ({ data: { user: { id: userA } } }),
      (table: string) => ({
        select: () => ({
          eq: () => ({
            eq: (_col: string, val: string) => ({
              maybeSingle: async () => ({
                // userA does not own unownedDocId
                data: null,
                error: null,
              }),
            }),
          }),
        }),
      }),
    );

    const { POST } = require(require.resolve("../app/api/ai/route"));
    const req = new Request("http://localhost:3000/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "summarize",
        content: "Some text to summarize",
        documentId: unownedDocId,
      }),
    });

    const res = await POST(req);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.error, "Document not found");
  });

  test("POST /api/ai: rejects malformed documentId with 400 at route boundary before AI generation", async () => {
    setServerClientMock(async () => ({ data: { user: { id: userA } } }));

    const { POST } = require(require.resolve("../app/api/ai/route"));
    const req = new Request("http://localhost:3000/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "summarize",
        content: "Some text to summarize",
        documentId: "not-a-valid-uuid",
      }),
    });

    const res = await POST(req);
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error, "Invalid document ID format");
  });

  test("POST /api/flashcards: rejects unowned documentId with 404 before card creation", async () => {
    setServerClientMock(
      async () => ({ data: { user: { id: userA } } }),
      () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: null }),
            }),
          }),
        }),
      }),
    );

    const { POST } = require(require.resolve("../app/api/flashcards/route"));
    const req = new Request("http://localhost:3000/api/flashcards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        documentId: unownedDocId,
        flashcards: [{ front: "Q", back: "A" }],
      }),
    });

    const res = await POST(req);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.error, "Document not found");
  });

  test("GET /api/flashcards: rejects unowned documentId parameter with 404 before querying cards", async () => {
    setServerClientMock(
      async () => ({ data: { user: { id: userA } } }),
      () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: null }),
            }),
          }),
        }),
      }),
    );

    const { GET } = require(require.resolve("../app/api/flashcards/route"));
    const req = new Request(`http://localhost:3000/api/flashcards?documentId=${unownedDocId}`, {
      method: "GET",
    });

    const res = await GET(req);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.error, "Document not found");
  });

  test("POST /api/chat: rejects unowned documentId with 404 before conversation lookup", async () => {
    setServerClientMock(
      async () => ({ data: { user: { id: userA } } }),
      (table: string) => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: null }),
            }),
          }),
        }),
      }),
    );

    const { POST } = require(require.resolve("../app/api/chat/route"));
    const req = new Request("http://localhost:3000/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Hello world",
        documentId: unownedDocId,
      }),
    });

    const res = await POST(req);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.error, "Document not found");
  });

  test("POST /api/chat: rejects unowned conversationId with 404 before message creation", async () => {
    setServerClientMock(
      async () => ({ data: { user: { id: userA } } }),
      (table: string) => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: null }),
            }),
          }),
        }),
      }),
    );

    const { POST } = require(require.resolve("../app/api/chat/route"));
    const req = new Request("http://localhost:3000/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Hello world",
        conversationId: unownedConvId,
      }),
    });

    const res = await POST(req);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.error, "Conversation not found");
  });

  test("POST /api/chat: works when conversationId is omitted (creates new conversation for user)", async () => {
    let createdConvPayload: any = null;
    let historyLoadedConvId = "";

    setServerClientMock(async () => ({ data: { user: { id: userA } } }));

    const apiLimitsPath = require.resolve("../lib/api-limits");
    const originalApiLimits = require.cache[apiLimitsPath];
    require.cache[apiLimitsPath] = {
      id: apiLimitsPath,
      filename: apiLimitsPath,
      loaded: true,
      exports: {
        reserveAICredit: async () => ({
          allowed: true,
          status: "reserved",
          reservationId: "res-uuid-123",
          leaseToken: "token-uuid-123",
          leaseExpiresAt: new Date(Date.now() + 180000).toISOString(),
          remainingCredits: 9,
          limit: 10,
          httpStatus: 200,
        }),
        finalizeAIRequest: async () => ({
          success: true,
          status: "settled",
          reservationId: "res-uuid-123",
          studyStreak: 1,
          longestStreak: 1,
          httpStatus: 200,
        }),
        renewAILease: async () => ({ success: true, httpStatus: 200 }),
        releaseAICredit: async () => ({ success: true, httpStatus: 200 }),
      },
    } as any;

    const aiPath = require.resolve("../lib/ai");
    const originalAi = require.cache[aiPath];
    require.cache[aiPath] = {
      id: aiPath,
      filename: aiPath,
      loaded: true,
      exports: {
        generateAIResponse: async () => "Hello! How can I help you today?",
      },
    } as any;

    supabaseAdmin.from = (table: string) => {
      if (table === "ai_conversations") {
        return {
          insert: (payload: any) => {
            createdConvPayload = payload;
            return {
              select: () => ({
                single: async () => ({
                  data: { id: "new-conv-uuid", ...payload },
                  error: null,
                }),
              }),
            };
          },
        } as any;
      }
      if (table === "ai_messages") {
        const b: any = {
          eq: (_col: string, val: string) => {
            historyLoadedConvId = val;
            return b;
          },
          order: () => ({
            limit: () => Promise.resolve({ data: [], error: null }),
          }),
          maybeSingle: async () => ({ data: null, error: null }),
        };
        return {
          select: () => b,
          insert: () => Promise.resolve({ error: null }),
        } as any;
      }
      return {} as any;
    };

    try {
      // Re-require route to pick up cached mocks
      const chatRoutePath = require.resolve("../app/api/chat/route");
      delete require.cache[chatRoutePath];
      const { POST } = require(chatRoutePath);

      const req = new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": "test-key-conv-omitted",
          "x-client-message-id": "11111111-1111-4111-8111-111111111111",
        },
        body: JSON.stringify({
          message: "What is biology?",
        }),
      });

      const res = await POST(req);
      assert.equal(res.status, 200);
      assert.ok(createdConvPayload);
      assert.equal(createdConvPayload.user_id, userA);
      assert.equal(historyLoadedConvId, "new-conv-uuid");
    } finally {
      require.cache[apiLimitsPath] = originalApiLimits;
      require.cache[aiPath] = originalAi;
      delete require.cache[require.resolve("../app/api/chat/route")];
    }
  });

  test("PATCH /api/flashcards/[id]: passes authenticated userId from route session to review update", async () => {
    let receivedUserId = "";
    let receivedCardId = "";

    setServerClientMock(async () => ({ data: { user: { id: userA } } }));

    // Mock supabaseAdmin to verify userId received by updateFlashcardReview
    supabaseAdmin.from = (table: string) => ({
      select: () => ({
        eq: (col1: string, val1: string) => {
          receivedCardId = val1;
          return {
            eq: (col2: string, val2: string) => {
              receivedUserId = val2;
              return {
                maybeSingle: async () => ({
                  data: {
                    id: cardId,
                    user_id: userA,
                    ease_factor: 2.5,
                    interval_days: 1,
                    repetitions: 0,
                  },
                  error: null,
                }),
              };
            },
          };
        },
      }),
      update: () => ({
        eq: () => ({
          eq: () => ({
            select: () => ({
              single: async () => ({
                data: { id: cardId, user_id: userA, repetitions: 1 },
                error: null,
              }),
            }),
          }),
        }),
      }),
    } as any);

    const { PATCH } = require(require.resolve("../app/api/flashcards/[id]/route"));
    const req = new Request(`http://localhost:3000/api/flashcards/${cardId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quality: 4 }),
    });

    const res = await PATCH(req, { params: Promise.resolve({ id: cardId }) });
    assert.equal(res.status, 200);
    assert.equal(receivedUserId, userA);
    assert.equal(receivedCardId, cardId);
  });

  test("PATCH /api/flashcards/[id]: returns 404 from route when ownership check fails, with 0 updates", async () => {
    let updateCalled = false;

    setServerClientMock(async () => ({ data: { user: { id: userB } } }));

    supabaseAdmin.from = (table: string) => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            // User B does not own cardId
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
      }),
      update: () => {
        updateCalled = true;
        throw new Error("Update must not be called when unowned");
      },
    } as any);

    const { PATCH } = require(require.resolve("../app/api/flashcards/[id]/route"));
    const req = new Request(`http://localhost:3000/api/flashcards/${cardId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quality: 4 }),
    });

    const res = await PATCH(req, { params: Promise.resolve({ id: cardId }) });
    assert.equal(res.status, 404);
    assert.equal(updateCalled, false);
  });

  test("PATCH /api/flashcards/[id]: returns 400 when quality is not between 0 and 5", async () => {
    setServerClientMock(async () => ({ data: { user: { id: userA } } }));

    const { PATCH } = require(require.resolve("../app/api/flashcards/[id]/route"));
    const req = new Request(`http://localhost:3000/api/flashcards/${cardId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quality: 10 }),
    });

    const res = await PATCH(req, { params: Promise.resolve({ id: cardId }) });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error, "Quality must be a number between 0 and 5");
  });
});
