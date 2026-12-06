"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import {
  ArrowLeft,
  Brain,
  Eye,
  EyeOff,
  GitBranch,
  Loader2,
  Mail,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { toast } from "sonner";

const FEATURES = [
  { icon: Zap, text: "AI summaries in seconds" },
  { icon: Brain, text: "Smart flashcards & spaced repetition" },
  { icon: GitBranch, text: "Mind maps from any topic" },
  { icon: Sparkles, text: "Unlimited AI tutor chat" },
];

export default function LoginPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const supabase = createClient();

  async function handleGoogleLogin() {
    setIsLoading(true);
    try {
      const productionUrl =
        process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ??
        "https://studyos-ai.vercel.app";
      const callbackUrl =
        typeof window !== "undefined" &&
        !window.location.hostname.includes("localhost")
          ? `${productionUrl}/auth/callback`
          : `${location.origin}/auth/callback`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callbackUrl },
      });
      if (error) throw error;
    } catch (err: any) {
      toast.error("Sign in failed", { description: err.message });
      setIsLoading(false);
    }
  }

  async function onSubmit(e: React.SyntheticEvent) {
    e.preventDefault();
    setIsLoading(true);
    const target = e.target as typeof e.target & {
      email: { value: string };
      password: { value: string };
    };
    const email = target.email.value;
    const password = target.password.value;
    try {
      if (isSignUp) {
        const { error, data } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${location.origin}/auth/callback` },
        });
        if (error) throw error;
        if (data.user?.identities?.length === 0) {
          toast.warning("Account exists", {
            description: "Please sign in instead.",
          });
          setIsSignUp(false);
        } else if (data.session) {
          window.location.href = "/dashboard";
          return;
        } else {
          setCheckEmail(true);
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) {
          if (error.message.includes("Email not confirmed")) {
            toast.error("Email not verified", {
              description: "Check your inbox.",
              action: {
                label: "Resend",
                onClick: async () => {
                  await supabase.auth.resend({
                    type: "signup",
                    email,
                    options: {
                      emailRedirectTo: `${location.origin}/auth/callback`,
                    },
                  });
                  toast.success("Verification email resent");
                },
              },
            });
            setIsLoading(false);
            return;
          }
          throw error;
        }
        window.location.href = "/dashboard";
        return;
      }
    } catch (err: any) {
      toast.error(isSignUp ? "Sign up failed" : "Sign in failed", {
        description:
          err.message === "Invalid login credentials"
            ? "Invalid email or password"
            : err.message,
      });
    } finally {
      setIsLoading(false);
    }
  }

  if (checkEmail) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb-lg p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-[4px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] shadow-nb-xs flex items-center justify-center mx-auto">
            <Mail className="w-7 h-7 text-[#171717]" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
              Check your inbox
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We sent a verification link to your email address. Open the link to activate your StudyOS workspace.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCheckEmail(false)}
            className="gap-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to sign in</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background grid lg:grid-cols-2">
      {/* Left Brand & Product Showcase Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-[var(--nb-sidebar)] border-r-2 border-[var(--nb-border)] p-8 xl:p-12">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-[4px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] shadow-nb-xs flex items-center justify-center">
              <img
                src="/logo.png"
                alt="StudyOS"
                className="w-5 h-5 object-contain"
              />
            </div>
            <span className="font-display text-lg font-bold text-foreground tracking-tight">
              Study<span className="text-primary">OS</span>
            </span>
          </Link>

          <Link href="/pricing">
            <Button variant="outline" size="sm" className="text-xs">
              View pricing
            </Button>
          </Link>
        </div>

        <div className="max-w-md space-y-8 my-auto py-8">
          <div className="space-y-3">
            <Badge variant="orange" className="font-mono text-[11px]">
              AI Study Workspace
            </Badge>
            <h2 className="font-display text-4xl xl:text-[42px] font-bold text-foreground leading-[1.08] tracking-tight">
              Study <span className="text-primary">smarter</span>,
              <br />
              not harder.
            </h2>
            <p className="text-sm xl:text-base text-muted-foreground leading-relaxed">
              Turn messy lecture notes and PDFs into structured summaries, flashcards, mind maps, and Socratic practice — in seconds.
            </p>
          </div>

          {/* Tactile Neo-Brutalist Preview Card */}
          <div className="rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Flashcard 3 / 12
              </span>
              <Badge variant="orange" className="font-mono text-[10px]">
                Review today
              </Badge>
            </div>
            <p className="font-display text-sm font-bold text-foreground">
              What powers the Calvin cycle?
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              ATP and NADPH generated during the light-dependent reactions in the thylakoid membrane.
            </p>
          </div>

          <ul className="space-y-3">
            {FEATURES.map(({ icon: Icon, text }, i) => (
              <li key={i} className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-[4px] bg-[var(--nb-blue-soft)] border-2 border-[var(--nb-border)] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-primary" />
                </div>
                <span className="text-sm font-semibold text-foreground">
                  {text}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground pt-4 border-t-2 border-[var(--nb-border-subtle)]">
          <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
          <span>10 free AI actions every day · No credit card required</span>
        </div>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="flex flex-col min-h-screen p-4 sm:p-8 lg:p-12">
        {/* Top Utility Row */}
        <div className="flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2 lg:invisible">
            <div className="w-8 h-8 rounded-[4px] bg-[var(--nb-orange)] border-2 border-[var(--nb-border)] shadow-nb-xs flex items-center justify-center">
              <img
                src="/logo.png"
                alt="StudyOS"
                className="w-4.5 h-4.5 object-contain"
              />
            </div>
            <span className="font-display font-bold text-base text-foreground">
              Study<span className="text-primary">OS</span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Link href="/">
              <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Home</span>
              </Button>
            </Link>
            <ThemeToggle className="h-9 w-9" />
          </div>
        </div>

        {/* Auth Card Container */}
        <div className="flex-1 flex items-center justify-center py-8">
          <div className="w-full max-w-sm rounded-[4px] border-2 border-[var(--nb-border)] bg-card shadow-nb-lg p-6 sm:p-7 space-y-6">
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                {isSignUp ? "Create your account" : "Welcome back"}
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground">
                {isSignUp
                  ? "Free to start · No credit card required"
                  : "Sign in to continue to your StudyOS workspace"}
              </p>
            </div>

            {/* Google OAuth Button */}
            <Button
              type="button"
              variant="outline"
              className="w-full h-11 gap-2.5 text-xs font-bold"
              onClick={handleGoogleLogin}
              disabled={isLoading}
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <svg
                  className="w-4 h-4 shrink-0"
                  viewBox="0 0 488 512"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M488 261.8C488 403.3 391.1 504 248 504 110.8 504 0 393.2 0 256S110.8 8 248 8c66.8 0 123 24.5 166.3 64.9l-67.5 64.9C258.5 52.6 94.3 116.6 94.3 256c0 86.5 69.1 156.6 153.7 156.6 98.2 0 135-70.4 140.8-106.9H248v-85.3h236.1c2.3 12.7 3.9 24.9 3.9 41.4z" />
                </svg>
              )}
              <span>Continue with Google</span>
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t-2 border-[var(--nb-border-subtle)]" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-card px-3 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  or continue with email
                </span>
              </div>
            </div>

            {/* Email + Password Form */}
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label
                  htmlFor="email"
                  className="text-xs font-bold uppercase tracking-wider"
                >
                  Email
                </Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="you@university.edu"
                  autoComplete="email"
                  required
                  disabled={isLoading}
                  className="h-10.5"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="password"
                  className="text-xs font-bold uppercase tracking-wider"
                >
                  Password
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder={
                      isSignUp ? "Create a strong password" : "Enter your password"
                    }
                    autoComplete={isSignUp ? "new-password" : "current-password"}
                    required
                    disabled={isLoading}
                    className="h-10.5 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full h-11 text-xs font-bold"
                disabled={isLoading}
              >
                {isLoading && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                {isSignUp ? "Create account" : "Sign in"}
              </Button>
            </form>

            <p className="text-center text-xs sm:text-sm text-muted-foreground pt-1">
              {isSignUp
                ? "Already have an account? "
                : "Don't have an account? "}
              <button
                type="button"
                onClick={() => setIsSignUp(!isSignUp)}
                className="text-primary font-bold hover:underline underline-offset-4 cursor-pointer"
              >
                {isSignUp ? "Sign in" : "Sign up free"}
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
