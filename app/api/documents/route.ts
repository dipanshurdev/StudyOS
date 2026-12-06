import { createClient } from "@/lib/supabase/server"
import { type NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const view = request.nextUrl.searchParams.get("view")
    const selectFields =
      view === "sidebar" ? "id, title, created_at, updated_at" : "*"

    const { data: documents, error } = await supabase
      .from("documents")
      .select(selectFields)
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .order("created_at", { ascending: false })

    if (error) { 
        throw error 
    }

    return NextResponse.json({
      documents: documents || [],
    })
  } catch (error) {
    console.error(" Documents API error:", error)
    return NextResponse.json({ error: "Failed to fetch documents" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { title, content } = await request.json()

    if (!title?.trim()) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 })
    }

    const { data: newDocument, error } = await supabase
      .from("documents")
      .insert({
        user_id: user.id,
        title,
        content: content || "",
      })
      .select()
      .single()

    if (error) throw error

    return NextResponse.json(newDocument, { status: 201 })
  } catch (error) {
    console.error(" Create document error:", error)
    return NextResponse.json({ error: "Failed to create document" }, { status: 500 })
  }
}
