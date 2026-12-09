export const CANONICAL_APP_URL = "https://www.studyos.cv";

const LEGACY_REDIRECT_HOSTS = new Set([
  "studyos-ai.vercel.app",
  "studyos-ai.netlify.app",
  "studyos.app",
]);

function isLocalHostname(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1";
}

function normalizeConfiguredAppUrl(rawUrl?: string | null): string | null {
  const trimmed = rawUrl?.trim().replace(/\/$/, "");
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname === "studyos.cv") {
      return CANONICAL_APP_URL;
    }
    if (LEGACY_REDIRECT_HOSTS.has(parsed.hostname)) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Resolves the browser origin used for Supabase OAuth/email `redirectTo`.
 * Keeps PKCE `code_verifier` cookies and the callback on the exact same origin
 * (`localhost` locally, `https://www.studyos.cv` in production).
 */
export function resolveOAuthRedirectOrigin(
  currentOrigin?: string | null,
  configuredAppUrl?: string | null,
): string {
  if (currentOrigin) {
    try {
      const parsed = new URL(currentOrigin);
      if (isLocalHostname(parsed.hostname)) {
        return parsed.origin;
      }
      if (
        parsed.hostname === "www.studyos.cv" ||
        parsed.hostname === "studyos.cv"
      ) {
        return CANONICAL_APP_URL;
      }
    } catch {
      // Fall through to configured/canonical URL
    }
  }

  return normalizeConfiguredAppUrl(configuredAppUrl) ?? CANONICAL_APP_URL;
}

/**
 * Resolves the canonical base URL for post-callback redirects (`/dashboard` and
 * `/login?error=auth`) inside `/auth/callback`.
 */
export function resolveAuthCallbackBaseUrl(
  requestUrl: URL,
  configuredAppUrl?: string | null,
): string {
  if (isLocalHostname(requestUrl.hostname)) {
    return requestUrl.origin;
  }

  if (
    requestUrl.hostname === "www.studyos.cv" ||
    requestUrl.hostname === "studyos.cv"
  ) {
    return CANONICAL_APP_URL;
  }

  return normalizeConfiguredAppUrl(configuredAppUrl) ?? CANONICAL_APP_URL;
}

/**
 * Returns the canonical app base URL for server links and redirects.
 *
 * Priority:
 * 1. NEXT_PUBLIC_APP_URL (explicit production URL, normalized away from legacy/apex hosts)
 * 2. VERCEL_URL (set automatically on Vercel)
 * 3. x-forwarded-host from request (when behind proxy)
 * 4. Fallback for local dev or canonical production URL
 */
export function getAppUrl(request?: Request): string {
  const explicit = normalizeConfiguredAppUrl(process.env.NEXT_PUBLIC_APP_URL);
  if (explicit) {
    return explicit;
  }

  const vercelUrl = process.env.VERCEL_URL;
  if (vercelUrl && !LEGACY_REDIRECT_HOSTS.has(vercelUrl)) {
    return `https://${vercelUrl}`;
  }

  if (request) {
    const forwardedHost = request.headers.get("x-forwarded-host");
    if (forwardedHost) {
      const proto = request.headers.get("x-forwarded-proto") ?? "https";
      return `${proto}://${forwardedHost}`;
    }
  }

  if (process.env.NODE_ENV === "development") {
    return process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  }

  return CANONICAL_APP_URL;
}
