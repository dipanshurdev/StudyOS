"use client";

import { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  CheckCircle2,
  XCircle,
  HelpCircle,
  MessageSquare,
  RotateCcw,
  Eye,
  FileText,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export interface QuizOption {
  letter: string; // 'a' | 'b' | 'c' | 'd'
  text: string;
}

export interface ParsedQuizQuestion {
  id: string;
  number: number;
  type: "mcq" | "short";
  prompt: string;
  options: QuizOption[];
  correctLetter?: string;
  answerText?: string;
  explanation?: string;
}

/**
 * Parses LLM-generated practice questions (following lib/ai.ts `questions` prompt:
 * numbered questions with a-d options for MCQs + short answer questions, optional
 * answer key / explanations) into structured items.
 * Falls back cleanly if format is unrecognized.
 */
export function parsePracticeQuestions(raw: string): ParsedQuizQuestion[] {
  if (!raw || typeof raw !== "string") return [];

  const text = raw.replace(/\r\n/g, "\n").trim();
  if (!text) return [];

  const lines = text.split("\n");

  // Extract trailing Answer Key block if present (e.g. "### Answer Key" or "**Answers:**")
  const trailingAnswers = new Map<
    number,
    { letter?: string; text?: string; explanation?: string }
  >();
  let bodyLines = lines;

  const answerSectionIdx = lines.findIndex((line) =>
    /^(?:#{1,4}\s*|\*{1,2})?(?:answer\s*key|answers|solutions)\b/i.test(
      line.trim()
    )
  );

  if (answerSectionIdx > 0) {
    bodyLines = lines.slice(0, answerSectionIdx);
    const keyLines = lines.slice(answerSectionIdx + 1);
    let currentKeyNum: number | null = null;
    for (const rawLine of keyLines) {
      const line = rawLine.trim();
      if (!line) continue;
      const keyMatch = line.match(
        /^(?:\*{1,2})?(?:Q(?:uestion)?\s*)?(\d+)[.):\]]\s*(?:\*{1,2})?\s*(.*)$/i
      );
      if (keyMatch) {
        currentKeyNum = Number(keyMatch[1]);
        const rest = keyMatch[2].trim();
        const letterMatch = rest.match(
          /^(?:Option\s*)?([a-d])(?:[.)\]\s:-]|$)(.*)$/i
        );
        if (letterMatch) {
          trailingAnswers.set(currentKeyNum, {
            letter: letterMatch[1].toLowerCase(),
            text: rest,
            explanation: letterMatch[2]?.replace(/^[-:–—\s]+/, "").trim() || undefined,
          });
        } else {
          trailingAnswers.set(currentKeyNum, { text: rest });
        }
      } else if (currentKeyNum !== null) {
        const prev = trailingAnswers.get(currentKeyNum) || {};
        trailingAnswers.set(currentKeyNum, {
          ...prev,
          explanation: prev.explanation ? `${prev.explanation} ${line}` : line,
        });
      }
    }
  }

  // Split body into question blocks using numbered question starters
  const blocks: { number: number; lines: string[] }[] = [];
  let currentBlock: { number: number; lines: string[] } | null = null;

  for (const rawLine of bodyLines) {
    const line = rawLine.trim();

    // Skip standalone section headings like "**Multiple Choice Questions:**"
    if (
      /^(?:#{1,4}\s*|\*{1,2})?(?:part\s*\d+|multiple[\s-]*choice(?:\s+questions?)?|short[\s-]*answer(?:\s+questions?)?)\s*:?\*{0,2}$/i.test(
        line
      )
    ) {
      continue;
    }

    // Match question start: "1. What is...", "**1. What is...**", "Q1: ...", "### Question 1: ..."
    const qMatch = line.match(
      /^(?:#{1,4}\s*)?(?:\*{1,2})?(?:Question\s+|Q\s*)?(\d+)[.)\]:]\s*(?:\*{1,2})?\s*(.+)$/i
    );

    // Avoid mistaking sub-items or answer lines for top-level questions if indented deeply
    const leadingSpaces = rawLine.length - rawLine.trimStart().length;
    if (qMatch && leadingSpaces < 3) {
      const qNum = Number(qMatch[1]);
      // Don't split if this is actually an inline number inside an explanation unless it looks like a new question
      if (
        !currentBlock ||
        qNum > currentBlock.number ||
        qNum === 1
      ) {
        if (currentBlock) blocks.push(currentBlock);
        currentBlock = {
          number: qNum,
          lines: [qMatch[2].replace(/^\*{1,2}|\*{1,2}$/g, "").trim()],
        };
        continue;
      }
    }

    if (currentBlock) {
      currentBlock.lines.push(line);
    }
  }
  if (currentBlock) blocks.push(currentBlock);

  const questions: ParsedQuizQuestion[] = [];

  for (const block of blocks) {
    const promptLines: string[] = [];
    const options: QuizOption[] = [];
    let correctLetter: string | undefined;
    let answerText: string | undefined;
    let explanation: string | undefined;

    for (const line of block.lines) {
      if (!line) continue;

      // Match inline option: "a) ...", "a. ...", "- a) ...", "**a)** ..."
      const optMatch = line.match(
        /^(?:[-*]\s*)?(?:\*{1,2})?\(?([a-d])\)?[.)\]:]\s*(?:\*{1,2})?\s*(.+)$/i
      );
      if (optMatch && !/^(?:answer|explanation|rationale)/i.test(line)) {
        const cleanOpt = optMatch[2]
          .replace(/\s*\((?:correct(?:\s+answer)?)\)\s*$/i, "")
          .trim();
        if (/\((?:correct(?:\s+answer)?)\)/i.test(optMatch[2])) {
          correctLetter = optMatch[1].toLowerCase();
        }
        options.push({
          letter: optMatch[1].toLowerCase(),
          text: cleanOpt,
        });
        continue;
      }

      // Match inline Answer: "**Answer:** b) ..." or "Correct Answer: B"
      const ansMatch = line.match(
        /^(?:\*{1,2})?(?:correct\s+)?answer(?:\*{1,2})?\s*[:\-]\s*(?:\*{1,2})?\s*(.+)$/i
      );
      if (ansMatch) {
        const ansVal = ansMatch[1].trim();
        const letterMatch = ansVal.match(
          /^(?:option\s*)?\(?([a-d])\)?(?:[.)\]:\s-]|$)(.*)$/i
        );
        if (letterMatch && options.length > 0) {
          correctLetter = letterMatch[1].toLowerCase();
          const remainder = letterMatch[2]?.replace(/^[-:–—\s]+/, "").trim();
          if (remainder) answerText = remainder;
        } else {
          answerText = ansVal;
        }
        continue;
      }

      // Match inline Explanation / Rationale
      const expMatch = line.match(
        /^(?:\*{1,2})?(?:explanation|rationale|why)(?:\*{1,2})?\s*[:\-]\s*(?:\*{1,2})?\s*(.+)$/i
      );
      if (expMatch) {
        explanation = expMatch[1].trim();
        continue;
      }

      if (options.length === 0 && !answerText && !explanation) {
        promptLines.push(line);
      } else if (explanation) {
        explanation = `${explanation} ${line}`;
      } else if (answerText) {
        answerText = `${answerText} ${line}`;
      }
    }

    const trailing = trailingAnswers.get(block.number);
    if (trailing) {
      if (!correctLetter && trailing.letter) correctLetter = trailing.letter;
      if (!answerText && trailing.text) answerText = trailing.text;
      if (!explanation && trailing.explanation) {
        explanation = trailing.explanation;
      }
    }

    const prompt = promptLines.join(" ").trim();
    if (!prompt) continue;

    questions.push({
      id: `q-${block.number}-${questions.length}`,
      number: block.number,
      type: options.length >= 2 ? "mcq" : "short",
      prompt,
      options,
      correctLetter,
      answerText,
      explanation,
    });
  }

  return questions;
}

interface PracticeQuizProps {
  source: string;
  onAskTutor?: (prompt: string) => void;
}

export function PracticeQuiz({ source, onAskTutor }: PracticeQuizProps) {
  const questions = useMemo(() => parsePracticeQuestions(source), [source]);
  const [selectedOptions, setSelectedOptions] = useState<
    Record<string, string>
  >({});
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [shortAnswers, setShortAnswers] = useState<Record<string, string>>({});
  const [showRaw, setShowRaw] = useState(false);

  if (questions.length === 0 || showRaw) {
    return (
      <div className="space-y-3">
        {questions.length > 0 && (
          <div className="flex justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowRaw(false)}
              className="h-7 text-xs gap-1.5"
            >
              <Sparkles className="w-3 h-3" />
              <span>Interactive Quiz</span>
            </Button>
          </div>
        )}
        <div className="prose-ai text-sm leading-relaxed text-foreground">
          <ReactMarkdown>{source}</ReactMarkdown>
        </div>
      </div>
    );
  }

  const mcqQuestions = questions.filter((q) => q.type === "mcq");
  const gradableMcqs = mcqQuestions.filter((q) => Boolean(q.correctLetter));
  const correctCount = gradableMcqs.filter(
    (q) => selectedOptions[q.id] === q.correctLetter
  ).length;
  const answeredGradable = gradableMcqs.filter((q) =>
    Boolean(selectedOptions[q.id])
  ).length;

  const handleReset = () => {
    setSelectedOptions({});
    setRevealedIds({});
    setShortAnswers({});
  };

  return (
    <div className="space-y-4">
      {/* Quiz Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[var(--nb-border)]/15">
        <div className="flex items-center gap-2">
          <Badge variant="brand" className="font-mono text-[10px]">
            {questions.length} Questions
          </Badge>
          {gradableMcqs.length > 0 && answeredGradable > 0 && (
            <Badge
              variant={
                correctCount === gradableMcqs.length ? "sage" : "orange"
              }
              className="font-mono text-[10px]"
            >
              Score: {correctCount}/{gradableMcqs.length}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {(Object.keys(selectedOptions).length > 0 ||
            Object.keys(revealedIds).length > 0) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="h-7 px-2 text-xs gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowRaw(true)}
            className="h-7 px-2 text-xs gap-1"
          >
            <FileText className="w-3 h-3" />
            <span>Raw</span>
          </Button>
        </div>
      </div>

      {/* Question Cards */}
      <div className="space-y-4">
        {questions.map((q) => {
          const picked = selectedOptions[q.id];
          const isRevealed = Boolean(revealedIds[q.id]);
          const hasKey = Boolean(q.correctLetter);
          const showMcqFeedback = Boolean(picked) && (hasKey || isRevealed);

          return (
            <div
              key={q.id}
              className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card p-4 shadow-nb-xs space-y-3"
            >
              {/* Question Header */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-[3px] bg-[var(--nb-orange)] text-[#171717] border-2 border-[var(--nb-border)] font-mono text-xs font-bold shrink-0">
                    {q.number}
                  </span>
                  <div className="text-sm font-semibold text-foreground leading-snug pt-0.5">
                    <ReactMarkdown>{q.prompt}</ReactMarkdown>
                  </div>
                </div>
                <Badge
                  variant="secondary"
                  className="text-[10px] font-mono uppercase shrink-0 shadow-none"
                >
                  {q.type === "mcq" ? "MCQ" : "Short"}
                </Badge>
              </div>

              {/* MCQ Options */}
              {q.type === "mcq" ? (
                <div className="space-y-2 pt-1">
                  {q.options.map((opt) => {
                    const isPicked = picked === opt.letter;
                    const isCorrect =
                      hasKey && q.correctLetter === opt.letter;
                    const isWrongPick = isPicked && hasKey && !isCorrect;

                    return (
                      <button
                        key={opt.letter}
                        type="button"
                        onClick={() =>
                          setSelectedOptions((prev) => ({
                            ...prev,
                            [q.id]: opt.letter,
                          }))
                        }
                        className={cn(
                          "w-full text-left flex items-start gap-2.5 px-3 py-2.5 rounded-[4px] border-2 text-xs sm:text-[13px] font-medium transition-all cursor-pointer",
                          showMcqFeedback && isCorrect
                            ? "bg-[var(--nb-mint)] text-[var(--nb-mint-foreground)] border-[var(--nb-border)] shadow-nb-xs font-bold"
                            : isWrongPick
                              ? "bg-[var(--nb-coral)] text-[var(--nb-coral-foreground)] border-[var(--nb-border)] font-bold"
                              : isPicked
                                ? "bg-[var(--nb-blue-soft)] text-foreground border-[var(--nb-border)] shadow-nb-xs font-bold"
                                : "bg-background border-[var(--nb-border)]/45 text-foreground hover:border-[var(--nb-border)] hover:bg-secondary/70"
                        )}
                      >
                        <span
                          className={cn(
                            "inline-flex items-center justify-center w-5 h-5 rounded border-[1.5px] border-[var(--nb-border)] font-mono text-[11px] font-bold uppercase shrink-0 mt-0.5",
                            isPicked || (showMcqFeedback && isCorrect)
                              ? "bg-card text-foreground"
                              : "bg-secondary text-foreground"
                          )}
                        >
                          {opt.letter}
                        </span>
                        <span className="flex-1 leading-snug">{opt.text}</span>
                        {showMcqFeedback && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                        )}
                        {isWrongPick && (
                          <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        )}
                      </button>
                    );
                  })}

                  {/* MCQ Feedback / Tutor Check Bar */}
                  {(picked || q.answerText || q.explanation) && (
                    <div className="pt-1.5 flex flex-wrap items-center justify-between gap-2">
                      {hasKey && picked ? (
                        <span className="text-xs font-bold flex items-center gap-1.5">
                          {picked === q.correctLetter ? (
                            <span className="text-emerald-700 dark:text-emerald-400">
                              Correct! Option {q.correctLetter?.toUpperCase()}
                            </span>
                          ) : (
                            <span className="text-rose-700 dark:text-rose-400">
                              Correct answer: Option{" "}
                              {q.correctLetter?.toUpperCase()}
                            </span>
                          )}
                        </span>
                      ) : !hasKey && picked ? (
                        <span className="text-xs text-muted-foreground font-medium flex items-center gap-1">
                          <HelpCircle className="w-3.5 h-3.5 text-primary" />
                          Selected option {picked.toUpperCase()}
                        </span>
                      ) : (
                        <span />
                      )}

                      <div className="flex items-center gap-1.5 ml-auto">
                        {(q.answerText || q.explanation) && !isRevealed && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setRevealedIds((prev) => ({
                                ...prev,
                                [q.id]: true,
                              }))
                            }
                            className="h-7 px-2.5 text-[11px] gap-1"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Show explanation</span>
                          </Button>
                        )}
                        {onAskTutor && (
                          <Button
                            type="button"
                            variant="accent"
                            size="sm"
                            onClick={() =>
                              onAskTutor(
                                picked
                                  ? `For practice question ${q.number}: "${q.prompt}" — I chose option "${picked.toUpperCase()}) ${
                                      q.options.find((o) => o.letter === picked)
                                        ?.text || ""
                                    }". Is that correct and why?`
                                  : `Walk me through practice question ${q.number}: "${q.prompt}"`
                              )
                            }
                            className="h-7 px-2.5 text-[11px] gap-1"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>{picked ? "Check with Tutor" : "Ask Tutor"}</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  )}

                  {(isRevealed || (hasKey && picked)) &&
                    (q.explanation || q.answerText) && (
                      <div className="mt-2 p-3 rounded-[4px] border-2 border-[var(--nb-border)] bg-secondary/70 text-xs text-foreground leading-relaxed space-y-1">
                        {q.answerText && (
                          <p className="font-bold">Answer: {q.answerText}</p>
                        )}
                        {q.explanation && (
                          <p className="text-muted-foreground">{q.explanation}</p>
                        )}
                      </div>
                    )}
                </div>
              ) : (
                /* Short Answer Question */
                <div className="space-y-2.5 pt-1">
                  <Textarea
                    value={shortAnswers[q.id] || ""}
                    onChange={(e) =>
                      setShortAnswers((prev) => ({
                        ...prev,
                        [q.id]: e.target.value,
                      }))
                    }
                    placeholder="Draft your answer here to test recall…"
                    rows={2}
                    className="min-h-[68px] text-xs bg-background"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {(q.answerText || q.explanation) && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setRevealedIds((prev) => ({
                            ...prev,
                            [q.id]: !prev[q.id],
                          }))
                        }
                        className="h-7 px-2.5 text-[11px] gap-1"
                      >
                        <Eye className="w-3 h-3" />
                        <span>
                          {isRevealed ? "Hide answer" : "Reveal guidance"}
                        </span>
                      </Button>
                    )}
                    {onAskTutor && (
                      <Button
                        type="button"
                        variant="accent"
                        size="sm"
                        onClick={() => {
                          const userDraft = shortAnswers[q.id]?.trim();
                          onAskTutor(
                            userDraft
                              ? `Grade my answer to question ${q.number}: "${q.prompt}"\n\nMy answer: "${userDraft}"`
                              : `Help me answer question ${q.number}: "${q.prompt}"`
                          );
                        }}
                        className="h-7 px-2.5 text-[11px] gap-1 ml-auto"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span>
                          {shortAnswers[q.id]?.trim()
                            ? "Grade with Tutor"
                            : "Ask Tutor"}
                        </span>
                      </Button>
                    )}
                  </div>
                  {isRevealed && (q.answerText || q.explanation) && (
                    <div className="p-3 rounded-[4px] border-2 border-[var(--nb-border)] bg-secondary/70 text-xs text-foreground leading-relaxed space-y-1">
                      {q.answerText && (
                        <p className="font-semibold">{q.answerText}</p>
                      )}
                      {q.explanation && (
                        <p className="text-muted-foreground">{q.explanation}</p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
