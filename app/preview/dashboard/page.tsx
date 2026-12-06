"use client";

import { useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, Suspense } from "react";
import { ModernSidebar } from "@/components/dashboard/modern-sidebar";
import { AppHeader } from "@/components/dashboard/app-header";
import { MobileBottomNav } from "@/components/dashboard/mobile-bottom-nav";
import { CommandPalette } from "@/components/dashboard/command-palette";
import { DashboardView } from "@/components/dashboard/dashboard-view";

const SAMPLE_USER = {
  id: "preview-user-123",
  name: "Alex Rivera",
  email: "alex.rivera@stanford.edu",
  plan_type: "free",
  ai_credits_used_today: 3,
  study_streak: 5,
  longest_streak: 12,
};

const SAMPLE_DOCUMENTS = [
  {
    id: "doc-1",
    title: "Cognitive Neuroscience — Memory Consolidation & Hippocampal Replay",
    content: `# Memory Consolidation & Hippocampal Replay

Long-term memory formation relies on two interacting neural systems: the hippocampus, which acts as a fast-learning episodic buffer, and the neocortex, which slowly integrates statistical regularities across experiences.

## Key Theoretical Frameworks
1. **Standard Consolidation Theory (SCT)**: Proposes that memories initially depend on the hippocampus but become permanently neocortical over time.
2. **Multiple Trace Theory (MTT)**: Argues episodic memories always retain hippocampal coordinates, whereas semantic memories undergo neocortical abstraction.
3. **Sharp-Wave Ripples (SWRs)**: High-frequency oscillations (150–250 Hz) occurring during slow-wave sleep and quiet wakefulness that coordinate memory replay across distributed circuits.`,
    created_at: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
  },
  {
    id: "doc-2",
    title: "Microeconomics — Price Elasticity of Demand & Consumer Surplus",
    content: `# Price Elasticity of Demand

Price elasticity of demand (PED) quantifies the responsiveness of quantity demanded to changes in price:
PED = (% change in Quantity Demanded) / (% change in Price)

### Classification
- **Elastic (|PED| > 1)**: Luxury goods, goods with close substitutes.
- **Inelastic (|PED| < 1)**: Necessities (insulin, electricity).
- **Unit Elastic (|PED| = 1)**: Total revenue maximized.`,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
  },
  {
    id: "doc-3",
    title: "Computer Architecture — Instruction Pipelining & Branch Prediction",
    content: `# Instruction Pipelining Hazards

A standard 5-stage RISC pipeline consists of IF (Instruction Fetch), ID (Instruction Decode), EX (Execute), MEM (Memory Access), and WB (Write Back).

### Major Pipeline Hazards
1. **Structural Hazards**: Hardware resource conflicts.
2. **Data Hazards**: RAW (Read After Write), WAR, and WAW dependencies resolved via data forwarding / bypassing.
3. **Control Hazards**: Branch penalties mitigated by branch history tables and gshare dynamic branch predictors.`,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 52).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 52).toISOString(),
  },
  {
    id: "doc-4",
    title: "Molecular Biology — Glycolysis & The Citric Acid Cycle",
    content: `# Cellular Respiration Overview

Glycolysis converts one molecule of glucose into two molecules of pyruvate, yielding a net gain of 2 ATP and 2 NADH in the cytoplasm.

### Rate-Limiting Steps
- **Hexokinase**: Phosphorylates glucose to glucose-6-phosphate.
- **Phosphofructokinase-1 (PFK-1)**: Allosterically regulated by ATP/AMP ratios.
- **Pyruvate Kinase**: Catalyzes phosphoenolpyruvate into pyruvate.`,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 75).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 75).toISOString(),
  },
];

function PreviewContent() {
  const searchParams = useSearchParams();
  const { setTheme } = useTheme();
  const themeParam = searchParams.get("theme");

  useEffect(() => {
    if (themeParam === "light") {
      setTheme("light");
      document.documentElement.classList.remove("dark");
    } else if (themeParam === "dark") {
      setTheme("dark");
      document.documentElement.classList.add("dark");
    }
  }, [themeParam, setTheme]);

  return (
    <div className="flex h-screen bg-background overflow-hidden antialiased">
      <script
        dangerouslySetInnerHTML={{
          __html: `
            if (window.location.search.includes('theme=light')) {
              document.documentElement.classList.remove('dark');
            } else if (window.location.search.includes('theme=dark')) {
              document.documentElement.classList.add('dark');
            }
          `,
        }}
      />
      <CommandPalette />
      <ModernSidebar
        user={SAMPLE_USER}
        initialDocuments={SAMPLE_DOCUMENTS.map(({ id, title, created_at, updated_at }) => ({
          id,
          title,
          created_at,
          updated_at,
        }))}
      />
      <div className="flex-1 flex flex-col overflow-hidden min-w-0 relative">
        <AppHeader user={SAMPLE_USER} />
        <main className="flex-1 overflow-auto min-w-0 bg-background pb-20 md:pb-6">
          <DashboardView user={SAMPLE_USER} documents={SAMPLE_DOCUMENTS} />
        </main>
        <MobileBottomNav />
      </div>
    </div>
  );
}

export default function PreviewDashboardPage() {
  return (
    <Suspense fallback={<div className="h-screen bg-background" />}>
      <PreviewContent />
    </Suspense>
  );
}
