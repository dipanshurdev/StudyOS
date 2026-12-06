import test from "node:test";
import assert from "node:assert/strict";
import {
  extractDocumentPreview,
  filterAndSortLibraryDocuments,
  getDocumentExcerpt,
  getDocumentWordCount,
  type LibraryDocumentItem,
} from "../lib/library";

const SAMPLE_DOCS: LibraryDocumentItem[] = [
  {
    id: "doc-1",
    title: "Neuroscience Notes",
    wordCount: 120,
    excerpt: "Hippocampal replay coordinates consolidation.",
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-03T10:00:00Z",
  },
  {
    id: "doc-2",
    title: "Algorithms Review",
    wordCount: 45,
    excerpt: "Dynamic programming and graph traversal.",
    created_at: "2026-12-02T10:00:00Z",
    updated_at: "2026-12-05T10:00:00Z",
  },
  {
    id: "doc-3",
    title: "Biology Glycolysis",
    // Metadata-only doc without precomputed wordCount or excerpt
    created_at: "2026-12-04T10:00:00Z",
    updated_at: "2026-12-04T10:00:00Z",
  },
];

test("Library helpers: extractDocumentPreview strips markdown headings and counts words", () => {
  const res = extractDocumentPreview("# Main Title\n\n**Bold** concept inside notes.", 200);
  assert.equal(res.wordCount, 6);
  assert.equal(res.excerpt, "Main Title Bold concept inside notes.");
});

test("Library helpers: handles metadata-only documents safely", () => {
  assert.equal(getDocumentWordCount(SAMPLE_DOCS[0]), 120);
  assert.equal(getDocumentWordCount(SAMPLE_DOCS[2]), null);
  assert.equal(getDocumentExcerpt(SAMPLE_DOCS[2]), "");
});

test("Library filtering & sorting: supports All/Favorites/Recent and Recent/Title/Words sort", () => {
  const favoriteIds = new Set(["doc-1", "doc-3"]);
  const recentMap = new Map([
    ["doc-1", 2000],
    ["doc-3", 5000],
  ]);

  // Default All + Recent sort -> updated_at desc: doc-2, doc-3, doc-1
  const allRecent = filterAndSortLibraryDocuments({
    documents: SAMPLE_DOCS,
    filter: "all",
    sort: "recent",
    searchQuery: "",
    favoriteIds,
    recentMap,
  });
  assert.deepEqual(
    allRecent.map((d) => d.id),
    ["doc-2", "doc-3", "doc-1"]
  );

  // Favorites + Title A-Z sort -> Biology, Neuroscience
  const favTitle = filterAndSortLibraryDocuments({
    documents: SAMPLE_DOCS,
    filter: "favorites",
    sort: "title",
    searchQuery: "",
    favoriteIds,
    recentMap,
  });
  assert.deepEqual(
    favTitle.map((d) => d.id),
    ["doc-3", "doc-1"]
  );

  // Recent filter + Recent sort -> openedAt desc: doc-3 (5000), doc-1 (2000)
  const recentFilter = filterAndSortLibraryDocuments({
    documents: SAMPLE_DOCS,
    filter: "recent",
    sort: "recent",
    searchQuery: "",
    favoriteIds,
    recentMap,
  });
  assert.deepEqual(
    recentFilter.map((d) => d.id),
    ["doc-3", "doc-1"]
  );

  // All + Words sort -> 120 (doc-1), 45 (doc-2), null (doc-3)
  const wordsSort = filterAndSortLibraryDocuments({
    documents: SAMPLE_DOCS,
    filter: "all",
    sort: "words",
    searchQuery: "",
    favoriteIds,
    recentMap,
  });
  assert.deepEqual(
    wordsSort.map((d) => d.id),
    ["doc-1", "doc-2", "doc-3"]
  );

  // Search query matches title or excerpt
  const searchRes = filterAndSortLibraryDocuments({
    documents: SAMPLE_DOCS,
    filter: "all",
    sort: "recent",
    searchQuery: "hippocampal",
    favoriteIds,
    recentMap,
  });
  assert.deepEqual(
    searchRes.map((d) => d.id),
    ["doc-1"]
  );
});
