"use client";

import { useState, useEffect, useCallback } from "react";
import { DEFAULT_PINNED_TOOLS, type AiAction } from "@/lib/ai-tools";
import {
  getDefaultWorkspacePreferences,
  getWorkspacePrefsStorageKey,
  loadWorkspacePreferences,
  saveWorkspacePreferences,
  applyRecordRecentDocument,
  applyRemoveRecentDocument,
  applyToggleFavoriteDocument,
  applyTogglePinnedTool,
  applySetSectionExpanded,
  applyPruneMissingDocuments,
  applyRemoveDocumentEverywhere,
  applyClearRecentDocuments,
  WORKSPACE_PREFS_EVENT,
  type SidebarSectionKey,
  type WorkspacePreferences,
} from "@/lib/workspace-preferences";

export function useWorkspacePreferences(userId?: string | null) {
  const [prefs, setPrefs] = useState<WorkspacePreferences>(
    getDefaultWorkspacePreferences
  );
  const [isHydrated, setIsHydrated] = useState(false);

  const storageKey = getWorkspacePrefsStorageKey(userId);

  useEffect(() => {
    setPrefs(loadWorkspacePreferences(userId));
    setIsHydrated(true);

    const handleLocalUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<{ key?: string }>).detail;
      if (!detail?.key || detail.key === storageKey) {
        setPrefs(loadWorkspacePreferences(userId));
      }
    };

    const handleStorage = (ev: StorageEvent) => {
      if (ev.key === storageKey) {
        setPrefs(loadWorkspacePreferences(userId));
      }
    };

    window.addEventListener(WORKSPACE_PREFS_EVENT, handleLocalUpdate);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(WORKSPACE_PREFS_EVENT, handleLocalUpdate);
      window.removeEventListener("storage", handleStorage);
    };
  }, [userId, storageKey]);

  const setSidebarCollapsed = useCallback(
    (collapsed: boolean) => {
      setPrefs((prev) => {
        if (prev.sidebarCollapsed === collapsed) return prev;
        const next = { ...prev, sidebarCollapsed: collapsed };
        saveWorkspacePreferences(userId, next);
        return next;
      });
    },
    [userId]
  );

  const toggleSection = useCallback(
    (section: SidebarSectionKey) => {
      setPrefs((prev) => {
        const next = applySetSectionExpanded(
          prev,
          section,
          !prev.sections[section]
        );
        saveWorkspacePreferences(userId, next);
        return next;
      });
    },
    [userId]
  );

  const setSectionExpanded = useCallback(
    (section: SidebarSectionKey, expanded: boolean) => {
      setPrefs((prev) => {
        const next = applySetSectionExpanded(prev, section, expanded);
        if (next === prev) return prev;
        saveWorkspacePreferences(userId, next);
        return next;
      });
    },
    [userId]
  );

  const recordRecent = useCallback(
    (docId: string) => {
      setPrefs((prev) => {
        const { next, changed } = applyRecordRecentDocument(prev, docId);
        if (!changed) return prev;
        saveWorkspacePreferences(userId, next);
        return next;
      });
    },
    [userId]
  );

  const removeRecent = useCallback(
    (docId: string) => {
      setPrefs((prev) => {
        const { next, changed } = applyRemoveRecentDocument(prev, docId);
        if (!changed) return prev;
        saveWorkspacePreferences(userId, next);
        return next;
      });
    },
    [userId]
  );

  const toggleFavorite = useCallback(
    (docId: string): boolean => {
      let result = false;
      setPrefs((prev) => {
        const { next, isFavorite } = applyToggleFavoriteDocument(prev, docId);
        result = isFavorite;
        saveWorkspacePreferences(userId, next);
        return next;
      });
      return result;
    },
    [userId]
  );

  const togglePinnedTool = useCallback(
    (tool: AiAction): boolean => {
      let result = false;
      setPrefs((prev) => {
        const { next, isPinned } = applyTogglePinnedTool(prev, tool);
        result = isPinned;
        saveWorkspacePreferences(userId, next);
        return next;
      });
      return result;
    },
    [userId]
  );

  const resetPinnedTools = useCallback(() => {
    setPrefs((prev) => {
      const next = { ...prev, pinnedTools: [...DEFAULT_PINNED_TOOLS] };
      saveWorkspacePreferences(userId, next);
      return next;
    });
  }, [userId]);

  const toggleShowDocTimestamps = useCallback(() => {
    setPrefs((prev) => {
      const next = { ...prev, showDocTimestamps: !prev.showDocTimestamps };
      saveWorkspacePreferences(userId, next);
      return next;
    });
  }, [userId]);

  const pruneMissingDocuments = useCallback(
    (validDocIds: Set<string>) => {
      setPrefs((prev) => {
        const { next, changed } = applyPruneMissingDocuments(prev, validDocIds);
        if (!changed) return prev;
        saveWorkspacePreferences(userId, next);
        return next;
      });
    },
    [userId]
  );

  const removeDocumentEverywhere = useCallback(
    (docId: string) => {
      setPrefs((prev) => {
        const { next, changed } = applyRemoveDocumentEverywhere(prev, docId);
        if (!changed) return prev;
        saveWorkspacePreferences(userId, next);
        return next;
      });
    },
    [userId]
  );

  const clearRecent = useCallback(() => {
    setPrefs((prev) => {
      const { next, changed } = applyClearRecentDocuments(prev);
      if (!changed) return prev;
      saveWorkspacePreferences(userId, next);
      return next;
    });
  }, [userId]);

  return {
    prefs,
    isHydrated,
    setSidebarCollapsed,
    toggleSection,
    setSectionExpanded,
    recordRecent,
    removeRecent,
    clearRecent,
    toggleFavorite,
    togglePinnedTool,
    resetPinnedTools,
    toggleShowDocTimestamps,
    pruneMissingDocuments,
    removeDocumentEverywhere,
  };
}
