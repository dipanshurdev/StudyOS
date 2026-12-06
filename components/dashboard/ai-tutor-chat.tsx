"use client";

import { useRef } from "react";
import ReactMarkdown from "react-markdown";
import {
  MessageSquare,
  Send,
  Copy,
  ArrowRight,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface TutorMessage {
  role: "user" | "assistant";
  content: string;
}

interface AiTutorChatProps {
  messages: TutorMessage[];
  input: string;
  isGenerating: boolean;
  onInputChange: (val: string) => void;
  onSend: () => void;
  onClear?: () => void;
  chatEndRef: React.RefObject<HTMLDivElement | null>;
}

const STARTER_PROMPTS = [
  "What are the 3 core takeaways?",
  "Quiz me on key concepts",
  "Explain this intuitively with an analogy",
];

export function AiTutorChat({
  messages,
  input,
  isGenerating,
  onInputChange,
  onSend,
  onClear,
  chatEndRef,
}: AiTutorChatProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Response copied");
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Compact Session Bar when messages exist */}
      {messages.length > 0 && onClear && (
        <div className="px-4 py-2 border-b border-[var(--nb-border)]/15 bg-secondary/40 flex items-center justify-between text-xs shrink-0">
          <span className="font-mono text-[11px] font-semibold text-muted-foreground">
            {messages.length} {messages.length === 1 ? "message" : "messages"}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClear}
            className="h-6.5 px-2 text-[11px] gap-1 text-muted-foreground hover:text-foreground"
          >
            <Trash2 className="w-3 h-3" />
            <span>New chat</span>
          </Button>
        </div>
      )}

      {/* Message Stream */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
        {messages.length === 0 && !isGenerating && (
          <div className="h-full flex flex-col items-center justify-center text-center py-6 px-3">
            <div className="w-11 h-11 rounded-[4px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] shadow-nb-xs flex items-center justify-center mb-3.5">
              <MessageSquare className="w-5 h-5 text-[#171717]" />
            </div>
            <h3 className="font-display text-base font-bold text-foreground">
              Socratic AI Tutor
            </h3>
            <p className="text-xs text-muted-foreground mt-1 max-w-[260px] leading-relaxed">
              Ask questions about your active notes, drill key concepts, or request step-by-step analogies.
            </p>
            <div className="mt-5 flex flex-col gap-2 w-full max-w-[280px]">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => {
                    onInputChange(prompt);
                    inputRef.current?.focus();
                  }}
                  className="text-left text-xs px-3 py-2.5 rounded-[4px] border-2 border-[var(--nb-border)] bg-card text-foreground font-semibold shadow-nb-xs hover:bg-[var(--nb-orange)] hover:text-[#171717] hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-nb-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="truncate">{prompt}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, idx) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={idx}
              className={cn(
                "flex flex-col gap-1",
                isUser ? "items-end" : "items-start"
              )}
            >
              <div className="flex items-center gap-2 px-1">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {isUser ? "You" : "StudyOS Tutor"}
                </span>
                {!isUser && (
                  <button
                    type="button"
                    onClick={() => handleCopy(msg.content)}
                    aria-label="Copy tutor response"
                    className="text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div
                className={cn(
                  "max-w-[90%] rounded-[4px] px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed border-2 border-[var(--nb-border)] shadow-nb-xs",
                  isUser
                    ? "bg-primary text-primary-foreground font-semibold select-text"
                    : "bg-card text-foreground"
                )}
              >
                {isUser ? (
                  <p className="whitespace-pre-wrap select-text leading-relaxed font-sans text-primary-foreground">
                    {msg.content}
                  </p>
                ) : (
                  <div className="prose-ai text-xs sm:text-[13px] leading-relaxed text-foreground">
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isGenerating && (
          <div className="flex flex-col items-start gap-1">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground px-1">
              StudyOS Tutor
            </span>
            <div className="bg-card rounded-[4px] px-3.5 py-2.5 flex items-center gap-1.5 border-2 border-[var(--nb-border)] shadow-nb-xs">
              <span className="w-2 h-2 bg-primary rounded-[1px] animate-bounce [animation-delay:-0.3s]" />
              <span className="w-2 h-2 bg-primary rounded-[1px] animate-bounce [animation-delay:-0.15s]" />
              <span className="w-2 h-2 bg-primary rounded-[1px] animate-bounce" />
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Chat Input Bar */}
      <div className="p-3 sm:p-4 border-t-2 border-[var(--nb-border)] bg-card shrink-0">
        <div className="flex items-center gap-2">
          <Input
            ref={inputRef}
            value={input}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                onSend();
              }
            }}
            placeholder="Ask your tutor anything…"
            aria-label="Ask your AI tutor"
            className="flex-1 h-10 text-xs sm:text-sm"
          />
          <Button
            type="button"
            onClick={onSend}
            disabled={isGenerating || !input.trim()}
            size="icon"
            aria-label="Send message"
            className="h-10 w-10 shrink-0"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono text-muted-foreground">
          <span>Context-aware · Uses active notes</span>
          <Badge variant="secondary" className="px-1.5 py-0 text-[9px] shadow-none border">
            Enter ↵
          </Badge>
        </div>
      </div>
    </div>
  );
}
