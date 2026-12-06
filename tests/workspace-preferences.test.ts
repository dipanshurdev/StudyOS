import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_RECENT_DOCUMENTS,
  getDefaultWorkspacePreferences,
  getWorkspacePrefsStorageKey,
  sanitizeWorkspacePreferences,
  applyRecordRecentDocument,
  applyRemoveRecentDocument,
  applyToggleFavoriteDocument,
  applyTogglePinnedTool,
  applySetSectionExpanded,
  applyPruneMissingDocuments,
  applyRemoveDocumentEverywhere,
  applyClearRecentDocuments,
  formatRelativeOpenedTime,
  loadWorkspacePreferences,
  saveWorkspacePreferences,
  recordRecentDocument,
  toggleFavoriteDocument,
  type StorageLike,
} from "../lib/workspace-preferences";
import { AI_ACTIONS, DEFAULT_PINNED_TOOLS } from "../lib/ai-tools";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

test("Workspace Preferences: defaults & user-scoped isolation", () => {
  const defaults = getDefaultWorkspacePreferences();
  assert.equal(defaults.sidebarCollapsed, false);
  assert.deepEqual(defaults.pinnedTools, DEFAULT_PINNED_TOOLS);
  assert.deepEqual(defaults.favoriteDocIds, []);
  assert.deepEqual(defaults.recentDocs, []);
  assert.equal(defaults.sections.workspace, true);
  assert.equal(defaults.sections.recent, true);
  assert.equal(defaults.sections.favorites, true);
  assert.equal(defaults.sections.tools, true);
  assert.equal(defaults.sections.documents, true);

  assert.equal(
    getWorkspacePrefsStorageKey("user-a"),
    "studyos:workspace:v1:user-a"
  );
  assert.equal(
    getWorkspacePrefsStorageKey("user-b"),
    "studyos:workspace:v1:user-b"
  );

  const storage = createMemoryStorage();
  toggleFavoriteDocument("user-a", "doc-secret-a", storage);
  recordRecentDocument("user-a", "doc-secret-a", 1000, storage);

  const userAPrefs = loadWorkspacePreferences("user-a", storage);
  const userBPrefs = loadWorkspacePreferences("user-b", storage);

  assert.deepEqual(userAPrefs.favoriteDocIds, ["doc-secret-a"]);
  assert.equal(userAPrefs.recentDocs.length, 1);
  assert.deepEqual(userBPrefs.favoriteDocIds, []);
  assert.deepEqual(userBPrefs.recentDocs, []);
});

test("Recent Documents: tracks opens, prevents duplicates, caps limit, and removes individual entries", () => {
  let prefs = getDefaultWorkspacePreferences();

  // Record 1st open
  let res = applyRecordRecentDocument(prefs, "doc-1", 10_000);
  assert.equal(res.changed, true);
  prefs = res.next;

  // Duplicate open within dedupe window (< 2000ms) is ignored
  res = applyRecordRecentDocument(prefs, "doc-1", 11_000);
  assert.equal(res.changed, false);

  // Open docs 2..6
  for (let i = 2; i <= 6; i++) {
    res = applyRecordRecentDocument(prefs, `doc-${i}`, 10_000 + i * 5000);
    assert.equal(res.changed, true);
    prefs = res.next;
  }

  // Cap enforced at MAX_RECENT_DOCUMENTS (5), newest first, doc-1 evicted
  assert.equal(prefs.recentDocs.length, MAX_RECENT_DOCUMENTS);
  assert.deepEqual(
    prefs.recentDocs.map((d) => d.id),
    ["doc-6", "doc-5", "doc-4", "doc-3", "doc-2"]
  );

  // Revisit doc-3 moves it to top without creating duplicate
  res = applyRecordRecentDocument(prefs, "doc-3", 99_000);
  assert.equal(res.changed, true);
  prefs = res.next;
  assert.deepEqual(
    prefs.recentDocs.map((d) => d.id),
    ["doc-3", "doc-6", "doc-5", "doc-4", "doc-2"]
  );

  // Remove individual entry
  res = applyRemoveRecentDocument(prefs, "doc-5");
  assert.equal(res.changed, true);
  prefs = res.next;
  assert.deepEqual(
    prefs.recentDocs.map((d) => d.id),
    ["doc-3", "doc-6", "doc-4", "doc-2"]
  );

  // Removing non-existent entry is no-op
  res = applyRemoveRecentDocument(prefs, "doc-does-not-exist");
  assert.equal(res.changed, false);
});

test("Recent Documents: relative timestamp formatting", () => {
  const base = 1_700_000_000_000;
  assert.equal(formatRelativeOpenedTime(base - 20_000, base), "Just now");
  assert.equal(formatRelativeOpenedTime(base - 5 * 60_000, base), "5m ago");
  assert.equal(formatRelativeOpenedTime(base - 3 * 3_600_000, base), "3h ago");
  assert.equal(
    formatRelativeOpenedTime(base - 25 * 3_600_000, base),
    "Yesterday"
  );
  assert.equal(
    formatRelativeOpenedTime(base - 4 * 24 * 3_600_000, base),
    "4d ago"
  );
});

test("Favorites: toggle star/unstar and persistence across reloads", () => {
  const storage = createMemoryStorage();
  const t1 = toggleFavoriteDocument("user-1", "doc-alpha", storage);
  assert.equal(t1.isFavorite, true);
  assert.deepEqual(t1.prefs.favoriteDocIds, ["doc-alpha"]);

  const t2 = toggleFavoriteDocument("user-1", "doc-beta", storage);
  assert.equal(t2.isFavorite, true);
  assert.deepEqual(t2.prefs.favoriteDocIds, ["doc-beta", "doc-alpha"]);

  // Reload from storage
  const reloaded = loadWorkspacePreferences("user-1", storage);
  assert.deepEqual(reloaded.favoriteDocIds, ["doc-beta", "doc-alpha"]);

  // Unstar doc-alpha
  const t3 = toggleFavoriteDocument("user-1", "doc-alpha", storage);
  assert.equal(t3.isFavorite, false);
  assert.deepEqual(t3.prefs.favoriteDocIds, ["doc-beta"]);
});

test("Pinned AI Tools: covers all 6 tools, pins/unpins, rejects invalid actions", () => {
  assert.equal(AI_ACTIONS.length, 6);
  let prefs = getDefaultWorkspacePreferences();
  assert.deepEqual(prefs.pinnedTools, ["summarize", "flashcards", "chat"]);

  // Pin mindmap
  let res = applyTogglePinnedTool(prefs, "mindmap");
  assert.equal(res.isPinned, true);
  prefs = res.next;
  assert.ok(prefs.pinnedTools.includes("mindmap"));

  // Unpin flashcards
  res = applyTogglePinnedTool(prefs, "flashcards");
  assert.equal(res.isPinned, false);
  prefs = res.next;
  assert.ok(!prefs.pinnedTools.includes("flashcards"));

  // Invalid tool ignored safely
  res = applyTogglePinnedTool(prefs, "nonexistent" as any);
  assert.equal(res.isPinned, false);
  assert.equal(res.next, prefs);
});

test("Sidebar Personalization & Deleted/Inaccessible Document Pruning", () => {
  const storage = createMemoryStorage();
  let prefs = getDefaultWorkspacePreferences();
  prefs = { ...prefs, sidebarCollapsed: true, showDocTimestamps: false };
  prefs = applySetSectionExpanded(prefs, "recent", false);
  prefs = applyToggleFavoriteDocument(prefs, "doc-alive").next;
  prefs = applyToggleFavoriteDocument(prefs, "doc-deleted").next;
  prefs = applyRecordRecentDocument(prefs, "doc-alive", 1000).next;
  prefs = applyRecordRecentDocument(prefs, "doc-inaccessible", 2000).next;

  saveWorkspacePreferences("user-2", prefs, storage);
  const loaded = loadWorkspacePreferences("user-2", storage);
  assert.equal(loaded.sidebarCollapsed, true);
  assert.equal(loaded.showDocTimestamps, false);
  assert.equal(loaded.sections.recent, false);

  // Prune against authoritative accessible document IDs
  const pruned = applyPruneMissingDocuments(loaded, new Set(["doc-alive"]));
  assert.equal(pruned.changed, true);
  assert.deepEqual(pruned.next.favoriteDocIds, ["doc-alive"]);
  assert.deepEqual(
    pruned.next.recentDocs.map((r) => r.id),
    ["doc-alive"]
  );

  // Second prune is a no-op
  const prunedAgain = applyPruneMissingDocuments(
    pruned.next,
    new Set(["doc-alive"])
  );
  assert.equal(prunedAgain.changed, false);

  // Explicit single deletion helper removes from everywhere
  const removed = applyRemoveDocumentEverywhere(pruned.next, "doc-alive");
  assert.equal(removed.changed, true);
  assert.deepEqual(removed.next.favoriteDocIds, []);
  assert.deepEqual(removed.next.recentDocs, []);
});

test("Sanitization: recovers gracefully from corrupt or partial JSON payloads", () => {
  const sanitized = sanitizeWorkspacePreferences({
    sidebarCollapsed: "invalid-bool",
    sections: { recent: false, bogus: 123 },
    favoriteDocIds: ["doc-1", "", null, "doc-1"],
    recentDocs: [
      { id: "doc-1", openedAt: 5000 },
      { id: "doc-1", openedAt: 6000 },
      { bad: true },
    ],
    pinnedTools: ["chat", "unknown-tool", "chat", "questions"],
  });

  assert.equal(sanitized.sidebarCollapsed, false);
  assert.equal(sanitized.sections.recent, false);
  assert.equal(sanitized.sections.favorites, true);
  assert.deepEqual(sanitized.favoriteDocIds, ["doc-1"]);
  assert.deepEqual(sanitized.recentDocs, [{ id: "doc-1", openedAt: 5000 }]);
  assert.deepEqual(sanitized.pinnedTools, ["chat", "questions"]);
});

test("Recent Documents: applyClearRecentDocuments clears all entries cleanly", () => {
  let prefs = getDefaultWorkspacePreferences();
  assert.equal(applyClearRecentDocuments(prefs).changed, false);

  prefs = applyRecordRecentDocument(prefs, "doc-1", 1000).next;
  prefs = applyRecordRecentDocument(prefs, "doc-2", 4000).next;
  assert.equal(prefs.recentDocs.length, 2);

  const cleared = applyClearRecentDocuments(prefs);
  assert.equal(cleared.changed, true);
  assert.deepEqual(cleared.next.recentDocs, []);
});
