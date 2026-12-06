"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Sparkles, Plus, BookOpen, BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";

interface MobileBottomNavProps {
  onOpenNewDoc?: () => void;
  onOpenDocuments?: () => void;
}

export function MobileBottomNav({ onOpenNewDoc, onOpenDocuments }: MobileBottomNavProps) {
  const pathname = usePathname();

  const handleNewDoc = () => {
    if (onOpenNewDoc) {
      onOpenNewDoc();
    } else {
      window.dispatchEvent(new CustomEvent("open-create-document"));
    }
  };

  const handleOpenDocs = () => {
    if (onOpenDocuments) {
      onOpenDocuments();
    } else {
      window.dispatchEvent(new CustomEvent("open-mobile-nav"));
    }
  };

  const isHome = pathname === "/dashboard";
  const isAnalytics = pathname === "/dashboard/analytics";

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-background border-t-2 border-[var(--nb-border)] grid grid-cols-5 items-center h-16 px-1.5 safe-area-pb"
    >
      {/* 1. Home / Workspace */}
      <Link
        href="/dashboard"
        className={cn(
          "flex flex-col items-center justify-center h-12 rounded-[4px] py-1 text-xs font-semibold transition-all touch-manipulation",
          isHome
            ? "text-primary font-bold"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        <Home className={cn("w-4.5 h-4.5 mb-0.5", isHome ? "stroke-[2.4px]" : "opacity-80")} />
        <span className="text-[10px] tracking-tight">Home</span>
      </Link>

      {/* 2. AI Studio */}
      <a
        href="#ai-studio"
        onClick={(e) => {
          if (pathname === "/dashboard") {
            const el = document.getElementById("ai-studio");
            if (el) {
              e.preventDefault();
              el.scrollIntoView({ behavior: "smooth" });
            }
          }
        }}
        className="flex flex-col items-center justify-center h-12 rounded-[4px] py-1 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors touch-manipulation"
      >
        <Sparkles className="w-4.5 h-4.5 mb-0.5 opacity-80" />
        <span className="text-[10px] tracking-tight">Studio</span>
      </a>

      {/* 3. Center Floating Action Button: + New Document */}
      <div className="flex items-center justify-center -mt-4">
        <button
          type="button"
          onClick={handleNewDoc}
          aria-label="Create new document"
          className="w-12 h-11 rounded-[4px] bg-primary text-primary-foreground border-2 border-[var(--nb-border)] shadow-nb-xs flex items-center justify-center hover:-translate-y-[1px] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all touch-manipulation cursor-pointer"
        >
          <Plus className="w-5 h-5 stroke-[2.5]" />
        </button>
      </div>

      {/* 4. Documents / Library */}
      <button
        type="button"
        onClick={handleOpenDocs}
        className="flex flex-col items-center justify-center h-12 rounded-[4px] py-1 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors touch-manipulation cursor-pointer"
      >
        <BookOpen className="w-4.5 h-4.5 mb-0.5 opacity-80" />
        <span className="text-[10px] tracking-tight">Library</span>
      </button>

      {/* 5. Analytics */}
      <Link
        href="/dashboard/analytics"
        className={cn(
          "flex flex-col items-center justify-center h-12 rounded-[4px] py-1 text-xs font-semibold transition-all touch-manipulation",
          isAnalytics
            ? "text-primary font-bold"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        <BarChart3 className={cn("w-4.5 h-4.5 mb-0.5", isAnalytics ? "stroke-[2.4px]" : "opacity-80")} />
        <span className="text-[10px] tracking-tight">Analytics</span>
      </Link>
    </nav>
  );
}
