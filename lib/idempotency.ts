import { createHash, randomUUID } from "node:crypto";

/**
 * Validates that an idempotency key conforms to standard HTTP/API constraints.
 * Allows printable ASCII characters (letters, digits, hyphen, underscore, colon, dot),
 * non-empty and up to 255 characters.
 */
const IDEMPOTENCY_KEY_REGEX = /^[A-Za-z0-9_\-:.]{1,255}$/;

export function isValidIdempotencyKey(key: unknown): boolean {
  if (typeof key !== "string") return false;
  const trimmed = key.trim();
  return trimmed.length > 0 && trimmed.length <= 255 && IDEMPOTENCY_KEY_REGEX.test(trimmed);
}

/**
 * Generates a standard UUID v4 idempotency key.
 */
export function generateIdempotencyKey(): string {
  return randomUUID();
}

/**
 * Extracts and validates an idempotency key from incoming HTTP headers.
 * Checks "Idempotency-Key" and "X-Idempotency-Key" case-insensitively.
 * Returns the trimmed key if valid, or null if missing or malformed.
 */
export function extractIdempotencyKey(
  headers: Headers | Record<string, string | string[] | undefined>,
): string | null {
  let rawKey: string | string[] | undefined | null = null;

  if (headers instanceof Headers) {
    rawKey = headers.get("idempotency-key") || headers.get("x-idempotency-key");
  } else if (typeof headers === "object" && headers !== null) {
    for (const [k, v] of Object.entries(headers)) {
      const lower = k.toLowerCase();
      if (lower === "idempotency-key" || lower === "x-idempotency-key") {
        rawKey = v;
        break;
      }
    }
  }

  if (Array.isArray(rawKey)) {
    rawKey = rawKey[0];
  }

  if (typeof rawKey === "string" && isValidIdempotencyKey(rawKey)) {
    return rawKey.trim();
  }

  return null;
}

/**
 * Canonically serializes any JSON-compatible value to a deterministic string.
 *
 * Rules:
 * - Object keys are sorted lexicographically (Unicode code-point order).
 * - Undefined values, functions, and symbols are omitted from objects.
 * - In arrays, undefined/function/symbol values are serialized as `null`.
 * - Dates are converted to standard ISO 8601 strings.
 * - Non-finite numbers (NaN, Infinity) are serialized as `null`.
 * - Circular references throw a TypeError.
 */
export function canonicalStringify(value: unknown): string {
  const seen = new WeakSet<object>();

  function serialize(val: unknown): string {
    if (val === null || val === undefined) {
      return "null";
    }

    const type = typeof val;

    if (type === "boolean") {
      return val ? "true" : "false";
    }

    if (type === "number") {
      if (!Number.isFinite(val as number)) {
        return "null";
      }
      return String(val);
    }

    if (type === "string") {
      return JSON.stringify(val);
    }

    if (type === "bigint") {
      return (val as bigint).toString();
    }

    if (type === "object") {
      if (seen.has(val as object)) {
        throw new TypeError("Cannot canonically serialize cyclic structures");
      }
      seen.add(val as object);

      try {
        if (val instanceof Date) {
          return JSON.stringify(val.toISOString());
        }

        if (Array.isArray(val)) {
          const items = val.map((item) => {
            if (
              typeof item === "undefined" ||
              typeof item === "function" ||
              typeof item === "symbol"
            ) {
              return "null";
            }
            return serialize(item);
          });
          return `[${items.join(",")}]`;
        }

        // Plain object or dictionary
        const obj = val as Record<string, unknown>;
        const sortedKeys = Object.keys(obj).sort();
        const entries: string[] = [];

        for (const key of sortedKeys) {
          const propVal = obj[key];
          if (
            typeof propVal === "undefined" ||
            typeof propVal === "function" ||
            typeof propVal === "symbol"
          ) {
            continue;
          }
          entries.push(`${JSON.stringify(key)}:${serialize(propVal)}`);
        }

        return `{${entries.join(",")}}`;
      } finally {
        seen.delete(val as object);
      }
    }

    return "null";
  }

  return serialize(value);
}

/**
 * Generates a SHA-256 hex digest of the canonical JSON representation of the request payload.
 * Guarantee: Key-order agnostic. Equivalent payloads always generate the identical SHA-256 hash.
 */
export function hashRequestPayload(payload: unknown): string {
  const canonicalJson = canonicalStringify(payload);
  return createHash("sha256").update(canonicalJson, "utf8").digest("hex");
}

/**
 * Standard input fields used to construct a canonical AI request payload for hashing.
 */
export interface CanonicalPayloadInput {
  action: string;
  content?: string;
  message?: string;
  documentId?: string | null;
  conversationId?: string | null;
  clientMessageId?: string | null;
  [key: string]: unknown;
}

/**
 * Normalizes an AI request payload into a clean, canonical object suitable for hashing.
 * Strips volatile or transport-specific fields (e.g. lease duration, client timestamps).
 */
export function buildCanonicalPayload(input: CanonicalPayloadInput): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    action: input.action.trim().toLowerCase(),
  };

  if (input.content !== undefined) {
    payload.content = String(input.content).trim();
  }
  if (input.message !== undefined) {
    payload.message = String(input.message).trim();
  }
  if (input.documentId) {
    payload.documentId = String(input.documentId).trim();
  }
  if (input.conversationId) {
    payload.conversationId = String(input.conversationId).trim();
  }
  if (input.clientMessageId) {
    payload.clientMessageId = String(input.clientMessageId).trim();
  }

  // Include any extra domain-specific payload parameters
  const standardKeys = new Set([
    "action",
    "content",
    "message",
    "documentId",
    "conversationId",
    "clientMessageId",
    "idempotencyKey", // Excluded from payload hash (key is the reservation identifier)
  ]);

  for (const [key, value] of Object.entries(input)) {
    if (!standardKeys.has(key) && value !== undefined) {
      payload[key] = value;
    }
  }

  return payload;
}
