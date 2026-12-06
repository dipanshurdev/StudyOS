export const DISPLAY_NAME_MIN_LENGTH = 2;
export const DISPLAY_NAME_MAX_LENGTH = 60;

export type ValidationResult =
  | { valid: true; value: string }
  | { valid: false; error: string };

/**
 * Validates and normalizes a user's display name for profile updates.
 */
export function validateDisplayName(raw: unknown): ValidationResult {
  if (typeof raw !== "string") {
    return { valid: false, error: "Display name must be a text string." };
  }

  // Collapse consecutive internal whitespace and strip leading/trailing spaces.
  const normalized = raw.replace(/\s+/g, " ").trim();

  if (!normalized) {
    return { valid: false, error: "Display name cannot be empty." };
  }

  if (normalized.length < DISPLAY_NAME_MIN_LENGTH) {
    return {
      valid: false,
      error: `Display name must be at least ${DISPLAY_NAME_MIN_LENGTH} characters.`,
    };
  }

  if (normalized.length > DISPLAY_NAME_MAX_LENGTH) {
    return {
      valid: false,
      error: `Display name must be ${DISPLAY_NAME_MAX_LENGTH} characters or fewer.`,
    };
  }

  // Reject ASCII control characters.
  if (/[\u0000-\u001F\u007F]/.test(normalized)) {
    return {
      valid: false,
      error: "Display name contains invalid control characters.",
    };
  }

  return { valid: true, value: normalized };
}

/**
 * Returns safe HTTP(S) avatar URL if valid, or null so components fall back cleanly to initials.
 */
export function getSafeAvatarUrl(url?: string | null): string | null {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Computes up to 2 uppercase initials from a display name or email.
 */
export function getUserInitials(name?: string | null, email?: string | null): string {
  const source = name?.trim() || email?.split("@")[0]?.trim() || "U";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

/**
 * Formats an auth provider identifier into a human-readable label.
 */
export function formatAuthProvider(provider?: string | null): string {
  if (!provider) return "Email & Password";
  const normalized = provider.trim().toLowerCase();
  if (normalized === "google") return "Google OAuth";
  if (normalized === "github") return "GitHub OAuth";
  if (normalized === "email") return "Email";
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}
