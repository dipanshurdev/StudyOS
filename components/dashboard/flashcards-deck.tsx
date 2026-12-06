"use client";

import { useEffect } from "react";
import ReactMarkdown from "react-markdown";
import {
  CreditCard,
  ChevronRight,
  ThumbsDown,
  Minus,
  ThumbsUp,
  X,
  RotateCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
import type { FlashcardItem } from "./editor";

interface FlashcardsDeckProps {
  cards: FlashcardItem[];
  isPracticing: boolean;
  currentIndex: number;
  flipped: boolean;
  onStartPractice: () => void;
  onExitPractice: () => void;
  onFlip: () => void;
  onReview: (quality: number) => void;
  subtitle?: string;
}

export function FlashcardsDeck({
  cards,
  isPracticing,
  currentIndex,
  flipped,
  onStartPractice,
  onExitPractice,
  onFlip,
  onReview,
  subtitle = "Spaced repetition deck ready for SM-2 active recall practice.",
}: FlashcardsDeckProps) {
  const activeCard = cards[currentIndex];

  // Keyboard shortcuts during active flashcard practice
  useEffect(() => {
    if (!isPracticing || !activeCard) return;
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        onFlip();
      } else if (flipped && e.key === "1") {
        e.preventDefault();
        onReview(1);
      } else if (flipped && e.key === "2") {
        e.preventDefault();
        onReview(3);
      } else if (flipped && e.key === "3") {
        e.preventDefault();
        onReview(5);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isPracticing, activeCard, flipped, onFlip, onReview]);

  if (!cards || cards.length === 0) return null;

  if (isPracticing && activeCard) {
    const progressPct = ((currentIndex + 1) / cards.length) * 100;

    return (
      <div className="flex-1 flex flex-col justify-between gap-4">
        {/* Progress Header */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <Badge variant="secondary" className="font-mono text-[11px] shadow-none">
              Card {currentIndex + 1} / {cards.length}
            </Badge>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onExitPractice}
              className="h-7 px-2 text-xs gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Exit</span>
            </Button>
          </div>

          <div className="h-2.5 w-full rounded-[2px] bg-secondary border-2 border-[var(--nb-border)] overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Interactive Flip Card */}
        <button
          type="button"
          onClick={onFlip}
          aria-label={flipped ? "Flip card to prompt" : "Flip card to reveal answer"}
          className={cn(
            "flex-1 min-h-[230px] w-full rounded-[6px] border-2 border-[var(--nb-border)] p-6 flex flex-col items-center justify-center cursor-pointer transition-all shadow-nb hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-nb-lg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none text-center",
            flipped ? "bg-[var(--nb-blue-soft)]/50" : "bg-card"
          )}
        >
          <div className="flex items-center gap-2 mb-4">
            <Badge
              variant={flipped ? "sage" : "orange"}
              className="text-[10px] font-mono uppercase tracking-wider shadow-none"
            >
              {flipped ? "Answer" : "Prompt"}
            </Badge>
            <span className="text-[11px] text-muted-foreground font-mono flex items-center gap-1">
              <RotateCw className="w-3 h-3" />
              <span>Tap to flip</span>
            </span>
          </div>

          <div
            className={cn(
              "text-foreground leading-relaxed max-w-md",
              flipped
                ? "text-sm font-sans font-medium"
                : "font-display text-base sm:text-lg font-bold tracking-tight"
            )}
          >
            <ReactMarkdown>
              {flipped ? activeCard.back : activeCard.front}
            </ReactMarkdown>
          </div>
        </button>

        {/* SM-2 Recall Controls */}
        <div className="space-y-2 pt-1">
          {flipped ? (
            <div className="grid grid-cols-3 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onReview(1)}
                className="h-10 text-xs font-bold gap-1.5 bg-[var(--nb-coral)] text-[var(--nb-coral-foreground)] hover:opacity-95"
              >
                <ThumbsDown className="w-3.5 h-3.5" />
                <span>Hard</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onReview(3)}
                className="h-10 text-xs font-bold gap-1.5 bg-[var(--nb-orange)] text-[var(--nb-orange-foreground)] hover:opacity-95"
              >
                <Minus className="w-3.5 h-3.5" />
                <span>Good</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onReview(5)}
                className="h-10 text-xs font-bold gap-1.5 bg-[var(--nb-mint)] text-[var(--nb-mint-foreground)] hover:opacity-95"
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                <span>Easy</span>
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              className="w-full h-10 text-xs font-bold gap-2"
              onClick={onFlip}
            >
              <span>Reveal Answer</span>
              <Kbd className="hidden sm:inline-flex h-5 text-[10px] bg-card text-foreground">
                Space
              </Kbd>
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col gap-4">
      {/* Deck Hub Banner */}
      <div className="p-4 rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-[3px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] flex items-center justify-center shrink-0">
              <CreditCard className="w-3.5 h-3.5 text-[#171717]" />
            </div>
            <span className="font-display text-sm font-bold text-foreground">
              Flashcard Deck
            </span>
          </div>
          <Badge variant="brand" className="font-mono text-[11px] shadow-none">
            {cards.length} cards
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {subtitle}
        </p>
        <Button
          type="button"
          onClick={onStartPractice}
          className="w-full h-9.5 text-xs font-bold gap-2"
        >
          <span>Practice Deck ({cards.length} cards)</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Button>
      </div>

      {/* Unified Deck List (single bordered container, hairline dividers) */}
      <div className="flex-1 min-h-0 flex flex-col gap-2">
        <span className="font-eyebrow text-muted-foreground px-0.5">
          Cards in Deck
        </span>
        <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card divide-y divide-[var(--nb-border-subtle)] overflow-hidden">
          {cards.map((card, idx) => (
            <div key={card.id || idx} className="p-3.5 space-y-1.5 text-xs">
              <div className="flex items-start gap-2">
                <span className="font-mono text-[10px] font-bold text-primary shrink-0 mt-0.5">
                  Q{idx + 1}
                </span>
                <p className="font-semibold text-foreground leading-snug">
                  {card.front}
                </p>
              </div>
              <p className="text-muted-foreground pl-6 leading-relaxed">
                {card.back}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
