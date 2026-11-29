import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  canonicalStringify,
  hashRequestPayload,
  isValidIdempotencyKey,
  generateIdempotencyKey,
  extractIdempotencyKey,
  buildCanonicalPayload,
} from "../lib/idempotency";

describe("Track 4C: Idempotency Helpers (lib/idempotency.ts)", () => {
  describe("canonicalStringify", () => {
    test("serializes primitive types consistently", () => {
      assert.equal(canonicalStringify(null), "null");
      assert.equal(canonicalStringify(undefined), "null");
      assert.equal(canonicalStringify(true), "true");
      assert.equal(canonicalStringify(false), "false");
      assert.equal(canonicalStringify(42), "42");
      assert.equal(canonicalStringify(-3.14), "-3.14");
      assert.equal(canonicalStringify("hello world"), '"hello world"');
      assert.equal(canonicalStringify(NaN), "null");
      assert.equal(canonicalStringify(Infinity), "null");
    });

    test("sorts object keys lexicographically regardless of definition order", () => {
      const obj1 = { z: 1, a: 2, m: 3 };
      const obj2 = { a: 2, m: 3, z: 1 };
      const obj3 = { m: 3, z: 1, a: 2 };

      const serialized1 = canonicalStringify(obj1);
      const serialized2 = canonicalStringify(obj2);
      const serialized3 = canonicalStringify(obj3);

      assert.equal(serialized1, '{"a":2,"m":3,"z":1}');
      assert.equal(serialized1, serialized2);
      assert.equal(serialized2, serialized3);
    });

    test("sorts nested object keys recursively", () => {
      const nested1 = {
        outerB: { innerZ: "valZ", innerA: "valA" },
        outerA: [1, { k2: "v2", k1: "v1" }],
      };
      const nested2 = {
        outerA: [1, { k1: "v1", k2: "v2" }],
        outerB: { innerA: "valA", innerZ: "valZ" },
      };

      const res1 = canonicalStringify(nested1);
      const res2 = canonicalStringify(nested2);

      assert.equal(
        res1,
        '{"outerA":[1,{"k1":"v1","k2":"v2"}],"outerB":{"innerA":"valA","innerZ":"valZ"}}',
      );
      assert.equal(res1, res2);
    });

    test("omits undefined properties from objects and serializes undefined in arrays as null", () => {
      const obj = { a: 1, b: undefined, c: "test" };
      assert.equal(canonicalStringify(obj), '{"a":1,"c":"test"}');

      const arr = [1, undefined, "test"];
      assert.equal(canonicalStringify(arr), '[1,null,"test"]');
    });

    test("serializes Date objects to ISO 8601 strings", () => {
      const date = new Date("2026-11-28T12:00:00.000Z");
      assert.equal(canonicalStringify({ timestamp: date }), '{"timestamp":"2026-11-28T12:00:00.000Z"}');
    });

    test("throws TypeError on cyclic references", () => {
      const cyclic: any = { a: 1 };
      cyclic.self = cyclic;

      assert.throws(() => canonicalStringify(cyclic), {
        name: "TypeError",
        message: /cyclic/,
      });
    });
  });

  describe("hashRequestPayload", () => {
    test("generates identical SHA-256 for objects with different key orderings", () => {
      const payload1 = { action: "chat", message: "Hello", documentId: "123" };
      const payload2 = { documentId: "123", action: "chat", message: "Hello" };
      const payload3 = { message: "Hello", documentId: "123", action: "chat" };

      const hash1 = hashRequestPayload(payload1);
      const hash2 = hashRequestPayload(payload2);
      const hash3 = hashRequestPayload(payload3);

      assert.equal(typeof hash1, "string");
      assert.equal(hash1.length, 64); // SHA-256 hex string length
      assert.equal(hash1, hash2);
      assert.equal(hash2, hash3);
    });

    test("generates different SHA-256 when payload content differs", () => {
      const hashA = hashRequestPayload({ action: "chat", message: "Hello" });
      const hashB = hashRequestPayload({ action: "chat", message: "Goodbye" });
      const hashC = hashRequestPayload({ action: "summarize", message: "Hello" });

      assert.notEqual(hashA, hashB);
      assert.notEqual(hashA, hashC);
      assert.notEqual(hashB, hashC);
    });
  });

  describe("buildCanonicalPayload", () => {
    test("normalizes action and trims input strings", () => {
      const input = {
        action: "  CHAT  ",
        message: "  Explain SM-2 algorithm  ",
        documentId: "  11111111-1111-4111-8111-111111111111  ",
        conversationId: " 22222222-2222-4222-8222-222222222222 ",
        clientMessageId: " 33333333-3333-4333-8333-333333333333 ",
      };

      const payload = buildCanonicalPayload(input);

      assert.deepEqual(payload, {
        action: "chat",
        message: "Explain SM-2 algorithm",
        documentId: "11111111-1111-4111-8111-111111111111",
        conversationId: "22222222-2222-4222-8222-222222222222",
        clientMessageId: "33333333-3333-4333-8333-333333333333",
      });
    });

    test("excludes idempotencyKey from hash payload", () => {
      const input = {
        action: "summarize",
        content: "document content",
        idempotencyKey: "custom-idempotency-key",
      };

      const payload = buildCanonicalPayload(input);
      assert.equal("idempotencyKey" in payload, false);
      assert.equal(payload.action, "summarize");
      assert.equal(payload.content, "document content");
    });
  });

  describe("isValidIdempotencyKey", () => {
    test("accepts valid UUIDs and alphanumeric keys", () => {
      assert.equal(isValidIdempotencyKey("123e4567-e89b-12d3-a456-426614174000"), true);
      assert.equal(isValidIdempotencyKey("user_req_2026-11-28:action-01"), true);
      assert.equal(isValidIdempotencyKey("simple-key"), true);
      assert.equal(isValidIdempotencyKey("KEY_123.test"), true);
    });

    test("rejects invalid, empty, or malicious keys", () => {
      assert.equal(isValidIdempotencyKey(""), false);
      assert.equal(isValidIdempotencyKey("   "), false);
      assert.equal(isValidIdempotencyKey(null), false);
      assert.equal(isValidIdempotencyKey(undefined), false);
      assert.equal(isValidIdempotencyKey(123), false);
      assert.equal(isValidIdempotencyKey({}), false);
      assert.equal(isValidIdempotencyKey("key with spaces"), false);
      assert.equal(isValidIdempotencyKey("key<script>"), false);
      assert.equal(isValidIdempotencyKey("a".repeat(256)), false); // max 255
    });
  });

  describe("generateIdempotencyKey", () => {
    test("generates valid UUID v4 strings", () => {
      const key1 = generateIdempotencyKey();
      const key2 = generateIdempotencyKey();

      assert.equal(typeof key1, "string");
      assert.equal(isValidIdempotencyKey(key1), true);
      assert.equal(isValidIdempotencyKey(key2), true);
      assert.notEqual(key1, key2);
      assert.match(
        key1,
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });
  });

  describe("extractIdempotencyKey", () => {
    test("extracts from standard Headers instance", () => {
      const h1 = new Headers();
      h1.set("Idempotency-Key", "custom-header-key-1");
      assert.equal(extractIdempotencyKey(h1), "custom-header-key-1");

      const h2 = new Headers();
      h2.set("x-idempotency-key", "custom-x-header-key");
      assert.equal(extractIdempotencyKey(h2), "custom-x-header-key");
    });

    test("extracts from dictionary object case-insensitively", () => {
      const headers = {
        "IDEMPOTENCY-KEY": "dict-key-123",
        "content-type": "application/json",
      };
      assert.equal(extractIdempotencyKey(headers), "dict-key-123");
    });

    test("returns null when key is missing or invalid", () => {
      assert.equal(extractIdempotencyKey(new Headers()), null);
      assert.equal(extractIdempotencyKey({}), null);
      assert.equal(extractIdempotencyKey({ "idempotency-key": "invalid key with spaces" }), null);
    });
  });
});
