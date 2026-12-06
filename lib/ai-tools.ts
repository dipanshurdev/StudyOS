import {
  Sparkles,
  Brain,
  FileText,
  CreditCard,
  GitBranch,
  MessageSquare,
  type LucideIcon,
} from "lucide-react";

export type AiAction =
  | "summarize"
  | "explain"
  | "questions"
  | "flashcards"
  | "mindmap"
  | "chat";

export interface AiToolDefinition {
  value: AiAction;
  label: string;
  shortLabel: string;
  sidebarLabel: string;
  icon: LucideIcon;
  description: string;
  buttonLabel: string;
}

export const AI_ACTIONS: AiToolDefinition[] = [
  {
    value: "summarize",
    label: "Synthesizer",
    shortLabel: "Summary",
    sidebarLabel: "Summary",
    icon: Sparkles,
    description: "Extract core thesis, executive summary, and key takeaways.",
    buttonLabel: "Synthesize Notes",
  },
  {
    value: "explain",
    label: "Concept Explainer",
    shortLabel: "Explain",
    sidebarLabel: "Explain",
    icon: Brain,
    description: "Break complex ideas down using analogies and first principles.",
    buttonLabel: "Explain Concepts",
  },
  {
    value: "flashcards",
    label: "Flashcards",
    shortLabel: "Cards",
    sidebarLabel: "Flashcards",
    icon: CreditCard,
    description: "Create an SM-2 spaced repetition deck for long-term retention.",
    buttonLabel: "Build Card Deck",
  },
  {
    value: "questions",
    label: "Practice Exam",
    shortLabel: "Exam",
    sidebarLabel: "MCQs",
    icon: FileText,
    description: "Generate challenging active recall questions and test scenarios.",
    buttonLabel: "Generate Questions",
  },
  {
    value: "mindmap",
    label: "Concept Mind Map",
    shortLabel: "Mind Map",
    sidebarLabel: "Mind Map",
    icon: GitBranch,
    description: "Map concept hierarchy and structural relationships visually.",
    buttonLabel: "Generate Mind Map",
  },
  {
    value: "chat",
    label: "Socratic AI Tutor",
    shortLabel: "AI Tutor",
    sidebarLabel: "AI Tutor",
    icon: MessageSquare,
    description: "Interactive conversation, deep questions, and concept drills.",
    buttonLabel: "Chat with Tutor",
  },
];

export const VALID_AI_ACTION_SET = new Set<AiAction>(
  AI_ACTIONS.map((t) => t.value)
);

export const DEFAULT_PINNED_TOOLS: AiAction[] = [
  "summarize",
  "flashcards",
  "chat",
];

export function getAiToolByAction(
  action: AiAction
): AiToolDefinition | undefined {
  return AI_ACTIONS.find((t) => t.value === action);
}
