<img width="1889" height="844" alt="Screenshot 2026-12-07 135447" src="https://github.com/user-attachments/assets/11911a0c-63b9-4d72-876e-001c20eda35c" />

# StudyOS – AI-Powered Study Platform

A modern SaaS platform that helps students study faster using AI. Create summaries, explanations, flashcards, mind maps, and practice questions from your notes. Built with Next.js, Supabase, and Groq/HuggingFace AI.

---

## Features

### AI Study Tools
- **Summarize** – Turn long notes into short bullet-point summaries
- **Explain** – Get plain-language explanations with examples
- **Practice Questions** – Generate MCQs and short-answer questions
- **Flashcards** – Auto-generate flashcards with spaced repetition (SM-2)
- **Mind Maps** – AI-generated mind map structure from your content
- **AI Tutor Chat** – Ask questions and get answers in context

### Study Experience
- **Documents** – Create and manage study docs with auto-save
- **PDF Import** – Upload PDFs and extract text into a document
- **Study Streaks** – Track daily study days and longest streak
- **Analytics** – View usage, activity, and action breakdown

### Platform
- **Authentication** – Email/password and Google OAuth via Supabase Auth
- **Plans** – Free (10 AI actions/day), Pro (100/day), Enterprise
- **Deploy-ready** – Redirects and env handling for Vercel production

---

## Tech Stack

| Layer      | Technology |
|-----------|------------|
| Frontend  | Next.js 16, React 19, TypeScript |
| Styling   | Tailwind CSS v4, shadcn/ui |
| Database  | Supabase (PostgreSQL) |
| Auth      | Supabase Auth (email + Google OAuth) |
| AI        | Groq (llama-3.1-8b-instant), HuggingFace (Mistral-7B) fallback |
| Hosting   | Vercel |

---

<!-- ## Getting Started

### Prerequisites
- Node.js 18+
- Supabase project
- Groq API key and (optional) HuggingFace token for AI

### Environment Variables

Create `.env.local` in the project root:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Auth redirect (optional; Vercel sets VERCEL_URL automatically)
NEXTAUTH_URL=http://localhost:3000

# AI
NEXT_PUBLIC_GROQ_API_KEY=your-groq-api-key
NEXT_PUBLIC_HUGGINGFACE_API_KEY=your-huggingface-token
```

For production on Vercel, add the same variables in the Vercel project. Optionally set `NEXT_PUBLIC_APP_URL` to your production URL (e.g. `https://studyos-ai.vercel.app`).

### Database

Run the Supabase migrations in order (Supabase Dashboard → SQL Editor):

1. `supabase/migrations/20240101_init.sql` – users, documents, ai_requests
2. `supabase/migrations/20240102_saas_features.sql` – flashcards, mind_maps, study_plans, document_shares, ai_conversations, etc.

### Install and Run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Build for Production

```bash
npm run build
npm start
```

---

## API Overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST   | `/api/ai` | AI actions: summarize, explain, questions, flashcards, mindmap |
| POST   | `/api/chat` | AI tutor chat (message, conversationId, documentId) |
| GET/POST | `/api/documents` | List or create documents |
| GET/PATCH/DELETE | `/api/documents/[docId]` | Get, update, or delete a document |
| GET/POST | `/api/flashcards` | List or create flashcards |
| PATCH  | `/api/flashcards/[id]` | Update flashcard review (quality 0–5 for SM-2) |
| GET    | `/api/usage` | Current user usage and limit |

---

## Project Structure

```
app/
├── api/              # API routes (ai, chat, documents, flashcards, usage)
├── auth/             # callback, signout
├── dashboard/        # dashboard home, [docId] editor, analytics, settings, new
├── login/
├── pricing/
├── page.tsx          # Landing
└── layout.tsx

components/
├── dashboard/        # modern-sidebar, editor, create-document-dialog, etc.
└── ui/               # shadcn components

lib/
├── ai.ts             # Groq + HuggingFace AI
├── api-limits.ts     # Rate limits and usage
├── app-url.ts        # Deploy-aware base URL for redirects
├── db.ts             # Supabase CRUD and flashcards/streaks
├── models.ts         # TypeScript types
└── supabase/         # server, client, middleware clients
```

---

## Deployment (Vercel)

1. Connect the repo to Vercel and deploy.
2. Add all required env vars in Vercel (Supabase, Groq, HuggingFace, optional `NEXT_PUBLIC_APP_URL`).
3. In **Supabase** → Authentication → URL Configuration:
   - **Site URL**: your production URL (e.g. `https://studyos-ai.vercel.app`)
   - **Redirect URLs**: add `https://your-domain.com/**` and `https://your-domain.com/auth/callback`
4. Redeploy after changing env vars.

See `DEPLOYMENT.md` for step-by-step Supabase and Vercel setup.

--- -->

## Support

For issues, check the docs in the repo (`COMPLETE_PROJECT_DOCUMENTATION.md`, `DEPLOYMENT.md`) and your Supabase/Vercel logs.

---

Study smarter, not harder.







<!-- -------------------------------------------- -->


Haha honestly those were good interviewer questions. Here’s the clean answer for this app as it exists today.
Short Answer
No, the current app is not fully RAG-enabled yet.
Right now it is more like a document-to-prompt AI workflow:
User uploads a PDF.
Browser extracts readable text using pdfjs-dist.
Extracted text is appended into the editor.
Text is saved in Supabase as documents.content.
For AI actions like summary, questions, flashcards, mind map, the app sends the document text to /api/ai.
The backend builds a prompt and sends it to Groq, with HuggingFace as fallback.
So if they ask, “Are you sending the whole text to the LLM?”
Answer:
For the current MVP, yes, for normal-sized notes we send the document content directly in the prompt. But we enforce a backend limit of 50,000 characters, so we do not blindly send unlimited PDFs. Large documents are rejected today instead of overflowing the model context.

That limit is in lib/ai.ts:
const MAX_CONTENT_LENGTH = 50_000;
How PDF Text Is Parsed
The PDF parsing is client-side inside the editor.
The app uses:
pdfjs-dist/legacy/build/pdf.mjs
Flow:
const buf = await file.arrayBuffer();
const pdf = await pdfjsLib.getDocument({ data: buf }).promise;

for each page:
  page.getTextContent()
  extract each text item
  join text into one string
So a good interview answer:
We currently use Mozilla PDF.js through pdfjs-dist in the browser. The PDF is read as an ArrayBuffer, loaded page by page, and for each page we call getTextContent(). Then we join the text items into plain text and place that text into the document editor.

Important caveat:
This works well for text-based PDFs, like lecture notes or digital books. For scanned PDFs or image-only books, this will not extract meaningful text. For that, we would need OCR using something like Tesseract, Google Vision, AWS Textract, Azure Document Intelligence, or a dedicated document parsing service.

What Happens With A Whole Book PDF?
Today: it probably would not be production-ready.
A whole book can easily exceed 50,000 characters. The current system would either:
Extract the text into the editor, but then
Fail when sending it to AI because of the backend max length.
So the honest answer:
The current MVP supports notes and moderate PDFs, not full book-scale processing. For a full book, I would not send the entire book to the LLM in one request. I would redesign the document pipeline around chunking, embeddings, retrieval, and background processing.

Production-Ready Book Support
For production, I’d change the architecture like this:
Upload Pipeline
Store the original PDF in Supabase Storage or S3 instead of only extracting text in the browser.

Server-Side Parsing
Move parsing to a backend job/worker so large PDFs do not block the browser. Use PDF.js, unstructured, LlamaParse, Textract, or another robust parser.

OCR Support
Detect scanned pages and run OCR where needed.

Chunking
Split extracted text into chunks, for example 500-1000 tokens each, with overlap. Store page number, chapter, heading, and position metadata.

Embeddings
Generate embeddings for each chunk using an embedding model.

Vector Database
Store chunks in a vector DB. Since this app already uses Supabase, the natural production choice would be Supabase Postgres with pgvector.

RAG Retrieval
For user questions or generation tasks, retrieve only the most relevant chunks instead of sending the whole book.

Map-Reduce Summaries
For “summarize whole book”, summarize chunks first, then summarize summaries into chapter-level and book-level summaries.

Async Jobs
Use a queue/background worker for ingestion status: uploaded, parsing, chunking, embedding, ready.

Citations
   Return answers with page/chapter references so users can trust the output.

Best Interview Version
You can say this:
The current app is an MVP document-AI system, not a full RAG pipeline yet. For PDFs, we use PDF.js in the browser to extract text page by page, then save that text as document content. For normal notes, the content is sent to our backend AI route, where we build task-specific prompts for summary, questions, flashcards, explanations, and mind maps. We currently cap content at 50,000 characters, so we are not trying to send a full book into the model context.

Then follow with:
For production book support, I would add a proper ingestion pipeline: store the PDF, parse it server-side, OCR scanned pages, chunk the text, generate embeddings, store chunks in Supabase pgvector, and use RAG to retrieve only relevant sections for each user query. For whole-book summarization, I’d use a hierarchical map-reduce approach rather than one giant prompt.

One extra thing: your current chat route is weaker than the AI action route. It sends the user message and conversation history, but it does not currently fetch and inject the document content from documentId. So if they ask about “AI tutor grounded in the PDF,” the honest answer is:
The structured actions are document-based, but chat should be improved to retrieve the document content or relevant chunks by documentId. In production I’d make chat use the same RAG retrieval layer.



10:35 PM




<!-- ----------------------------------------------------------------------------- -->


You were actually very close. “Chunk it” is step one. The missing interview word is **retrieval**.

When the interviewer asked “who decides which chunks go first?”, the production answer is:

> The retrieval layer decides. We don’t send chunks randomly or sequentially. We convert chunks into embeddings, store them in a vector database, and at query time we embed the user’s question, search for semantically similar chunks, optionally rerank them, then send only the top relevant chunks to the LLM.

That is the heart of **RAG: Retrieval-Augmented Generation**.

**Production RAG Architecture**

Imagine the user uploads a 500-page book.

You do not send the book to the LLM.

You build this pipeline:

```txt
PDF Upload
   ↓
Text Extraction / OCR
   ↓
Cleaning + Structure Detection
   ↓
Chunking
   ↓
Embedding Generation
   ↓
Vector DB Storage
   ↓

User Question
   ↓
Query Embedding
   ↓
Vector Search
   ↓
Top Relevant Chunks
   ↓
Optional Reranking
   ↓
Prompt Assembly
   ↓
LLM Response
   ↓
Answer + Citations
```

**1. Ingestion**
When a PDF is uploaded, backend workers process it.

They extract:

```txt
page text
page number
chapter title
section heading
document id
user id
chunk position
```

For normal PDFs, use PDF parsers. For scanned PDFs, use OCR.

**2. Chunking**
You split the book into smaller sections.

Example:

```txt
Chunk 1: page 1-2, intro
Chunk 2: page 2-3, mitochondria explanation
Chunk 3: page 4-5, ATP cycle
```

A common chunk size is around **500-1000 tokens** with **overlap**, maybe 100-200 tokens, so ideas crossing boundaries are not lost.

Each chunk is stored like:

```json
{
  "document_id": "book-123",
  "page_start": 12,
  "page_end": 13,
  "content": "Photosynthesis is...",
  "embedding": [0.012, -0.44, ...]
}
```

**3. Embeddings**
An embedding is a numeric representation of meaning.

Example:

```txt
"What is photosynthesis?"
```

and a chunk explaining photosynthesis will have embeddings close to each other in vector space.

So the system can find relevant chunks even if the wording is different.

User asks:

```txt
Explain how plants make food.
```

The system can still retrieve the photosynthesis chunks.

**4. Vector Database**
Chunks are stored in a vector database.

Common choices:

```txt
Supabase pgvector
Pinecone
Weaviate
Qdrant
Milvus
Chroma
Elasticsearch/OpenSearch vector search
```

Since your app already uses Supabase, the natural answer is:

> I’d use Supabase Postgres with `pgvector`.

**5. Retrieval**
This answers the interviewer’s question.

When user asks:

```txt
Explain Krebs cycle from this book.
```

The system does:

```txt
embed("Explain Krebs cycle from this book")
```

Then searches the vector DB:

```txt
Find chunks from this document whose embeddings are closest to the query embedding.
```

It may retrieve top 5 or top 10 chunks.

So the answer is:

> The retrieval system decides which chunks to send based on semantic similarity between the user query and the stored chunk embeddings.

**6. Reranking**
In better production systems, vector search is not the final step.

You might retrieve top 30 chunks, then use a reranker to pick the best 5.

Architecture:

```txt
Vector search gets 30 candidates
Reranker sorts them by actual relevance
Top 5 go into the LLM prompt
```

This improves quality because vector search is fast but not always perfect.

**7. Prompt Assembly**
The final LLM prompt looks like:

```txt
You are a study tutor.
Answer using only the provided context.
If the answer is not in context, say you don't know.

Context:
[Chunk 1, page 42]
...
[Chunk 2, page 43]
...

Question:
Explain Krebs cycle simply.
```

The LLM receives only relevant chunks, not the full book.

**8. Citations**
A production app should return:

```txt
The Krebs cycle happens in the mitochondria...
Source: Chapter 5, pages 42-44
```

That makes the answer trustworthy.

**For Whole-Book Summary**
Retrieval alone is not enough for “summarize the entire book.”

For that, use **hierarchical summarization**:

```txt
Summarize each chunk
   ↓
Summarize each chapter from chunk summaries
   ↓
Summarize the whole book from chapter summaries
```

This is often called:

```txt
map-reduce summarization
hierarchical summarization
recursive summarization
```

So interview answer:

> For Q&A, I’d use RAG. For whole-book summarization, I’d use hierarchical map-reduce summarization because the task needs coverage of the entire document, not just retrieval of a few chunks.

**What You Should Say Next Time**
If asked: “You chunked the text. Who decides which chunks go to the LLM?”

Say:

> The retrieval layer decides. Each chunk is embedded and stored in a vector database. At query time, we embed the user query, run similarity search against the chunks belonging to that document, optionally rerank the top candidates, and pass only the most relevant chunks into the LLM context. So chunk selection is data-driven, not manual or sequential.

That is a very solid answer.

**If They Ask: “What If Relevant Information Is Spread Across The Book?”**
Say:

> I’d use hybrid retrieval and metadata filtering. Vector search finds semantically similar chunks, keyword/BM25 search catches exact terms, and metadata like chapter/page/document id narrows the scope. For broader tasks, I’d retrieve more chunks or use chapter-level summaries along with chunk-level retrieval.

**If They Ask: “What Is Hybrid Search?”**
Say:

> Hybrid search combines vector similarity with keyword search. Vector search handles meaning, while keyword search handles exact words, formulas, names, and definitions. In production, hybrid search is often better than only vector search.

**If They Ask: “How Do You Avoid Hallucination?”**
Say:

> I’d ground the prompt with retrieved context, tell the model to answer only from context, return citations, and handle missing context explicitly. I’d also evaluate retrieval quality separately from generation quality.

**If They Ask: “What Are The Main Failure Points?”**
Say:

```txt
Poor PDF extraction
Bad OCR
Bad chunk boundaries
Missing metadata
Weak embeddings
Retrieving irrelevant chunks
Context too large
LLM hallucination
No evaluation set
Slow ingestion
High token cost
```

**AI Engineer Interview Prep**
For AI engineer roles, prepare these topics deeply:

```txt
RAG architecture
Embeddings
Vector databases
Chunking strategies
Hybrid search
Reranking
Prompt engineering
Context window limits
Token cost and latency
Streaming responses
OCR/document parsing
Async job queues
Evaluation metrics
Hallucination control
Fine-tuning vs RAG
Model selection
AI product safety
Observability/logging
```

**Important Concepts To Know**

**RAG vs Fine-Tuning**

Say:

> RAG is best when the knowledge changes often or comes from user documents. Fine-tuning is better when we want to change model behavior, tone, format, or teach repeated patterns. For a study app with uploaded PDFs, RAG is the better fit.

**Chunk Size Tradeoff**

Say:

> Small chunks improve precise retrieval but can lose context. Large chunks preserve context but may retrieve noisy information. A common production approach is 500-1000 token chunks with overlap, plus metadata and sometimes parent-child retrieval.

**Parent-Child Retrieval**
This is a great advanced answer.

> We can embed smaller child chunks for accurate search, but when one is retrieved, send a larger parent section to the LLM for better context.

Example:

```txt
Search small paragraph chunks.
Return the full surrounding section.
```

**Production Version For Your App**
For StudyOS, say:

> I’d add a `document_chunks` table with `document_id`, `user_id`, `content`, `page_start`, `page_end`, `chunk_index`, and `embedding`. On upload, a background job parses the PDF, chunks it, generates embeddings, and stores them in Supabase `pgvector`. For AI chat, instead of sending the entire document, `/api/chat` would retrieve top relevant chunks for the question and pass those chunks to the LLM with citations.

That sounds very production-minded.

**One Strong System Design Answer**
Use this in interviews:

> In the MVP, I may send short notes directly to the LLM. But for production, I’d separate ingestion from inference. Ingestion parses documents, chunks text, generates embeddings, and stores searchable chunks. Inference embeds the user query, retrieves relevant chunks using vector or hybrid search, reranks them, builds a grounded prompt, calls the LLM, and returns an answer with citations. For book-scale tasks, I’d use background jobs and hierarchical summaries instead of one huge request.

Memorize that. It’s a complete AI engineer answer.
