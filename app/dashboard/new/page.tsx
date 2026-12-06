"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, Plus, Sparkles, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

const TOPIC_EXAMPLES = [
  "Cellular Respiration & ATP Cycle",
  "Microeconomics — Elasticity",
  "Dynamic Programming Notes",
  "Constitutional Law Brief",
];

export default function NewDocumentPage() {
  const [title, setTitle] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      toast.error("Please enter a document title");
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/documents", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: cleanTitle,
        }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || "Failed to create document");
      }

      const data = await response.json();

      toast.success("Ready to study!", {
        description: "Your document has been created successfully.",
      });
      router.push(`/dashboard/${data.id}`);
    } catch (error: any) {
      toast.error("Creation failed", {
        description: error?.message || "Please try again.",
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-full">
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-8 sm:py-12 pb-20">
        <div className="mb-6 flex items-center justify-between gap-2">
          <Link href="/dashboard">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Workspace</span>
            </Button>
          </Link>
          <Badge variant="orange" className="font-mono text-[10px]">
            New Note
          </Badge>
        </div>

        <section className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb-lg overflow-hidden">
          <div className="h-2.5 bg-[var(--nb-orange)] border-b-2 border-[var(--nb-border)]" />

          <div className="p-6 sm:p-8 space-y-6">
            <div className="space-y-3 text-center sm:text-left">
              <div className="w-12 h-12 rounded-[4px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] shadow-nb-xs flex items-center justify-center mx-auto sm:mx-0">
                <Plus className="w-6 h-6 text-[#171717] stroke-[2.5]" />
              </div>
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                  Create Study Document
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 leading-relaxed">
                  Name your lecture, reading notes, or exam topic to open the AI study studio.
                </p>
              </div>
            </div>

            <form onSubmit={onSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label
                  htmlFor="title"
                  className="text-xs font-bold uppercase tracking-wider text-foreground"
                >
                  Document Title
                </Label>
                <Input
                  id="title"
                  placeholder="e.g., Cellular Respiration & ATP Cycle"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={isLoading}
                  required
                  autoFocus
                  className="h-11 text-sm"
                />
              </div>

              <div className="space-y-2">
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Quick fill examples
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {TOPIC_EXAMPLES.map((example) => (
                    <button
                      key={example}
                      type="button"
                      disabled={isLoading}
                      onClick={() => setTitle(example)}
                      className="px-2.5 py-1 rounded-[4px] border-2 border-[var(--nb-border-subtle)] bg-secondary hover:border-[var(--nb-border)] hover:bg-[var(--nb-orange)] hover:text-[#171717] text-[11px] font-semibold text-foreground transition-colors cursor-pointer"
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                <Button
                  type="submit"
                  disabled={isLoading || !title.trim()}
                  className="flex-1 h-10 text-xs font-bold gap-2"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Creating…</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Create Document</span>
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 px-5 text-xs font-bold"
                  asChild
                >
                  <Link href="/dashboard">Cancel</Link>
                </Button>
              </div>
            </form>

            <div className="pt-5 border-t-2 border-[var(--nb-border-subtle)] flex items-start gap-3">
              <div className="w-8 h-8 rounded-[4px] bg-[var(--nb-blue-soft)] border-2 border-[var(--nb-border)] flex items-center justify-center shrink-0">
                <Upload className="w-4 h-4 text-primary" />
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Once inside the editor, you can paste notes, import PDF files, or run summaries, flashcards, MCQs, mind maps, and Socratic tutoring.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
