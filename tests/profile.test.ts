import test from "node:test";
import assert from "node:assert/strict";
import {
  DISPLAY_NAME_MAX_LENGTH,
  formatAuthProvider,
  getSafeAvatarUrl,
  getUserInitials,
  validateDisplayName,
} from "../lib/profile";

test("Profile validation: normalizes valid display names", () => {
  const res = validateDisplayName("   Alex   Rivera  ");
  assert.equal(res.valid, true);
  if (res.valid) {
    assert.equal(res.value, "Alex Rivera");
  }
});

test("Profile validation: rejects empty, too-short, too-long, and control chars", () => {
  assert.equal(validateDisplayName("").valid, false);
  assert.equal(validateDisplayName("   ").valid, false);
  assert.equal(validateDisplayName("A").valid, false);
  assert.equal(
    validateDisplayName("x".repeat(DISPLAY_NAME_MAX_LENGTH + 1)).valid,
    false
  );
  assert.equal(validateDisplayName("Alex\u0007Rivera").valid, false);
  assert.equal(validateDisplayName(123).valid, false);
});

test("Profile helpers: safe avatar URL sanitization", () => {
  assert.equal(
    getSafeAvatarUrl("https://lh3.googleusercontent.com/a/photo.jpg"),
    "https://lh3.googleusercontent.com/a/photo.jpg"
  );
  assert.equal(getSafeAvatarUrl("javascript:alert(1)"), null);
  assert.equal(getSafeAvatarUrl("data:image/png;base64,abc"), null);
  assert.equal(getSafeAvatarUrl("   "), null);
  assert.equal(getSafeAvatarUrl(null), null);
});

test("Profile helpers: initials and provider labels", () => {
  assert.equal(getUserInitials("Alex Rivera", "alex@stanford.edu"), "AR");
  assert.equal(getUserInitials("Ada", "ada@mit.edu"), "AD");
  assert.equal(getUserInitials("", "maria@edu.org"), "MA");
  assert.equal(formatAuthProvider("google"), "Google OAuth");
  assert.equal(formatAuthProvider("email"), "Email");
  assert.equal(formatAuthProvider(null), "Email & Password");
});
