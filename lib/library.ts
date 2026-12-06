export type LibraryFilter = "all" | "favorites" | "recent";
export type LibrarySort = "recent" | "title" | "words";

export interface LibraryDocumentItem {
  id: string;
  user_id?: string;
  title: string;
  content?: string;
  wordCount?: number;
  excerpt?: string;
  created_at: string | Date;
  updated_at?: string | Date | null;
}

/**
 * Extracts plain-text word count and short preview excerpt from raw document content.
 */
export function extractDocumentPreview(
  content?: string | null,
  maxChars: number = 160
): { wordCount: number; excerpt: string } {
  if (!content || typeof content !== "string") {
    return { wordCount: 0, excerpt: "" };
  }

  const normalized = content
    .replace(/^#+\s+/gm, "")
    .replace(/[*_`~>\[\]]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) {
    return { wordCount: 0, excerpt: "" };
  }

  const wordCount = normalized.split(/\s+/).filter(Boolean).length;
  const excerpt =
    normalized.length > maxChars
      ? `${normalized.slice(0, maxChars).trimEnd()}…`
      : normalized;

  return { wordCount, excerpt };
}

/**
 * Resolves the word count of a document from precomputed metadata or fallback content.
 */
export function getDocumentWordCount(doc: LibraryDocumentItem): number | null {
  if (typeof doc.wordCount === "number" && Number.isFinite(doc.wordCount)) {
    return doc.wordCount;
  }
  if (typeof doc.content === "string") {
    return extractDocumentPreview(doc.content).wordCount;
  }
  return null;
}

/**
 * Resolves a concise preview snippet from precomputed metadata or fallback content.
 */
export function getDocumentExcerpt(
  doc: LibraryDocumentItem,
  maxChars: number = 150
): string {
  if (typeof doc.excerpt === "string" && doc.excerpt.trim()) {
    return doc.excerpt.length > maxChars
      ? `${doc.excerpt.slice(0, maxChars).trimEnd()}…`
      : doc.excerpt;
  }
  if (typeof doc.content === "string" && doc.content.trim()) {
    return extractDocumentPreview(doc.content, maxChars).excerpt;
  }
  return "";
}

function getDocTimestampMs(doc: LibraryDocumentItem): number {
  const raw = doc.updated_at || doc.created_at;
  if (!raw) return 0;
  const ms = new Date(raw).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

export interface FilterSortLibraryOptions {
  documents: LibraryDocumentItem[];
  filter: LibraryFilter;
  sort: LibrarySort;
  searchQuery: string;
  favoriteIds: Set<string>;
  recentMap: Map<string, number>;
}

/**
 * Filters and sorts library documents purely from metadata, previews, and workspace preferences.
 */
export function filterAndSortLibraryDocuments({
  documents,
  filter,
  sort,
  searchQuery,
  favoriteIds,
  recentMap,
}: FilterSortLibraryOptions): LibraryDocumentItem[] {
  const q = searchQuery.toLowerCase().trim();

  const filtered = documents.filter((doc) => {
    if (filter === "favorites" && !favoriteIds.has(doc.id)) {
      return false;
    }
    if (filter === "recent" && !recentMap.has(doc.id)) {
      return false;
    }
    if (!q) return true;

    const titleMatch = (doc.title || "").toLowerCase().includes(q);
    const previewText = getDocumentExcerpt(doc, 240).toLowerCase();
    return titleMatch || previewText.includes(q);
  });

  return [...filtered].sort((a, b) => {
    if (sort === "title") {
      return (a.title || "Untitled Document").localeCompare(
        b.title || "Untitled Document",
        undefined,
        { sensitivity: "base" }
      );
    }

    if (sort === "words") {
      const wordsA = getDocumentWordCount(a) ?? -1;
      const wordsB = getDocumentWordCount(b) ?? -1;
      if (wordsB !== wordsA) return wordsB - wordsA;
      return getDocTimestampMs(b) - getDocTimestampMs(a);
    }

    // "recent": when viewing the Recent filter, sort by last openedAt first.
    if (filter === "recent") {
      const openedA = recentMap.get(a.id) ?? 0;
      const openedB = recentMap.get(b.id) ?? 0;
      if (openedB !== openedA) return openedB - openedA;
    }

    return getDocTimestampMs(b) - getDocTimestampMs(a);
  });
}
