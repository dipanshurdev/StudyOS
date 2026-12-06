import Link from "next/link";
import {
  ArrowRight,
  Check,
  GitBranch,
  Layers,
  ListChecks,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface HeroAction {
  text: string;
  url: string;
}

interface Hero7Props {
  primary?: HeroAction;
  secondary?: HeroAction;
}

const AI_ACTIONS = [
  { label: "Summarize", icon: Sparkles, active: true },
  { label: "Flashcards", icon: Layers, active: false },
  { label: "Practice", icon: ListChecks, active: false },
  { label: "Mind map", icon: GitBranch, active: false },
];

const Hero7 = ({
  primary = { text: "Get started free", url: "/login" },
  secondary = { text: "Watch demo", url: "#demo" },
}: Hero7Props) => {
  return (
    <section className="px-4 sm:px-6 pt-12 pb-16 md:pt-18 md:pb-24">
      <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
        {/* Left — Editorial Marketing Pitch */}
        <div className="max-w-xl space-y-6 min-w-0">
          <Badge variant="orange" className="font-mono text-[11px] px-3 py-1">
            AI Study Workspace
          </Badge>

          <h1 className="font-display text-3xl sm:text-5xl lg:text-[54px] font-bold leading-[1.08] tracking-tight text-foreground">
            Turn any material into{" "}
            <span className="inline-block bg-[var(--nb-orange)] text-[#171717] px-2 py-0.5 rounded-[4px] border-2 border-[var(--nb-border)] shadow-nb-xs">
              exam-ready
            </span>{" "}
            notes in minutes.
          </h1>

          <p className="text-base sm:text-lg leading-relaxed text-muted-foreground">
            Drop in lecture notes, PDFs, or textbooks. StudyOS extracts key takeaways, generates SM-2 flashcards, builds practice quizzes, and tutors you step-by-step.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <Button asChild size="lg" className="h-11 px-6 text-sm font-bold gap-2">
              <Link href={primary.url}>
                <span>{primary.text}</span>
                <ArrowRight className="size-4" />
              </Link>
            </Button>
            {secondary ? (
              <Button
                asChild
                variant="outline"
                size="lg"
                className="h-11 px-6 text-sm font-bold"
              >
                <Link href={secondary.url}>{secondary.text}</Link>
              </Button>
            ) : null}
          </div>

          <dl className="grid grid-cols-3 rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb-xs divide-x-2 divide-[var(--nb-border-subtle)] overflow-hidden">
            {[
              { value: "10/day", label: "Free AI actions" },
              { value: "6 Tools", label: "Per document" },
              { value: "PDF", label: "Instant import" },
            ].map((stat) => (
              <div key={stat.label} className="p-3.5 sm:p-4">
                <dt className="font-mono text-base sm:text-lg font-bold tabular-nums text-foreground">
                  {stat.value}
                </dt>
                <dd className="mt-0.5 text-[11px] font-medium text-muted-foreground">
                  {stat.label}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Right — Tactile Study Workspace Preview */}
        <ProductPreview />
      </div>
    </section>
  );
};

function ProductPreview() {
  return (
    <div className="relative min-w-0">
      <div
        className="overflow-hidden rounded-[6px] border-2 border-[var(--nb-border)] bg-card shadow-nb-lg"
        role="img"
        aria-label="StudyOS turning a biology chapter into an AI summary and a flashcard"
      >
        {/* Document Header Bar */}
        <div className="flex items-center gap-2 border-b-2 border-[var(--nb-border)] bg-[var(--nb-sidebar)] px-4 py-3">
          <div className="flex gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-[2px] border border-[var(--nb-border)] bg-[var(--nb-orange)]" />
            <span className="size-2.5 rounded-[2px] border border-[var(--nb-border)] bg-primary" />
            <span className="size-2.5 rounded-[2px] border border-[var(--nb-border)] bg-card" />
          </div>
          <span className="ml-2 truncate font-display text-xs font-bold text-foreground">
            Biology · Ch. 12 — Cell Division
          </span>
          <Badge variant="secondary" className="ml-auto font-mono text-[10px] shadow-none shrink-0">
            2,410 words
          </Badge>
        </div>

        {/* AI Action Bar */}
        <div className="flex flex-wrap gap-1.5 border-b-2 border-[var(--nb-border-subtle)] bg-secondary/50 px-4 py-3">
          {AI_ACTIONS.map(({ label, icon: Icon, active }) => (
            <span
              key={label}
              className={
                active
                  ? "inline-flex items-center gap-1.5 rounded-[4px] border-2 border-[var(--nb-border)] bg-primary px-2.5 py-1 text-xs font-bold text-primary-foreground shadow-[1px_1px_0_0_var(--nb-shadow-color)]"
                  : "inline-flex items-center gap-1.5 rounded-[4px] border-2 border-[var(--nb-border-subtle)] bg-card px-2.5 py-1 text-xs font-semibold text-muted-foreground"
              }
            >
              <Icon className="size-3.5" />
              {label}
            </span>
          ))}
        </div>

        {/* Generated Result */}
        <div className="space-y-4 p-4 sm:p-5">
          <div>
            <p className="mb-2 font-mono text-[11px] font-bold uppercase tracking-wider text-primary">
              Key Summary
            </p>
            <ul className="space-y-2">
              {[
                "Mitosis produces two genetically identical diploid cells for growth and repair.",
                "Meiosis produces four genetically distinct haploid gametes.",
                "Crossing over in prophase I drives genetic variation.",
              ].map((line) => (
                <li
                  key={line}
                  className="flex gap-2 text-xs sm:text-sm leading-relaxed text-foreground"
                >
                  <Check className="mt-0.5 size-4 shrink-0 text-primary stroke-[2.5]" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Flashcard */}
          <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-[var(--nb-orange)]/15 p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Flashcard 1 / 12
              </span>
              <Badge variant="orange" className="font-mono text-[10px]">
                Review today
              </Badge>
            </div>
            <p className="font-display text-sm font-bold text-foreground">
              What separates during anaphase of mitosis?
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Sister chromatids are pulled to opposite poles of the cell.
            </p>
          </div>
        </div>
      </div>

      {/* Honest status caption */}
      <div className="mt-3 flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
        <span className="size-2 rounded-full bg-emerald-500 border border-[var(--nb-border)]" aria-hidden="true" />
        <span>Generated directly from your active notes in seconds</span>
      </div>
    </div>
  );
}

export { Hero7 };
