import { test, describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import {
  CANONICAL_APP_URL,
  resolveAuthCallbackBaseUrl,
  resolveOAuthRedirectOrigin,
} from "../lib/app-url";

describe("OAuth Redirect & Auth Callback Origin Resolution", () => {
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const originalSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalSupabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const originalSsrCache = require.cache[require.resolve("@supabase/ssr")];
  const originalDbCache = require.cache[require.resolve("../lib/db")];

  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key";
  });

  afterEach(() => {
    if (originalAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;

    if (originalSupabaseUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = originalSupabaseUrl;

    if (originalSupabaseAnonKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = originalSupabaseAnonKey;

    const ssrPath = require.resolve("@supabase/ssr");
    if (originalSsrCache) require.cache[ssrPath] = originalSsrCache;
    else delete require.cache[ssrPath];

    const dbPath = require.resolve("../lib/db");
    if (originalDbCache) require.cache[dbPath] = originalDbCache;
    else delete require.cache[dbPath];

    const routePath = require.resolve("../app/auth/callback/route");
    delete require.cache[routePath];
  });

  test("resolveOAuthRedirectOrigin preserves canonical www.studyos.cv and localhost origins", () => {
    assert.equal(
      resolveOAuthRedirectOrigin("https://www.studyos.cv", undefined),
      CANONICAL_APP_URL
    );
    assert.equal(
      resolveOAuthRedirectOrigin("https://www.studyos.cv", "https://studyos-ai.vercel.app"),
      CANONICAL_APP_URL
    );
    assert.equal(
      resolveOAuthRedirectOrigin("https://www.studyos.cv", "https://studyos.cv"),
      CANONICAL_APP_URL
    );
    assert.equal(
      resolveOAuthRedirectOrigin("https://studyos.cv", undefined),
      CANONICAL_APP_URL
    );
    assert.equal(
      resolveOAuthRedirectOrigin("https://studyos-preview.vercel.app", "https://studyos-ai.vercel.app"),
      CANONICAL_APP_URL
    );
    assert.equal(
      resolveOAuthRedirectOrigin("http://localhost:3000", "https://www.studyos.cv"),
      "http://localhost:3000"
    );
  });

  test("resolveAuthCallbackBaseUrl never falls back to legacy studyos-ai.vercel.app or netlify", () => {
    assert.equal(
      resolveAuthCallbackBaseUrl(
        new URL("https://www.studyos.cv/auth/callback?code=abc"),
        undefined
      ),
      CANONICAL_APP_URL
    );
    assert.equal(
      resolveAuthCallbackBaseUrl(
        new URL("https://studyos-ai.vercel.app/auth/callback?code=abc"),
        undefined
      ),
      CANONICAL_APP_URL
    );
    assert.equal(
      resolveAuthCallbackBaseUrl(
        new URL("https://studyos-ai.vercel.app/auth/callback?code=abc"),
        "https://studyos-ai.vercel.app"
      ),
      CANONICAL_APP_URL
    );
    assert.equal(
      resolveAuthCallbackBaseUrl(
        new URL("https://studyos.cv/auth/callback?code=abc"),
        "https://studyos.cv"
      ),
      CANONICAL_APP_URL
    );
    assert.equal(
      resolveAuthCallbackBaseUrl(
        new URL("http://localhost:3000/auth/callback?code=abc"),
        "https://www.studyos.cv"
      ),
      "http://localhost:3000"
    );
  });

  function loadCallbackWithExchange(exchangeResult: { error: any; data: any }) {
    const ssrPath = require.resolve("@supabase/ssr");
    require.cache[ssrPath] = {
      id: ssrPath,
      filename: ssrPath,
      loaded: true,
      exports: {
        createServerClient: () => ({
          auth: {
            exchangeCodeForSession: async () => exchangeResult,
          },
        }),
      },
    } as any;

    const dbPath = require.resolve("../lib/db");
    require.cache[dbPath] = {
      id: dbPath,
      filename: dbPath,
      loaded: true,
      exports: {
        getOrCreateUser: async () => ({ id: "user-1" }),
      },
    } as any;

    const routePath = require.resolve("../app/auth/callback/route");
    delete require.cache[routePath];
    return require(routePath).GET as (req: NextRequest) => Promise<Response>;
  }

  test("GET /auth/callback redirects failed session exchange to canonical www.studyos.cv/login?error=auth", async () => {
    const GET = loadCallbackWithExchange({
      error: { message: "PKCE code verifier not found in storage" },
      data: { user: null },
    });

    const req = new NextRequest("https://www.studyos.cv/auth/callback?code=bad-code");
    const res = await GET(req);
    assert.equal(res.status, 307);
    assert.equal(res.headers.get("location"), "https://www.studyos.cv/login?error=auth");

    const legacyReq = new NextRequest("https://studyos-ai.vercel.app/auth/callback?code=bad-code");
    const legacyRes = await GET(legacyReq);
    assert.equal(legacyRes.status, 307);
    assert.equal(
      legacyRes.headers.get("location"),
      "https://www.studyos.cv/login?error=auth"
    );
  });

  test("GET /auth/callback redirects successful exchange to canonical /dashboard and blocks protocol-relative next", async () => {
    const GET = loadCallbackWithExchange({
      error: null,
      data: {
        user: {
          id: "user-1",
          email: "student@example.com",
          user_metadata: { full_name: "Student" },
        },
      },
    });

    const req = new NextRequest(
      "https://www.studyos.cv/auth/callback?code=valid-code&next=//evil.com"
    );
    const res = await GET(req);
    assert.equal(res.status, 307);
    assert.equal(res.headers.get("location"), "https://www.studyos.cv/dashboard");
  });

  test("GET /auth/callback redirects missing code to canonical /login?error=no_code", async () => {
    const GET = loadCallbackWithExchange({ error: null, data: { user: null } });

    const req = new NextRequest("https://www.studyos.cv/auth/callback");
    const res = await GET(req);
    assert.equal(res.status, 307);
    assert.equal(res.headers.get("location"), "https://www.studyos.cv/login?error=no_code");
  });
});
