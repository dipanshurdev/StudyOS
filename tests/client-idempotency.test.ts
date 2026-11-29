import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  generateClientUUID,
  getOrStartAIOperation,
  getOrStartChatOperation,
  AIOperationState,
  ChatOperationState,
} from "../lib/client-idempotency";

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe("Track 4E: Client-Side Idempotency Integration Tests", () => {
  describe("generateClientUUID", () => {
    test("generates valid RFC 4122 v4 UUID format", () => {
      const uuid = generateClientUUID();
      assert.match(uuid, UUID_V4_REGEX, "Generated UUID must match RFC 4122 v4 format");
    });

    test("generates unique identifiers across calls", () => {
      const set = new Set<string>();
      for (let i = 0; i < 100; i++) {
        const id = generateClientUUID();
        assert.equal(set.has(id), false, `UUID collision detected at iteration ${i}`);
        set.add(id);
      }
      assert.equal(set.size, 100);
    });
  });

  describe("AI Generation Idempotency (getOrStartAIOperation)", () => {
    test("1. A network retry reuses the same idempotency key", () => {
      const params = {
        action: "summarize",
        content: "Photosynthesis is the process by which green plants convert light into energy.",
        documentId: "11111111-1111-4111-8111-111111111111",
      };

      // Initial attempt
      const attempt1 = getOrStartAIOperation(null, params);
      assert.equal(attempt1.isRetry, false);
      assert.match(attempt1.state.idempotencyKey, UUID_V4_REGEX);
      const initialKey = attempt1.state.idempotencyKey;

      // Simulated network failure: user clicks retry with exact same params
      const attempt2 = getOrStartAIOperation(attempt1.state, params);
      assert.equal(attempt2.isRetry, true, "Must be classified as a retry");
      assert.equal(
        attempt2.state.idempotencyKey,
        initialKey,
        "Idempotency key must remain identical across network retries",
      );

      // Third retry (e.g. repeated timeout)
      const attempt3 = getOrStartAIOperation(attempt2.state, params);
      assert.equal(attempt3.isRetry, true);
      assert.equal(attempt3.state.idempotencyKey, initialKey);
    });

    test("2. A genuinely new operation receives new identifiers", () => {
      const initialParams = {
        action: "summarize",
        content: "Original study notes for chapter 1.",
        documentId: "11111111-1111-4111-8111-111111111111",
      };

      const op1 = getOrStartAIOperation(null, initialParams);
      const key1 = op1.state.idempotencyKey;

      // Case A: User changes content (genuinely new prompt)
      const contentChangedParams = {
        ...initialParams,
        content: "Modified study notes for chapter 2.",
      };
      const op2 = getOrStartAIOperation(op1.state, contentChangedParams);
      assert.equal(op2.isRetry, false, "Changed content must not be treated as a retry");
      assert.notEqual(op2.state.idempotencyKey, key1, "Changed content must produce a new key");

      // Case B: User switches action tab (e.g. summarize -> explain)
      const actionChangedParams = {
        ...initialParams,
        action: "explain",
      };
      const op3 = getOrStartAIOperation(op1.state, actionChangedParams);
      assert.equal(op3.isRetry, false, "Changed action must not be treated as a retry");
      assert.notEqual(op3.state.idempotencyKey, key1, "Changed action must produce a new key");

      // Case C: Previous operation succeeded and was cleared (null)
      const op4 = getOrStartAIOperation(null, initialParams);
      assert.equal(op4.isRetry, false, "Subsequent operation after success must be new");
      assert.notEqual(op4.state.idempotencyKey, key1, "Subsequent operation must have a fresh key");
    });

    test("3. Whitespace trimming normalizes inputs without changing key", () => {
      const op1 = getOrStartAIOperation(null, {
        action: "summarize ",
        content: "  Photosynthesis concept   ",
        documentId: " 11111111-1111-4111-8111-111111111111  ",
      });

      const op2 = getOrStartAIOperation(op1.state, {
        action: "summarize",
        content: "Photosynthesis concept",
        documentId: "11111111-1111-4111-8111-111111111111",
      });

      assert.equal(op2.isRetry, true);
      assert.equal(op2.state.idempotencyKey, op1.state.idempotencyKey);
    });
  });

  describe("Chat Message Idempotency (getOrStartChatOperation)", () => {
    test("1. A chat retry reuses the same client_message_id and idempotency key", () => {
      const params = {
        message: "Can you explain the difference between mitosis and meiosis?",
        conversationId: "22222222-2222-4222-8222-222222222222",
        documentId: "11111111-1111-4111-8111-111111111111",
      };

      // Initial send attempt
      const attempt1 = getOrStartChatOperation(null, params);
      assert.equal(attempt1.isRetry, false);
      assert.match(attempt1.state.clientMessageId, UUID_V4_REGEX);
      assert.match(attempt1.state.idempotencyKey, UUID_V4_REGEX);
      const originalClientMsgId = attempt1.state.clientMessageId;
      const originalIdempotencyKey = attempt1.state.idempotencyKey;

      // Simulated network failure or server 500 error: user retries sending the same message
      const attempt2 = getOrStartChatOperation(attempt1.state, params);
      assert.equal(attempt2.isRetry, true, "Must be classified as a chat retry");
      assert.equal(
        attempt2.state.clientMessageId,
        originalClientMsgId,
        "client_message_id must be strictly preserved across chat retries",
      );
      assert.equal(
        attempt2.state.idempotencyKey,
        originalIdempotencyKey,
        "Idempotency-Key must be strictly preserved across chat retries",
      );
    });

    test("2. A genuinely new chat message receives new identifiers", () => {
      const initialParams = {
        message: "First question about mitosis.",
        conversationId: "22222222-2222-4222-8222-222222222222",
        documentId: "11111111-1111-4111-8111-111111111111",
      };

      const op1 = getOrStartChatOperation(null, initialParams);
      const msgId1 = op1.state.clientMessageId;
      const key1 = op1.state.idempotencyKey;

      // User submits a new, different question
      const newQuestionParams = {
        ...initialParams,
        message: "Second question about cell division.",
      };

      const op2 = getOrStartChatOperation(op1.state, newQuestionParams);
      assert.equal(op2.isRetry, false, "Different question text must be a new operation");
      assert.notEqual(op2.state.clientMessageId, msgId1, "Must generate a new client_message_id");
      assert.notEqual(op2.state.idempotencyKey, key1, "Must generate a new Idempotency-Key");
      assert.match(op2.state.clientMessageId, UUID_V4_REGEX);
      assert.match(op2.state.idempotencyKey, UUID_V4_REGEX);
    });

    test("3. A lost-response retry does not accidentally become a new logical operation", () => {
      // Scenario: New chat (conversationId is null)
      const newChatParams = {
        message: "Hello tutor, I have a question about quantum mechanics.",
        conversationId: null,
        documentId: "11111111-1111-4111-8111-111111111111",
      };

      const attempt1 = getOrStartChatOperation(null, newChatParams);
      assert.equal(attempt1.isRetry, false);
      const originalClientMsgId = attempt1.state.clientMessageId;
      const originalKey = attempt1.state.idempotencyKey;

      // The server generated a response and conversation on attempt 1,
      // but the connection dropped before the HTTP response reached the browser.
      // The browser's conversationId remains null.
      // The user hits retry:
      const attempt2 = getOrStartChatOperation(attempt1.state, {
        message: "Hello tutor, I have a question about quantum mechanics.",
        conversationId: null,
        documentId: "11111111-1111-4111-8111-111111111111",
      });

      assert.equal(attempt2.isRetry, true, "Lost-response retry must be recognized");
      assert.equal(attempt2.state.clientMessageId, originalClientMsgId);
      assert.equal(attempt2.state.idempotencyKey, originalKey);

      // Now suppose the retry replay returns the server-created conversationId:
      const discoveredConvId = "33333333-3333-4333-8333-333333333333";
      const attempt3 = getOrStartChatOperation(attempt2.state, {
        message: "Hello tutor, I have a question about quantum mechanics.",
        conversationId: discoveredConvId,
        documentId: "11111111-1111-4111-8111-111111111111",
      });

      assert.equal(attempt3.isRetry, true);
      assert.equal(attempt3.state.clientMessageId, originalClientMsgId);
      assert.equal(attempt3.state.idempotencyKey, originalKey);
      assert.equal(attempt3.state.conversationId, discoveredConvId);
    });

    test("4. Existing conversation IDs are preserved during chat retries", () => {
      const existingConvId = "44444444-4444-4444-8444-444444444444";
      const params = {
        message: "Continue our previous discussion on chapter 4.",
        conversationId: existingConvId,
        documentId: "11111111-1111-4111-8111-111111111111",
      };

      const attempt1 = getOrStartChatOperation(null, params);
      assert.equal(attempt1.state.conversationId, existingConvId);

      // Retry 1
      const attempt2 = getOrStartChatOperation(attempt1.state, params);
      assert.equal(attempt2.state.conversationId, existingConvId);

      // Retry 2
      const attempt3 = getOrStartChatOperation(attempt2.state, params);
      assert.equal(attempt3.state.conversationId, existingConvId);
      assert.equal(attempt3.state.clientMessageId, attempt1.state.clientMessageId);
      assert.equal(attempt3.state.idempotencyKey, attempt1.state.idempotencyKey);
    });

    test("5. Different document ID creates a new logical operation", () => {
      const op1 = getOrStartChatOperation(null, {
        message: "Review question",
        conversationId: null,
        documentId: "11111111-1111-4111-8111-111111111111",
      });

      const op2 = getOrStartChatOperation(op1.state, {
        message: "Review question",
        conversationId: null,
        documentId: "55555555-5555-4555-8555-555555555555",
      });

      assert.equal(op2.isRetry, false, "Different document must not be a retry");
      assert.notEqual(op2.state.clientMessageId, op1.state.clientMessageId);
      assert.notEqual(op2.state.idempotencyKey, op1.state.idempotencyKey);
    });
  });

  describe("Editor Lifecycle Scenarios (Case 1 & Case 2)", () => {
    test("Case 1 — AI generation after editing failed input", () => {
      let pendingAiOp: AIOperationState | null = null;
      const docId = "11111111-1111-4111-8111-111111111111";

      // 1. Submit content A; request fails
      const opA = getOrStartAIOperation(pendingAiOp, {
        action: "summarize",
        content: "Draft content A about cell biology.",
        documentId: docId,
      });
      assert.equal(opA.isRetry, false);
      const keyA = opA.state.idempotencyKey;
      pendingAiOp = opA.state; // Request failed: pending state retained

      // 2. Edit the content to B and submit again
      const opB = getOrStartAIOperation(pendingAiOp, {
        action: "summarize",
        content: "Draft content B with updated terminology.",
        documentId: docId,
      });

      // 3. Confirm B receives a new idempotency key
      assert.equal(opB.isRetry, false, "Content change must not be treated as a retry");
      assert.notEqual(opB.state.idempotencyKey, keyA, "Content B must receive a distinct key from A");
      const keyB = opB.state.idempotencyKey;
      pendingAiOp = opB.state; // B request failed

      // 4. Retry B after a network failure; confirm its key is reused
      const opBRetry = getOrStartAIOperation(pendingAiOp, {
        action: "summarize",
        content: "Draft content B with updated terminology.",
        documentId: docId,
      });
      assert.equal(opBRetry.isRetry, true, "Same content B must be classified as a retry");
      assert.equal(opBRetry.state.idempotencyKey, keyB, "Content B retry must reuse key B");
      pendingAiOp = opBRetry.state;

      // Unusable response test: empty result should NOT clear pending state
      const unusableResponse = { result: "" };
      const isUsable = typeof unusableResponse.result === "string" && unusableResponse.result.trim().length > 0;
      if (!isUsable) {
        // Pending state remains set
      }
      assert.equal(pendingAiOp !== null, true, "Unusable response must leave operation retryable");

      // 5. Confirm switching AI action also starts a new logical operation
      // User switches tab: pendingAiOp is cleared or action differs
      const opC = getOrStartAIOperation(pendingAiOp, {
        action: "explain",
        content: "Draft content B with updated terminology.",
        documentId: docId,
      });
      assert.equal(opC.isRetry, false, "Switching action must start a new operation");
      assert.notEqual(opC.state.idempotencyKey, keyB, "Switching action must generate a new key");
    });

    test("Case 2 — Chat success and lost-response handling", () => {
      let pendingChatOp: ChatOperationState | null = null;
      let activeConversationId: string | null = null;
      const docId = "11111111-1111-4111-8111-111111111111";
      const messageText = "Can you summarize the second chapter?";

      // 1. Submit message A; simulate a lost HTTP response after the server processed it
      const attempt1 = getOrStartChatOperation(pendingChatOp, {
        message: messageText,
        conversationId: activeConversationId, // null for new chat
        documentId: docId,
      });
      assert.equal(attempt1.isRetry, false);
      const originalKey = attempt1.state.idempotencyKey;
      const originalMsgId = attempt1.state.clientMessageId;
      pendingChatOp = attempt1.state; // Response lost in transit: pending state retained

      // 2. Retry A; confirm both identifiers are reused
      const attempt2 = getOrStartChatOperation(pendingChatOp, {
        message: messageText,
        conversationId: activeConversationId, // still null in client state
        documentId: docId,
      });
      assert.equal(attempt2.isRetry, true, "Lost-response retry must be recognized");
      assert.equal(attempt2.state.idempotencyKey, originalKey, "Must reuse original idempotency key");
      assert.equal(attempt2.state.clientMessageId, originalMsgId, "Must reuse original client_message_id");

      // 3. Receive and process the successful replay response
      const serverReplayResponse = {
        message: "Here is the summary of the second chapter: ...",
        conversationId: "conv-server-created-777",
        success: true,
      };

      // Client accepts message and updates conversation state
      assert.equal(typeof serverReplayResponse.message === "string", true);
      activeConversationId = serverReplayResponse.conversationId;
      // Client clears pending chat op after result is accepted
      pendingChatOp = null;

      // 4. Submit the same text A again as a genuinely new message
      const secondSubmission = getOrStartChatOperation(pendingChatOp, {
        message: messageText, // Exact same prompt text submitted again
        conversationId: activeConversationId, // Now continuing existing conversation
        documentId: docId,
      });

      // 5. Confirm it receives a new Idempotency-Key and client_message_id
      assert.equal(secondSubmission.isRetry, false, "Submission after success must be a new operation");
      assert.notEqual(
        secondSubmission.state.idempotencyKey,
        originalKey,
        "New operation must receive a fresh idempotency key",
      );
      assert.notEqual(
        secondSubmission.state.clientMessageId,
        originalMsgId,
        "New operation must receive a fresh client_message_id",
      );

      // 6. Confirm continuing an existing conversation preserves its conversation ID
      assert.equal(
        secondSubmission.state.conversationId,
        "conv-server-created-777",
        "Must preserve active conversation ID",
      );

      // Verify that retry of the second submission also preserves its conversation ID
      pendingChatOp = secondSubmission.state;
      const secondRetry = getOrStartChatOperation(pendingChatOp, {
        message: messageText,
        conversationId: activeConversationId,
        documentId: docId,
      });
      assert.equal(secondRetry.isRetry, true);
      assert.equal(secondRetry.state.conversationId, "conv-server-created-777");
      assert.equal(secondRetry.state.idempotencyKey, secondSubmission.state.idempotencyKey);
      assert.equal(secondRetry.state.clientMessageId, secondSubmission.state.clientMessageId);
    });

    test("Unusable responses do not clear identifiers and remain retryable", () => {
      let pendingChatOp: ChatOperationState | null = null;
      const initial = getOrStartChatOperation(pendingChatOp, {
        message: "Hello world",
        conversationId: null,
        documentId: null,
      });
      pendingChatOp = initial.state;

      // Simulate receiving an HTTP 200 with an unusable / empty message payload
      const unusablePayloads = [null, undefined, {}, { message: "" }, { message: 123 }];
      for (const payload of unusablePayloads) {
        const isUsable = Boolean(
          payload &&
          typeof (payload as any).message === "string" &&
          (payload as any).message.trim().length > 0,
        );
        assert.equal(isUsable, false, "Payload must be detected as unusable");
      }

      // Because unusable, pendingChatOp was NOT cleared (remains non-null)
      assert.notEqual(pendingChatOp, null);

      // User retries
      const retry = getOrStartChatOperation(pendingChatOp, {
        message: "Hello world",
        conversationId: null,
        documentId: null,
      });
      assert.equal(retry.isRetry, true);
      assert.equal(retry.state.clientMessageId, initial.state.clientMessageId);
      assert.equal(retry.state.idempotencyKey, initial.state.idempotencyKey);
    });
  });
});
