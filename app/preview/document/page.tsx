"use client";

import { useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, Suspense } from "react";
import { ModernSidebar } from "@/components/dashboard/modern-sidebar";
import { AppHeader } from "@/components/dashboard/app-header";
import { MobileBottomNav } from "@/components/dashboard/mobile-bottom-nav";
import { CommandPalette } from "@/components/dashboard/command-palette";
import { Editor } from "@/components/dashboard/editor";

const SAMPLE_USER = {
  id: "preview-user-123",
  name: "Alex Rivera",
  email: "alex.rivera@stanford.edu",
  plan_type: "free",
  ai_credits_used_today: 4,
  study_streak: 5,
  longest_streak: 12,
};

const SAMPLE_DOC = {
  id: "doc-preview-1",
  title: "Cognitive Neuroscience — Memory Consolidation & Hippocampal Replay",
  content: `# Memory Consolidation & Hippocampal Replay

Long-term memory formation relies on two interacting neural systems: the hippocampus, which acts as a fast-learning episodic buffer, and the neocortex, which slowly integrates statistical regularities across experiences.

## Key Theoretical Frameworks

1. **Standard Consolidation Theory (SCT)**: Proposes that memories initially depend on the hippocampus but become permanently neocortical over time.
2. **Multiple Trace Theory (MTT)**: Argues episodic memories always retain hippocampal coordinates, whereas semantic memories undergo neocortical abstraction.
3. **Sharp-Wave Ripples (SWRs)**: High-frequency oscillations (150–250 Hz) occurring during slow-wave sleep and quiet wakefulness that coordinate memory replay across distributed circuits.

### Mechanistic Principles
During quiet wakefulness and slow-wave sleep, hippocampal place cell assemblies fire in compressed temporal sequences—a phenomenon termed *replay*. Replay provides the coordinated neural drive necessary to induce long-term synaptic plasticity across neocortical target zones.`,
  created_at: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
  updated_at: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
  user_id: "preview-user-123",
};

function DocumentPreviewContent() {
  const searchParams = useSearchParams();
  const themeParam = searchParams.get("theme");
  const { setTheme } = useTheme();

  useEffect(() => {
    if (themeParam === "dark" || themeParam === "light") {
      setTheme(themeParam);
    }
  }, [themeParam, setTheme]);

  return (
    <div className="flex h-screen bg-background overflow-hidden antialiased">
      <CommandPalette />
      <ModernSidebar
        user={SAMPLE_USER}
        initialDocuments={[
          {
            id: SAMPLE_DOC.id,
            title: SAMPLE_DOC.title,
            created_at: SAMPLE_DOC.created_at,
            updated_at: SAMPLE_DOC.updated_at,
          },
        ]}
      />
      <div className="flex-1 flex flex-col overflow-hidden min-w-0 relative">
        <AppHeader user={SAMPLE_USER} />
        <main className="flex-1 overflow-y-auto min-w-0 bg-background pb-16 md:pb-0">
          <Editor initialDocument={SAMPLE_DOC} userId={SAMPLE_USER.id} />
        </main>
        <MobileBottomNav />
      </div>
    </div>
  );
}

export default function DocumentPreviewPage() {
  return (
    <Suspense fallback={<div className="h-screen bg-background" />}>
      <DocumentPreviewContent />
    </Suspense>
  );
}
