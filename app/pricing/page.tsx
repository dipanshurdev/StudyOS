import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Crown,
  Sparkles,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { enterpriseMailto, founderEmail, proMailto } from "@/lib/data";

const FREE_FEATURES = [
  "10 AI actions per day",
  "Unlimited documents",
  "Summaries & explanations",
  "Practice questions",
  "PDF import",
  "Study analytics & streaks",
  "Email support",
];

const PRO_FEATURES = [
  "Unlimited AI actions",
  "Advanced spaced repetition",
  "AI-generated mind maps",
  "AI tutor chat (unlimited)",
  "Custom study plans",
  "Export to PDF, DOCX, Markdown",
  "Advanced analytics",
  "Priority support",
  "Early access to new features",
];

const ENT_FEATURES = [
  "Everything in Pro",
  "Team collaboration & sharing",
  "Admin dashboard",
  "Custom AI model configuration",
  "SSO & SAML integration",
  "Dedicated account manager",
  "99.9% uptime SLA",
  "Custom integrations & API",
  "On-premise option",
];

const FAQS = [
  {
    q: "Can I change plans anytime?",
    a: "Yes. Upgrade or downgrade instantly. Changes take effect immediately with no penalties.",
  },
  {
    q: "What happens to my data if I cancel?",
    a: "Your data stays safe for 30 days after cancellation. Export everything before you go.",
  },
  {
    q: "Do you offer student discounts?",
    a: "Yes — students with a valid .edu email get 50% off Pro. Contact us to verify.",
  },
  {
    q: "Is there a free trial for Pro?",
    a: "Payments are launching soon. Contact the founder for early access and manual onboarding.",
  },
  {
    q: "What payment methods do you accept?",
    a: "Payment options are being finalized. Reach out and we'll share available methods.",
  },
  {
    q: "Can I use StudyOS offline?",
    a: "AI features require internet. Offline note editing for Pro users is coming soon.",
  },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Top Public Navigation */}
      <nav className="sticky top-0 z-50 border-b-2 border-[var(--nb-border)] bg-background">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-[4px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] shadow-nb-xs flex items-center justify-center">
              <img
                src="/logo.png"
                alt="StudyOS"
                className="w-4.5 h-4.5 object-contain"
              />
            </div>
            <span className="font-display font-bold text-base text-foreground tracking-tight">
              Study<span className="text-primary">OS</span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Link href="/">
              <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Home</span>
              </Button>
            </Link>
            <ThemeToggle className="h-9 w-9" />
            <Link href="/login">
              <Button size="sm" className="text-xs font-bold">
                Sign in
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-20 space-y-16 sm:space-y-20">
        {/* Header */}
        <header className="text-center space-y-4 max-w-2xl mx-auto">
          <Badge variant="orange" className="px-3 py-1 text-xs font-bold gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Simple, transparent pricing</span>
          </Badge>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-foreground tracking-tight leading-[1.08]">
            The right plan for every student
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Start free. No hidden fees. Upgrade when you need more — cancel anytime.
          </p>
          <div className="inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium text-foreground">
            <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
            <span>No credit card required for Free plan</span>
          </div>
        </header>

        {/* Pricing Tiers */}
        <section
          aria-label="Subscription plans"
          className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start"
        >
          {/* Free */}
          <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb p-6 sm:p-7 space-y-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-[4px] bg-secondary border-2 border-[var(--nb-border)] flex items-center justify-center">
                  <Zap className="w-3.5 h-3.5 text-foreground" />
                </div>
                <h2 className="font-display text-lg font-bold text-foreground">
                  Free
                </h2>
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
              {FREE_FEATURES.map((f, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 text-sm text-foreground/90"
                >
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>

            <Link href="/login" className="block pt-2">
              <Button variant="outline" className="w-full h-10 text-xs font-bold">
                Get started free
              </Button>
            </Link>
          </div>

          {/* Pro — Highlighted */}
          <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb-lg overflow-hidden relative md:-mt-2">
            <div className="bg-[var(--nb-orange)] border-b-2 border-[var(--nb-border)] px-4 py-2 flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#171717]">
                Most Popular
              </span>
              <Crown className="w-4 h-4 text-[#171717]" />
            </div>

            <div className="p-6 sm:p-7 space-y-6">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-[4px] bg-primary border-2 border-[var(--nb-border)] flex items-center justify-center">
                    <Crown className="w-3.5 h-3.5 text-primary-foreground" />
                  </div>
                  <h2 className="font-display text-lg font-bold text-foreground">
                    Pro
                  </h2>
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
                {PRO_FEATURES.map((f, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 text-sm text-foreground"
                  >
                    <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              <div className="space-y-2 pt-2">
                <Button asChild className="w-full h-10 text-xs font-bold">
                  <a href={proMailto}>Contact founder for Pro</a>
                </Button>
                <p className="text-center font-mono text-[10px] text-muted-foreground">
                  Payments launching soon · Manual onboarding available
                </p>
              </div>
            </div>
          </div>

          {/* Enterprise */}
          <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb p-6 sm:p-7 space-y-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-[4px] bg-secondary border-2 border-[var(--nb-border)] flex items-center justify-center">
                  <Building2 className="w-3.5 h-3.5 text-foreground" />
                </div>
                <h2 className="font-display text-lg font-bold text-foreground">
                  Enterprise
                </h2>
              </div>
              <p className="text-xs text-muted-foreground">
                For teams and institutions.
              </p>
            </div>

            <div className="pb-4 border-b-2 border-[var(--nb-border-subtle)]">
              <span className="font-display text-4xl font-bold text-foreground">
                Custom
              </span>
            </div>

            <ul className="space-y-2.5">
              {ENT_FEATURES.map((f, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 text-sm text-foreground/90"
                >
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>

            <div className="pt-2">
              <Button
                asChild
                variant="outline"
                className="w-full h-10 text-xs font-bold"
              >
                <a href={enterpriseMailto}>Contact us</a>
              </Button>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="max-w-4xl mx-auto space-y-8">
          <div className="text-center space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
              Frequently asked questions
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Everything you need to know before getting started.
            </p>
          </div>

          <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb grid grid-cols-1 md:grid-cols-2 divide-y-2 md:divide-y-0 md:divide-x-0 overflow-hidden">
            {FAQS.map(({ q, a }, i) => (
              <div
                key={i}
                className="p-5 sm:p-6 space-y-1.5 border-b-2 border-[var(--nb-border-subtle)] last:border-b-0 md:[&:nth-last-child(-n+2)]:border-b-0 md:odd:border-r-2 md:odd:border-[var(--nb-border-subtle)]"
              >
                <h3 className="font-display text-sm font-bold text-foreground">
                  {q}
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  {a}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="rounded-[6px] border-2 border-[var(--nb-border)] bg-[var(--nb-orange)] shadow-nb-lg p-8 sm:p-10 text-center space-y-4">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#171717] tracking-tight">
            Still have questions?
          </h2>
          <p className="text-xs sm:text-sm font-medium text-[#171717]/85 max-w-md mx-auto">
            Our team is here to help you get started or onboard your study group.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-1">
            <Button
              asChild
              variant="outline"
              className="h-10 text-xs font-bold bg-[#FFFFFF] text-[#171717] border-[#171717] hover:bg-[#F4F1E9]"
            >
              <a href={`mailto:${founderEmail}?subject=StudyOS%20Pricing%20Question`}>
                Contact founder
              </a>
            </Button>
            <Link href="/login">
              <Button className="h-10 text-xs font-bold gap-1.5 w-full sm:w-auto">
                <span>Start free</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
