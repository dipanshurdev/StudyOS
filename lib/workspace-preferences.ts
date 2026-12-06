import {
  DEFAULT_PINNED_TOOLS,
  VALID_AI_ACTION_SET,
  type AiAction,
} from "./ai-tools";

export type SidebarSectionKey =
  | "workspace"
  | "recent"
  | "favorites"
  | "tools"
  | "documents";

export interface RecentDocumentEntry {
  id: string;
  openedAt: number;
}

export interface WorkspacePreferences {
  sidebarCollapsed: boolean;
  sections: Record<SidebarSectionKey, boolean>;
  favoriteDocIds: string[];
  recentDocs: RecentDocumentEntry[];
  pinnedTools: AiAction[];
  showDocTimestamps: boolean;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const MAX_RECENT_DOCUMENTS = 5;
export const RECENT_DEDUPE_WINDOW_MS = 2000;
export const WORKSPACE_PREFS_EVENT = "studyos:workspace-prefs-updated";

export const DEFAULT_WORKSPACE_PREFERENCES: WorkspacePreferences = {
  sidebarCollapsed: false,
  sections: {
    workspace: true,
    recent: true,
    favorites: true,
    tools: true,
    documents: true,
  },
  favoriteDocIds: [],
  recentDocs: [],
  pinnedTools: [...DEFAULT_PINNED_TOOLS],
  showDocTimestamps: true,
};

export function getDefaultWorkspacePreferences(): WorkspacePreferences {
  return {
    ...DEFAULT_WORKSPACE_PREFERENCES,
    sections: { ...DEFAULT_WORKSPACE_PREFERENCES.sections },
    favoriteDocIds: [],
    recentDocs: [],
    pinnedTools: [...DEFAULT_PINNED_TOOLS],
  };
}

export function getWorkspacePrefsStorageKey(userId?: string | null): string {
  const safeId = userId?.trim() || "guest";
  return `studyos:workspace:v1:${safeId}`;
}

export function sanitizeWorkspacePreferences(
  raw: unknown
): WorkspacePreferences {
  const defaults = getDefaultWorkspacePreferences();
  if (!raw || typeof raw !== "object") {
    return defaults;
  }

  const obj = raw as Record<string, unknown>;
  const rawSections =
    obj.sections && typeof obj.sections === "object"
      ? (obj.sections as Record<string, unknown>)
      : {};

  const sections: Record<SidebarSectionKey, boolean> = {
    workspace:
      typeof rawSections.workspace === "boolean"
        ? rawSections.workspace
        : defaults.sections.workspace,
    recent:
      typeof rawSections.recent === "boolean"
        ? rawSections.recent
        : defaults.sections.recent,
    favorites:
      typeof rawSections.favorites === "boolean"
        ? rawSections.favorites
        : defaults.sections.favorites,
    tools:
      typeof rawSections.tools === "boolean"
        ? rawSections.tools
        : defaults.sections.tools,
    documents:
      typeof rawSections.documents === "boolean"
        ? rawSections.documents
        : defaults.sections.documents,
  };

  const favoriteSet = new Set<string>();
  if (Array.isArray(obj.favoriteDocIds)) {
    for (const id of obj.favoriteDocIds) {
      if (typeof id === "string" && id.trim()) {
        favoriteSet.add(id.trim());
      }
    }
  }

  const recentDocs: RecentDocumentEntry[] = [];
  const seenRecent = new Set<string>();
  if (Array.isArray(obj.recentDocs)) {
    for (const entry of obj.recentDocs) {
      if (!entry || typeof entry !== "object") continue;
      const rec = entry as Record<string, unknown>;
      const id = typeof rec.id === "string" ? rec.id.trim() : "";
      const openedAt =
        typeof rec.openedAt === "number" && Number.isFinite(rec.openedAt)
          ? rec.openedAt
          : Date.now();
      if (!id || seenRecent.has(id)) continue;
      seenRecent.add(id);
      recentDocs.push({ id, openedAt });
      if (recentDocs.length >= MAX_RECENT_DOCUMENTS) break;
    }
  }

  let pinnedTools: AiAction[];
  if (Array.isArray(obj.pinnedTools)) {
    const seenTools = new Set<AiAction>();
    pinnedTools = [];
    for (const tool of obj.pinnedTools) {
      if (
        typeof tool === "string" &&
        VALID_AI_ACTION_SET.has(tool as AiAction) &&
        !seenTools.has(tool as AiAction)
      ) {
        seenTools.add(tool as AiAction);
        pinnedTools.push(tool as AiAction);
      }
    }
  } else {
    pinnedTools = [...DEFAULT_PINNED_TOOLS];
  }

  return {
    sidebarCollapsed:
      typeof obj.sidebarCollapsed === "boolean"
        ? obj.sidebarCollapsed
        : defaults.sidebarCollapsed,
    sections,
    favoriteDocIds: Array.from(favoriteSet),
    recentDocs,
    pinnedTools,
    showDocTimestamps:
      typeof obj.showDocTimestamps === "boolean"
        ? obj.showDocTimestamps
        : defaults.showDocTimestamps,
  };
}

export function applyRecordRecentDocument(
  prefs: WorkspacePreferences,
  docId: string,
  now: number = Date.now()
): { next: WorkspacePreferences; changed: boolean } {
  const id = docId?.trim();
  if (!id) return { next: prefs, changed: false };

  const currentTop = prefs.recentDocs[0];
  if (
    currentTop &&
    currentTop.id === id &&
    Math.abs(now - currentTop.openedAt) < RECENT_DEDUPE_WINDOW_MS
  ) {
    return { next: prefs, changed: false };
  }

  const filtered = prefs.recentDocs.filter((entry) => entry.id !== id);
  const recentDocs = [{ id, openedAt: now }, ...filtered].slice(
    0,
    MAX_RECENT_DOCUMENTS
  );

  return {
    next: { ...prefs, recentDocs },
    changed: true,
  };
}

export function applyRemoveRecentDocument(
  prefs: WorkspacePreferences,
  docId: string
): { next: WorkspacePreferences; changed: boolean } {
  const id = docId?.trim();
  if (!id) return { next: prefs, changed: false };

  const recentDocs = prefs.recentDocs.filter((entry) => entry.id !== id);
  if (recentDocs.length === prefs.recentDocs.length) {
    return { next: prefs, changed: false };
  }

  return {
    next: { ...prefs, recentDocs },
    changed: true,
  };
}

export function applyToggleFavoriteDocument(
  prefs: WorkspacePreferences,
  docId: string
): { next: WorkspacePreferences; isFavorite: boolean } {
  const id = docId?.trim();
  if (!id) {
    return { next: prefs, isFavorite: false };
  }

  const exists = prefs.favoriteDocIds.includes(id);
  const favoriteDocIds = exists
    ? prefs.favoriteDocIds.filter((favId) => favId !== id)
    : [id, ...prefs.favoriteDocIds];

  return {
    next: { ...prefs, favoriteDocIds },
    isFavorite: !exists,
  };
}

export function applyTogglePinnedTool(
  prefs: WorkspacePreferences,
  tool: AiAction
): { next: WorkspacePreferences; isPinned: boolean } {
  if (!VALID_AI_ACTION_SET.has(tool)) {
    return { next: prefs, isPinned: false };
  }

  const exists = prefs.pinnedTools.includes(tool);
  const pinnedTools = exists
    ? prefs.pinnedTools.filter((t) => t !== tool)
    : [...prefs.pinnedTools, tool];

  return {
    next: { ...prefs, pinnedTools },
    isPinned: !exists,
  };
}

export function applySetSectionExpanded(
  prefs: WorkspacePreferences,
  section: SidebarSectionKey,
  expanded: boolean
): WorkspacePreferences {
  if (prefs.sections[section] === expanded) return prefs;
  return {
    ...prefs,
    sections: {
      ...prefs.sections,
      [section]: expanded,
    },
  };
}

export function applyPruneMissingDocuments(
  prefs: WorkspacePreferences,
  validDocIds: Set<string>
): { next: WorkspacePreferences; changed: boolean } {
  const favoriteDocIds = prefs.favoriteDocIds.filter((id) =>
    validDocIds.has(id)
  );
  const recentDocs = prefs.recentDocs.filter((entry) =>
    validDocIds.has(entry.id)
  );

  const changed =
    favoriteDocIds.length !== prefs.favoriteDocIds.length ||
    recentDocs.length !== prefs.recentDocs.length;

  if (!changed) {
    return { next: prefs, changed: false };
  }

  return {
    next: {
      ...prefs,
      favoriteDocIds,
      recentDocs,
    },
    changed: true,
  };
}

export function applyRemoveDocumentEverywhere(
  prefs: WorkspacePreferences,
  docId: string
): { next: WorkspacePreferences; changed: boolean } {
  const id = docId?.trim();
  if (!id) return { next: prefs, changed: false };

  const favoriteDocIds = prefs.favoriteDocIds.filter((f) => f !== id);
  const recentDocs = prefs.recentDocs.filter((r) => r.id !== id);

  const changed =
    favoriteDocIds.length !== prefs.favoriteDocIds.length ||
    recentDocs.length !== prefs.recentDocs.length;

  if (!changed) return { next: prefs, changed: false };

  return {
    next: { ...prefs, favoriteDocIds, recentDocs },
    changed: true,
  };
}

export function applyClearRecentDocuments(
  prefs: WorkspacePreferences
): { next: WorkspacePreferences; changed: boolean } {
  if (prefs.recentDocs.length === 0) {
    return { next: prefs, changed: false };
  }
  return {
    next: { ...prefs, recentDocs: [] },
    changed: true,
  };
}

export function formatRelativeOpenedTime(
  openedAt: number,
  now: number = Date.now()
): string {
  const diffMs = Math.max(0, now - openedAt);
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return "Just now";

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;

  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;

  return new Date(openedAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function getBrowserStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage !== undefined) return storage;
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadWorkspacePreferences(
  userId?: string | null,
  storage?: StorageLike | null
): WorkspacePreferences {
  const store = getBrowserStorage(storage);
  if (!store) return getDefaultWorkspacePreferences();

  try {
    const raw = store.getItem(getWorkspacePrefsStorageKey(userId));
    if (!raw) return getDefaultWorkspacePreferences();
    return sanitizeWorkspacePreferences(JSON.parse(raw));
  } catch {
    return getDefaultWorkspacePreferences();
  }
}

export function saveWorkspacePreferences(
  userId: string | null | undefined,
  prefs: WorkspacePreferences,
  storage?: StorageLike | null
): void {
  const store = getBrowserStorage(storage);
  if (!store) return;

  const key = getWorkspacePrefsStorageKey(userId);
  try {
    store.setItem(key, JSON.stringify(prefs));
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent(WORKSPACE_PREFS_EVENT, {
          detail: { userId: userId?.trim() || "guest", key },
        })
      );
    }
  } catch {
    // Ignore storage quota / private-browsing write failures cleanly
  }
}

export function recordRecentDocument(
  userId: string | null | undefined,
  docId: string,
  now?: number,
  storage?: StorageLike | null
): WorkspacePreferences {
  const current = loadWorkspacePreferences(userId, storage);
  const { next, changed } = applyRecordRecentDocument(current, docId, now);
  if (changed) {
    saveWorkspacePreferences(userId, next, storage);
  }
  return next;
}

export function toggleFavoriteDocument(
  userId: string | null | undefined,
  docId: string,
  storage?: StorageLike | null
): { prefs: WorkspacePreferences; isFavorite: boolean } {
  const current = loadWorkspacePreferences(userId, storage);
  const { next, isFavorite } = applyToggleFavoriteDocument(current, docId);
  saveWorkspacePreferences(userId, next, storage);
  return { prefs: next, isFavorite };
}
