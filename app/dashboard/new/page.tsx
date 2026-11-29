"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Loader2, ChevronLeft, Plus, Sparkles } from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"

export default function NewDocumentPage() {
  const [title, setTitle] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setIsLoading(true)

    try {
      const response = await fetch("/api/documents", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: title || "Untitled Document",
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to create document")
      }

      const data = await response.json()

      toast.success("Ready to study!", {
        description: "Your document has been created successfully."
      })
      router.push(`/dashboard/${data.id}`)
    } catch (error: any) {
      toast.error("Creation failed", {
        description: error.message
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 antialiased">
      <div className="w-full max-w-lg">
        <div className="mb-6">
          <Link
            href="/dashboard"
            className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-1.5 group"
          >
            <ChevronLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
            <span>Back to Workspace</span>
          </Link>
        </div>

        <Card className="border border-border/80 bg-card/70 backdrop-blur-xs shadow-card rounded-2xl overflow-hidden">
          <CardHeader className="pt-8 px-8 pb-5 text-center">
            <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto mb-4">
              <Plus className="w-6 h-6 text-primary" />
            </div>
            <CardTitle className="font-serif text-2xl font-normal tracking-tight text-foreground">
              New Study Document
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-1.5 max-w-sm mx-auto">
              Give your study notes, lecture, or chapter a title to initialize your workspace.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-8 pb-8">
            <form onSubmit={onSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label
                  htmlFor="title"
                  className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground"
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
                  className="h-10 text-sm px-3.5 rounded-lg placeholder:text-muted-foreground/40 bg-background/80"
                />
              </div>
              <div className="pt-1 flex flex-col sm:flex-row gap-2.5">
                <Button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 h-10 text-xs font-medium rounded-lg gap-2 shadow-2xs"
                >
                  {isLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Create Document</span>
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-10 px-4 text-xs font-medium rounded-lg text-muted-foreground hover:text-foreground"
                  asChild
                >
                  <Link href="/dashboard">Cancel</Link>
                </Button>
              </div>
            </form>

            <div className="mt-6 pt-5 border-t border-border/60">
              <div className="flex items-center gap-3 text-xs text-muted-foreground bg-muted/40 p-3 rounded-xl border border-border/50">
                <div className="w-6 h-6 rounded-lg bg-card border border-border/80 flex items-center justify-center shrink-0">
                  <Sparkles className="w-3 h-3 text-primary" />
                </div>
                <p className="leading-relaxed text-[11px]">
                  You can paste text, upload PDFs, or ask the AI tutor to explain concepts once created.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
