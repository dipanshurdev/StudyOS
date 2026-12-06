"use client";

import { useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, Suspense } from "react";
import { ModernSidebar } from "@/components/dashboard/modern-sidebar";
import { AppHeader } from "@/components/dashboard/app-header";
import { MobileBottomNav } from "@/components/dashboard/mobile-bottom-nav";
import { CommandPalette } from "@/components/dashboard/command-palette";
import { AnalyticsView } from "@/components/dashboard/analytics-view";

const SAMPLE_USER = {
  id: "preview-user-123",
  name: "Alex Rivera",
  email: "alex.rivera@stanford.edu",
  plan_type: "free",
  ai_credits_used_today: 4,
  study_streak: 5,
  longest_streak: 12,
  created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 45).toISOString(),
};

const SAMPLE_DOCUMENTS = [
  {
    id: "doc-1",
    title: "Cognitive Neuroscience — Memory Consolidation & Hippocampal Replay",
    content: `# Memory Consolidation & Hippocampal Replay

Long-term memory formation relies on two interacting neural systems: the hippocampus, which acts as a fast-learning episodic buffer, and the neocortex, which slowly integrates statistical regularities across experiences.`,
    created_at: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
  },
  {
    id: "doc-2",
    title: "Microeconomics — Price Elasticity of Demand & Consumer Surplus",
    content: `# Price Elasticity of Demand

Price elasticity of demand (PED) quantifies the responsiveness of quantity demanded to changes in price:
PED = (% change in Quantity Demanded) / (% change in Price)`,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
  },
  {
    id: "doc-3",
    title: "Computer Architecture — Instruction Pipelining & Branch Prediction",
    content: `# Instruction Pipelining Hazards

A standard 5-stage RISC pipeline consists of IF (Instruction Fetch), ID (Instruction Decode), EX (Execute), MEM (Memory Access), and WB (Write Back).`,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 52).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 52).toISOString(),
  },
  {
    id: "doc-4",
    title: "Molecular Biology — Glycolysis & The Citric Acid Cycle",
    content: `# Cellular Respiration Overview

Glycolysis converts one molecule of glucose into two molecules of pyruvate, yielding a net gain of 2 ATP and 2 NADH in the cytoplasm.`,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 75).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 75).toISOString(),
  },
];

// Sample AI requests across the last 20 days with realistic action distribution
const SAMPLE_AI_REQUESTS = [
  // Today (Day 0) - 4 actions
  { id: "r-1", action_type: "summarize", created_at: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(), document_id: "doc-1" },
  { id: "r-2", action_type: "flashcards", created_at: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(), document_id: "doc-1" },
  { id: "r-3", action_type: "chat", created_at: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(), document_id: "doc-1" },
  { id: "r-4", action_type: "explain", created_at: new Date(Date.now() - 1000 * 60 * 60 * 7).toISOString(), document_id: "doc-2" },

  // Yesterday (Day -1) - 6 actions
  { id: "r-5", action_type: "summarize", created_at: new Date(Date.now() - 1000 * 60 * 60 * 25).toISOString(), document_id: "doc-2" },
  { id: "r-6", action_type: "questions", created_at: new Date(Date.now() - 1000 * 60 * 60 * 27).toISOString(), document_id: "doc-2" },
  { id: "r-7", action_type: "mindmap", created_at: new Date(Date.now() - 1000 * 60 * 60 * 28).toISOString(), document_id: "doc-2" },
  { id: "r-8", action_type: "chat", created_at: new Date(Date.now() - 1000 * 60 * 60 * 30).toISOString(), document_id: "doc-1" },
  { id: "r-9", action_type: "flashcards", created_at: new Date(Date.now() - 1000 * 60 * 60 * 31).toISOString(), document_id: "doc-3" },
  { id: "r-10", action_type: "explain", created_at: new Date(Date.now() - 1000 * 60 * 60 * 33).toISOString(), document_id: "doc-3" },

  // 2 days ago (Day -2) - 3 actions
  { id: "r-11", action_type: "summarize", created_at: new Date(Date.now() - 1000 * 60 * 60 * 50).toISOString(), document_id: "doc-3" },
  { id: "r-12", action_type: "questions", created_at: new Date(Date.now() - 1000 * 60 * 60 * 52).toISOString(), document_id: "doc-3" },
  { id: "r-13", action_type: "chat", created_at: new Date(Date.now() - 1000 * 60 * 60 * 55).toISOString(), document_id: "doc-3" },

  // 3 days ago (Day -3) - 5 actions
  { id: "r-14", action_type: "flashcards", created_at: new Date(Date.now() - 1000 * 60 * 60 * 73).toISOString(), document_id: "doc-4" },
  { id: "r-15", action_type: "explain", created_at: new Date(Date.now() - 1000 * 60 * 60 * 75).toISOString(), document_id: "doc-4" },
  { id: "r-16", action_type: "summarize", created_at: new Date(Date.now() - 1000 * 60 * 60 * 78).toISOString(), document_id: "doc-4" },
  { id: "r-17", action_type: "mindmap", created_at: new Date(Date.now() - 1000 * 60 * 60 * 80).toISOString(), document_id: "doc-4" },
  { id: "r-18", action_type: "chat", created_at: new Date(Date.now() - 1000 * 60 * 60 * 82).toISOString(), document_id: "doc-4" },

  // 4 days ago (Day -4) - 2 actions
  { id: "r-19", action_type: "questions", created_at: new Date(Date.now() - 1000 * 60 * 60 * 98).toISOString(), document_id: "doc-1" },
  { id: "r-20", action_type: "flashcards", created_at: new Date(Date.now() - 1000 * 60 * 60 * 102).toISOString(), document_id: "doc-1" },

  // 5 days ago (Day -5) - 4 actions
  { id: "r-21", action_type: "summarize", created_at: new Date(Date.now() - 1000 * 60 * 60 * 122).toISOString(), document_id: "doc-2" },
  { id: "r-22", action_type: "explain", created_at: new Date(Date.now() - 1000 * 60 * 60 * 125).toISOString(), document_id: "doc-2" },
  { id: "r-23", action_type: "chat", created_at: new Date(Date.now() - 1000 * 60 * 60 * 128).toISOString(), document_id: "doc-2" },
  { id: "r-24", action_type: "mindmap", created_at: new Date(Date.now() - 1000 * 60 * 60 * 130).toISOString(), document_id: "doc-2" },

  // Older requests (6-15 days ago)
  { id: "r-25", action_type: "summarize", created_at: new Date(Date.now() - 1000 * 60 * 60 * 160).toISOString(), document_id: "doc-3" },
  { id: "r-26", action_type: "questions", created_at: new Date(Date.now() - 1000 * 60 * 60 * 200).toISOString(), document_id: "doc-3" },
  { id: "r-27", action_type: "flashcards", created_at: new Date(Date.now() - 1000 * 60 * 60 * 240).toISOString(), document_id: "doc-1" },
  { id: "r-28", action_type: "chat", created_at: new Date(Date.now() - 1000 * 60 * 60 * 300).toISOString(), document_id: "doc-4" },
];

function AnalyticsPreviewContent() {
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
          <AnalyticsView
            user={SAMPLE_USER}
            aiRequests={SAMPLE_AI_REQUESTS}
            documents={SAMPLE_DOCUMENTS}
            flashcardsCount={38}
          />
        </main>
        <MobileBottomNav />
      </div>
    </div>
  );
}

export default function PreviewAnalyticsPage() {
  return (
    <Suspense fallback={<div className="h-screen bg-background" />}>
      <AnalyticsPreviewContent />
    </Suspense>
  );
}
