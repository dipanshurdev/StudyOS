import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronRight,
  Crown,
  GitBranch,
  Layers,
  LayoutDashboard,
  Linkedin,
  ListChecks,
  LogOut,
  MessageSquare,
  Quote,
  Shield,
  Sparkles,
  Twitter,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LandingThemeToggle } from "@/components/landing/theme-toggle";
import { createClient } from "@/lib/supabase/server";
import { enterpriseMailto, proMailto } from "@/lib/data";
import Hero from "@/components/pages/Hero";

export const dynamic = "force-dynamic";
const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://studyos.app";
const founderEmail = "dipanshurdev@gmail.com";

export default async function LandingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="relative isolate min-h-screen bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-[4px] focus:border-2 focus:border-[var(--nb-border)] focus:bg-[var(--nb-orange)] focus:px-3 focus:py-2 focus:text-xs focus:font-bold focus:text-[#171717]"
      >
        Skip to content
      </a>

      {/* Public Top Navigation */}
      <nav className="sticky top-0 z-50 border-b-2 border-[var(--nb-border)] bg-background">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-8 h-8 rounded-[4px] bg-primary border-2 border-[var(--nb-border)] shadow-nb-xs flex items-center justify-center">
              <Image
                src="/logo.png"
                alt="StudyOS Logo"
                width={20}
                height={20}
                priority
                className="w-4.5 h-4.5 object-contain"
              />
            </div>
            <span className="font-display font-bold text-base sm:text-lg text-foreground tracking-tight">
              Study<span className="text-primary">OS</span>
            </span>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <Link href="#features" className="hidden md:inline-flex">
              <Button variant="ghost" size="sm" className="text-xs font-semibold">
                Features
              </Button>
            </Link>
            <Link href="#testimonials" className="hidden md:inline-flex">
              <Button variant="ghost" size="sm" className="text-xs font-semibold">
                Reviews
              </Button>
            </Link>
            <Link href="/pricing" className="hidden sm:inline-flex">
              <Button variant="ghost" size="sm" className="text-xs font-semibold">
                Pricing
              </Button>
            </Link>
            <LandingThemeToggle />
            {user ? (
              <>
                <Link href="/dashboard">
                  <Button size="sm" className="gap-1.5 text-xs font-bold">
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    <span>Dashboard</span>
                  </Button>
                </Link>
                <form action="/auth/signout" method="post" className="hidden sm:inline-flex">
                  <Button
                    type="submit"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs font-bold"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign out</span>
                  </Button>
                </form>
              </>
            ) : (
              <>
                <Link href="/login" className="hidden sm:inline-flex">
                  <Button variant="outline" size="sm" className="text-xs font-bold">
                    Sign in
                  </Button>
                </Link>
                <Link href="/login">
                  <Button size="sm" className="gap-1 text-xs font-bold">
                    <span>Get started free</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main id="main-content" className="relative">
        {/* Hero */}
        <Hero user={user} />

        {/* Audience Strip */}
        <section className="border-y-2 border-[var(--nb-border)] bg-[var(--nb-sidebar)] px-4 sm:px-6 py-10 md:py-12">
          <div className="max-w-6xl mx-auto">
            <p className="text-center font-mono text-xs font-bold text-muted-foreground uppercase tracking-wider mb-5">
              Built for every kind of studying
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {[
                "University courses",
                "Medical prep",
                "Engineering exams",
                "MBA & GMAT",
                "Bootcamp cohorts",
              ].map((item) => (
                <div
                  key={item}
                  className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb-xs px-3 py-2.5 text-center font-display text-xs sm:text-sm font-bold text-foreground"
                >
                  {item}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Demo Video */}
        <section id="demo" className="px-4 sm:px-6 py-16 md:py-22 scroll-mt-20">
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="text-center space-y-2">
              <Badge variant="outline" className="font-mono text-[11px]">
                Product Walkthrough
              </Badge>
              <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground tracking-tight">
                See StudyOS in action
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                Watch how to turn raw notes into summaries, flashcards, mind maps, and quizzes.
              </p>
            </div>

            <div className="relative w-full rounded-[6px] overflow-hidden border-2 border-[var(--nb-border)] bg-card shadow-nb-lg aspect-video">
              <iframe
                src="https://www.youtube.com/embed/46QiU7G-M9Y?rel=0&modestbranding=1"
                title="StudyOS - Demo video"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                className="absolute inset-0 w-full h-full"
              />
            </div>

            <p className="text-center font-mono text-xs text-muted-foreground">
              <a
                href="https://www.youtube.com/watch?v=46QiU7G-M9Y"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4 hover:text-foreground transition-colors font-semibold"
              >
                Watch full walkthrough on YouTube →
              </a>
            </p>
          </div>
        </section>

        {/* Peerlist Launchpad Banner */}
        <section className="border-y-2 border-[var(--nb-border)] bg-[var(--nb-sidebar)] px-4 sm:px-6 py-12 md:py-16">
          <div className="max-w-4xl mx-auto text-center space-y-4">
            <p className="font-mono text-xs font-bold text-muted-foreground uppercase tracking-wider">
              As seen on
            </p>
            <a
              href="https://peerlist.io/launchpad"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block rounded-[4px] border-2 border-[var(--nb-border)] shadow-nb overflow-hidden transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="StudyOS on Peerlist Launchpad"
            >
              <Image
                src="/peerlist-launchpad.png"
                alt="StudyOS - Study Smarter with AI. Live on Peerlist Launchpad."
                className="w-full max-w-2xl mx-auto object-contain bg-card"
                width={672}
                height={280}
              />
            </a>
          </div>
        </section>

        {/* Features Section */}
        <section
          id="features"
          className="px-4 sm:px-6 py-16 md:py-24 scroll-mt-20"
        >
          <div className="max-w-6xl mx-auto space-y-10">
            <div className="max-w-2xl space-y-3">
              <Badge variant="orange" className="font-mono text-[11px]">
                Everything in one workspace
              </Badge>
              <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-bold text-foreground tracking-tight leading-[1.08]">
                Six tools that work on the{" "}
                <span className="text-primary">same document</span>
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Import once, then summarize, drill, and review from a single source of truth. No re-uploading, no context switching.
              </p>
            </div>

            {/* Lead 2 Capabilities */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb p-6 md:p-7 space-y-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-[4px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] shadow-nb-xs flex items-center justify-center shrink-0">
                    <Sparkles className="size-5 text-[#171717]" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-foreground">
                    AI summaries
                  </h3>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Condense chapters and papers into exam-focused notes. Every takeaway traces back cleanly to your study material.
                </p>
                <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-secondary/50 p-4 space-y-2.5">
                  {[
                    "Photosynthesis converts light into chemical energy.",
                    "Light reactions occur in the thylakoid membrane.",
                    "The Calvin cycle fixes CO\u2082 into glucose.",
                  ].map((line) => (
                    <div
                      key={line}
                      className="flex gap-2.5 text-xs sm:text-sm text-foreground"
                    >
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span>{line}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb p-6 md:p-7 space-y-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-[4px] bg-[var(--nb-blue-soft)] border-2 border-[var(--nb-border)] shadow-nb-xs flex items-center justify-center shrink-0">
                    <MessageSquare className="size-5 text-primary" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-foreground">
                    AI tutor chat
                  </h3>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Stuck on a concept? Ask in plain English and get grounded explanations, analogies, and follow-up drills.
                </p>
                <div className="space-y-2.5">
                  <div className="ml-auto max-w-[82%] rounded-[4px] border-2 border-[var(--nb-border)] bg-primary px-4 py-2.5 text-xs sm:text-sm font-semibold text-primary-foreground shadow-nb-xs">
                    Explain the Calvin cycle simply.
                  </div>
                  <div className="max-w-[86%] rounded-[4px] border-2 border-[var(--nb-border)] bg-secondary px-4 py-2.5 text-xs sm:text-sm text-foreground">
                    It&rsquo;s the &ldquo;sugar factory&rdquo; of photosynthesis — using ATP and NADPH from light reactions to turn CO₂ into glucose.
                  </div>
                </div>
              </div>
            </div>

            {/* Partitioned Grid of Remaining 4 Capabilities */}
            <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y-2 lg:divide-y-0 lg:divide-x-2 divide-[var(--nb-border-subtle)] overflow-hidden">
              {[
                {
                  title: "Smart flashcards",
                  description:
                    "Auto-generated cards with SM-2 spaced repetition that schedules every review.",
                  icon: Layers,
                },
                {
                  title: "Practice questions",
                  description:
                    "Interactive MCQs and short-answer prompts graded directly against your notes.",
                  icon: ListChecks,
                },
                {
                  title: "Mind maps",
                  description:
                    "Turn dense topics into visual hierarchies and explore branches in tutor chat.",
                  icon: GitBranch,
                },
                {
                  title: "Study analytics",
                  description:
                    "Streaks, activity charts, and daily action tracking so you stay consistent.",
                  icon: BarChart3,
                },
              ].map((feature) => {
                const Icon = feature.icon;
                return (
                  <div key={feature.title} className="p-6 space-y-3">
                    <div className="w-9 h-9 rounded-[4px] border-2 border-[var(--nb-border)] bg-[var(--nb-blue-soft)] flex items-center justify-center">
                      <Icon className="size-4.5 text-primary" />
                    </div>
                    <h3 className="font-display text-base font-bold text-foreground">
                      {feature.title}
                    </h3>
                    <p className="text-muted-foreground text-xs sm:text-sm leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="border-y-2 border-[var(--nb-border)] bg-[var(--nb-sidebar)] px-4 sm:px-6 py-16 md:py-22">
          <div className="max-w-6xl mx-auto space-y-12">
            <div className="text-center space-y-3 max-w-2xl mx-auto">
              <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground tracking-tight">
                From notes to exam-ready in three steps
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                No setup. No learning curve. Start studying in under a minute.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  step: "01",
                  title: "Add your material",
                  description:
                    "Upload a PDF, paste lecture notes, or type directly. One workspace keeps everything organized.",
                },
                {
                  step: "02",
                  title: "Pick your AI tool",
                  description:
                    "Summarize, build flashcards, drill MCQs, map concepts, or open the Socratic tutor.",
                },
                {
                  step: "03",
                  title: "Study and track",
                  description:
                    "Review spaced-repetition cards daily and monitor streaks in your analytics dashboard.",
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb p-6 space-y-4"
                >
                  <span className="inline-flex items-center justify-center px-3 py-1 rounded-[3px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] font-mono text-xs font-bold text-[#171717]">
                    STEP {item.step}
                  </span>
                  <h3 className="font-display text-xl font-bold text-foreground">
                    {item.title}
                  </h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing Preview */}
        <section className="px-4 sm:px-6 py-16 md:py-24 bg-background">
          <div className="max-w-5xl mx-auto space-y-12">
            <div className="text-center space-y-3 max-w-xl mx-auto">
              <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground tracking-tight">
                Pricing that scales with you
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                Start free. No hidden fees. Upgrade when you need more — cancel anytime.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
              {/* Free Plan */}
              <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb p-6 sm:p-7 space-y-6">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <Zap className="w-4.5 h-4.5 text-foreground" />
                    <h3 className="font-display text-xl font-bold text-foreground">
                      Free
                    </h3>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Try everything. No card required.
                  </p>
                </div>
                <div className="pb-4 border-b-2 border-[var(--nb-border-subtle)]">
                  <span className="font-display text-4xl font-bold text-foreground">
                    $0
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">
                    /month
                  </span>
                </div>
                <ul className="space-y-2.5">
                  {[
                    "10 AI actions per day",
                    "Unlimited documents",
                    "Summaries & explanations",
                    "Practice questions",
                    "PDF import",
                    "Study analytics & streaks",
                    "Email support",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm">
                      <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                      <span className="text-foreground/90">{item}</span>
                    </li>
                  ))}
                </ul>
                <Link href="/login" className="block pt-1">
                  <Button variant="outline" className="w-full h-10 text-xs font-bold">
                    Get started free
                  </Button>
                </Link>
              </div>

              {/* Pro Plan */}
              <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb-lg overflow-hidden md:-mt-2">
                <div className="bg-[var(--nb-orange)] border-b-2 border-[var(--nb-border)] px-4 py-2 flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#171717]">
                    Most Popular
                  </span>
                  <Crown className="w-4 h-4 text-[#171717]" />
                </div>
                <div className="p-6 sm:p-7 space-y-6">
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <Crown className="w-4.5 h-4.5 text-primary" />
                      <h3 className="font-display text-xl font-bold text-foreground">
                        Pro
                      </h3>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      For students who mean business.
                    </p>
                  </div>
                  <div className="pb-4 border-b-2 border-[var(--nb-border-subtle)]">
                    <span className="font-display text-4xl font-bold text-foreground">
                      $9
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">
                      /month
                    </span>
                  </div>
                  <ul className="space-y-2.5">
                    {[
                      "Unlimited AI actions",
                      "Advanced flashcards with spaced repetition",
                      "AI-generated mind maps",
                      "AI tutor chat (unlimited)",
                      "Custom study plans",
                      "Export to PDF, DOCX, Markdown",
                      "Advanced analytics & insights",
                      "Priority support",
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm">
                        <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                        <span className="text-foreground font-medium">{item}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="space-y-2 pt-1">
                    <Button asChild className="w-full h-10 text-xs font-bold">
                      <a href={proMailto}>Contact founder for Pro</a>
                    </Button>
                    <p className="text-center font-mono text-[10px] text-muted-foreground">
                      Manual onboarding available while payments launch
                    </p>
                  </div>
                </div>
              </div>

              {/* Enterprise Plan */}
              <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb p-6 sm:p-7 space-y-6">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <Building2 className="w-4.5 h-4.5 text-foreground" />
                    <h3 className="font-display text-xl font-bold text-foreground">
                      Enterprise
                    </h3>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    For teams & institutions.
                  </p>
                </div>
                <div className="pb-4 border-b-2 border-[var(--nb-border-subtle)]">
                  <span className="font-display text-4xl font-bold text-foreground">
                    Custom
                  </span>
                </div>
                <ul className="space-y-2.5">
                  {[
                    "Everything in Pro",
                    "Team collaboration & sharing",
                    "Admin dashboard & analytics",
                    "Custom AI model configuration",
                    "SSO & advanced security",
                    "Dedicated account manager",
                    "SLA guarantee (99.9% uptime)",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm">
                      <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                      <span className="text-foreground/90">{item}</span>
                    </li>
                  ))}
                </ul>
                <Button asChild variant="outline" className="w-full h-10 text-xs font-bold">
                  <a href={enterpriseMailto}>Contact founder</a>
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Student Outcomes */}
        <section
          id="testimonials"
          className="border-y-2 border-[var(--nb-border)] bg-[var(--nb-sidebar)] px-4 sm:px-6 py-16 md:py-22"
        >
          <div className="max-w-6xl mx-auto space-y-10">
            <div className="text-center space-y-2 max-w-2xl mx-auto">
              <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground tracking-tight">
                Why students keep using StudyOS
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                Common outcomes from early users across daily revision and exam prep.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                {
                  quote:
                    "Large notes become structured summaries faster, so students spend more time revising and less time formatting.",
                  name: "Faster revision",
                  role: "Most mentioned benefit",
                },
                {
                  quote:
                    "The tutor mode helps break difficult topics into simpler explanations with examples and follow-up questions.",
                  name: "Better understanding",
                  role: "Concept clarity",
                },
                {
                  quote:
                    "Practice mode helps identify weak areas early, making revision plans more focused before exams.",
                  name: "Focused practice",
                  role: "Exam preparation",
                },
              ].map((item) => (
                <article
                  key={item.name}
                  className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb-xs p-6 space-y-4"
                >
                  <div className="w-8 h-8 rounded-[4px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] flex items-center justify-center">
                    <Quote className="w-4 h-4 text-[#171717]" />
                  </div>
                  <p className="text-sm leading-relaxed text-foreground">
                    {item.quote}
                  </p>
                  <div className="pt-2 border-t border-[var(--nb-border-subtle)] text-xs">
                    <p className="font-display font-bold text-foreground">
                      {item.name}
                    </p>
                    <p className="font-mono text-muted-foreground mt-0.5">
                      {item.role}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="px-4 sm:px-6 py-16 md:py-22 bg-background">
          <div className="max-w-4xl mx-auto space-y-8">
            <div className="text-center space-y-2">
              <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground tracking-tight">
                Frequently asked questions
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                Everything students ask before switching to StudyOS.
              </p>
            </div>

            <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb divide-y-2 divide-[var(--nb-border-subtle)] overflow-hidden">
              {[
                {
                  q: "Is StudyOS really free to start?",
                  a: "Yes. You get 10 AI actions per day on the free plan, with no credit card required.",
                },
                {
                  q: "Can I upload PDFs and lecture notes?",
                  a: "Yes. Upload PDFs, paste notes, or write directly and generate summaries, questions, and flashcards instantly.",
                },
                {
                  q: "Is my study data private?",
                  a: "Your workspace is private by default. We use secure infrastructure and never sell your personal data.",
                },
                {
                  q: "Who is StudyOS for?",
                  a: "High-school and university students, competitive exam aspirants, and cohort-based learning teams.",
                },
              ].map((item) => (
                <details key={item.q} className="group px-5 py-4 sm:px-6">
                  <summary className="cursor-pointer list-none font-display text-sm sm:text-base font-bold text-foreground flex items-center justify-between gap-4">
                    <span>{item.q}</span>
                    <ChevronRight className="w-4 h-4 text-muted-foreground transition-transform group-open:rotate-90 shrink-0" />
                  </summary>
                  <p className="text-xs sm:text-sm text-muted-foreground pt-3 pr-6 leading-relaxed">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final Orange Accent Marketing CTA */}
        <section className="px-4 sm:px-6 pb-16 md:pb-22">
          <div className="max-w-5xl mx-auto rounded-[6px] border-2 border-[var(--nb-border)] bg-[var(--nb-orange)] shadow-nb-lg p-8 sm:p-12 text-center space-y-5">
            <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-bold text-[#171717] tracking-tight">
              Start studying smarter today
            </h2>
            <p className="text-sm sm:text-base font-medium text-[#171717]/85 max-w-xl mx-auto">
              Get your first 10 AI actions free every day. No credit card required — set up your first notebook in under a minute.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-1">
              <Link href="/login">
                <Button size="lg" className="gap-2 h-11 px-6 text-sm font-bold w-full sm:w-auto">
                  <span>Get started free</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link href="/pricing">
                <Button
                  variant="outline"
                  size="lg"
                  className="h-11 px-6 text-sm font-bold bg-[#FFFFFF] text-[#171717] border-[#171717] hover:bg-[#F4F1E9] w-full sm:w-auto"
                >
                  View pricing
                </Button>
              </Link>
            </div>
            <p className="font-mono text-[11px] text-[#171717]/80 pt-1">
              Privacy-conscious design · Built for focused learning · Your data stays yours
            </p>
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t-2 border-[var(--nb-border)] px-4 sm:px-6 py-12 bg-[var(--nb-sidebar)]">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 mb-8 pb-8 border-b-2 border-[var(--nb-border-subtle)]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-[4px] bg-[var(--nb-orange)] flex items-center justify-center border-2 border-[var(--nb-border)] shadow-nb-xs">
                  <Image
                    src="/logo.png"
                    alt="StudyOS"
                    width={22}
                    height={22}
                    className="w-5 h-5 object-contain"
                  />
                </div>
                <div>
                  <span className="font-display font-bold text-foreground">
                    Study<span className="text-primary">OS</span>
                  </span>
                  <p className="text-xs text-muted-foreground">
                    AI study platform for serious students
                  </p>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-md">
                Turn any material into exam-ready in minutes. Summaries, flashcards, mind maps, and an AI tutor — all in one workspace.
              </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-8 mb-8">
              <div>
                <h4 className="font-display text-sm font-bold text-foreground mb-3">
                  Product
                </h4>
                <ul className="space-y-2 text-xs sm:text-sm text-muted-foreground">
                  <li>
                    <Link href="#features" className="hover:text-foreground transition-colors">
                      Features
                    </Link>
                  </li>
                  <li>
                    <Link href="/pricing" className="hover:text-foreground transition-colors">
                      Pricing
                    </Link>
                  </li>
                  <li>
                    <Link href="#demo" className="hover:text-foreground transition-colors">
                      Demo
                    </Link>
                  </li>
                  <li>
                    <Link href="#testimonials" className="hover:text-foreground transition-colors">
                      Reviews
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h4 className="font-display text-sm font-bold text-foreground mb-3">
                  Company
                </h4>
                <ul className="space-y-2 text-xs sm:text-sm text-muted-foreground">
                  <li>
                    <a
                      href={`mailto:${founderEmail}?subject=About%20StudyOS`}
                      className="hover:text-foreground transition-colors"
                    >
                      About
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://www.youtube.com/watch?v=r7Fy3arW7fI"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-foreground transition-colors"
                    >
                      Product demo
                    </a>
                  </li>
                  <li>
                    <a
                      href={`mailto:${founderEmail}?subject=Partnership%20with%20StudyOS`}
                      className="hover:text-foreground transition-colors"
                    >
                      Partnerships
                    </a>
                  </li>
                </ul>
              </div>

              <div>
                <h4 className="font-display text-sm font-bold text-foreground mb-3">
                  Resources
                </h4>
                <ul className="space-y-2 text-xs sm:text-sm text-muted-foreground">
                  <li>
                    <a
                      href={`mailto:${founderEmail}?subject=StudyOS%20Documentation%20Request`}
                      className="hover:text-foreground transition-colors"
                    >
                      Docs request
                    </a>
                  </li>
                  <li>
                    <Link href="/pricing" className="hover:text-foreground transition-colors">
                      Billing & plans
                    </Link>
                  </li>
                  <li>
                    <a
                      href={`mailto:${founderEmail}?subject=StudyOS%20Support`}
                      className="hover:text-foreground transition-colors"
                    >
                      Support
                    </a>
                  </li>
                </ul>
              </div>

              <div>
                <h4 className="font-display text-sm font-bold text-foreground mb-3">
                  Legal
                </h4>
                <ul className="space-y-2 text-xs sm:text-sm text-muted-foreground">
                  <li>
                    <a
                      href={`mailto:${founderEmail}?subject=StudyOS%20Privacy%20Policy%20Request`}
                      className="hover:text-foreground transition-colors"
                    >
                      Privacy policy
                    </a>
                  </li>
                  <li>
                    <a
                      href={`mailto:${founderEmail}?subject=StudyOS%20Terms%20Request`}
                      className="hover:text-foreground transition-colors"
                    >
                      Terms of use
                    </a>
                  </li>
                  <li>
                    <a
                      href={`mailto:${founderEmail}?subject=StudyOS%20Security%20Information`}
                      className="hover:text-foreground transition-colors"
                    >
                      Security info
                    </a>
                  </li>
                </ul>
              </div>

              <div>
                <h4 className="font-display text-sm font-bold text-foreground mb-3">
                  Built by
                </h4>
                <p className="font-mono text-xs text-muted-foreground mb-3">
                  @dipanshurdev
                </p>
                <ul className="flex flex-wrap gap-3">
                  <li>
                    <a
                      href="https://linkedin.com/in/dipanshurdev"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-muted-foreground hover:text-foreground transition-colors"
                      aria-label="LinkedIn profile"
                    >
                      <Linkedin className="w-4 h-4 shrink-0" />
                      <span>LinkedIn</span>
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://twitter.com/dipanshurdev"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-muted-foreground hover:text-foreground transition-colors"
                      aria-label="Twitter profile"
                    >
                      <Twitter className="w-4 h-4 shrink-0" />
                      <span>Twitter</span>
                    </a>
                  </li>
                </ul>
              </div>
            </div>

            <div className="border-t-2 border-[var(--nb-border-subtle)] pt-6 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-muted-foreground">
              <p>&copy; {new Date().getFullYear()} StudyOS. All rights reserved.</p>
              <p className="flex items-center gap-2 flex-wrap justify-center">
                <Shield className="w-3.5 h-3.5 shrink-0 text-primary" />
                <span>Secure · Private · Built for students ·</span>
                <a
                  href={`mailto:${founderEmail}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground font-mono transition-colors"
                >
                  {founderEmail}
                </a>
              </p>
            </div>
          </div>
        </footer>
      </main>

      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            name: "StudyOS",
            applicationCategory: "EducationalApplication",
            operatingSystem: "Web",
            url: appUrl,
            description:
              "AI-powered study platform for summaries, flashcards, mind maps, and AI tutoring.",
            offers: {
              "@type": "Offer",
              price: "0",
              priceCurrency: "USD",
            },
          }),
        }}
      />
    </div>
  );
}
