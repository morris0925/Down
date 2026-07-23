# Down — "Are you down?" 🗓️

**AI-powered group scheduling without the spreadsheet feeling.**

Drop a calendar screenshot or just say when you're free — Down figures out the best time for everyone.

**Live Demo: [down-kappa.vercel.app](https://down-kappa.vercel.app/)**

---

## The Problem

Every group-scheduling tool today ships the same two primitives, unchanged for a decade: fill in an availability grid cell by cell (When2meet and friends), or vote on a handful of dates (Doodle-style polls). Both push all the work onto the participants — you sit there translating your calendar into someone else's grid, one day at a time.

But your availability already exists: it's in your calendar app, your class schedule, or a sentence you'd type to a friend — *"busy Tuesday morning, free after."* The missing piece was never input UI; it was a tool that could **read** those formats directly. That's now something AI can do.

Down's bet: let people share availability in whatever form they already have it — a screenshot, a casual sentence, or the classic grid if they prefer — and let AI do the translating. It also captures what grids structurally can't: soft constraints like *"I have class, but it doesn't take attendance"*, the nuance between "free" and "technically free but I'd rather not."

## What It Does

1. **Create a session** — name the event, set a date range and duration. No sign-up, no OAuth. You get a shareable link.
2. **Everyone submits availability their own way:**
   - 📸 **Screenshot** — upload a photo of your calendar or class schedule; AI reads it
   - 💬 **Just say it** — *"Busy Tuesday morning, free after. Weekends work."*
   - 📅 **Pick slots** — a classic tap/drag time grid (touch-friendly)
3. **AI synthesizes** everyone's input — including nuances like *"Tuesday's class doesn't take attendance, so I can skip it"* — and suggests the **top 3 times** with plain-language reasoning for each.

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | **Next.js 16** (App Router, API Routes) + **React 19** + **TypeScript** |
| Styling | **Tailwind CSS v4** |
| Database | **Supabase** (Postgres) |
| AI | **Anthropic Claude API** — Sonnet for vision, Haiku for text parsing & synthesis |
| Deployment | **Vercel** (+ Vercel Analytics) |

## Engineering Highlights

### Two-pass screenshot parsing

Calendar screenshots are deceptively hard for vision models: monthly grids cause events to get attached to neighboring date cells. Instead of asking one model to do everything, parsing is split into two passes (`lib/claude.ts`):

1. **Transcription pass** (Claude Sonnet, vision) — pure OCR-style transcription: date number per cell, weekday column, faded/out-of-month flags. *No scheduling logic.*
2. **Deterministic correction** (plain TypeScript) — cross-validates each cell's date against its weekday column and applies a ±3-day shift correction. Date math is never delegated to the model.
3. **Scheduling pass** (Claude Haiku, text-only) — merges the transcribed events with the user's natural-language constraints into structured time slots, marked ✅ *works* or 🟡 *works but not preferred*.

This separation made accuracy dramatically more reliable — and cheaper, since the expensive vision model only transcribes.

### Robust LLM plumbing

- Model fallback chain (`sonnet-5 → sonnet-4.5 → haiku-4.5`) with per-error retry logic — e.g. newer models reject the `temperature` parameter, so the same model is retried without it before falling back.
- Defensive JSON extraction that survives multi-block responses and models emitting more than one JSON object.
- Output sanitization: swapped time ranges, out-of-range days, and malformed slots are corrected in code, not re-prompted.
- A regression test suite for natural-language parsing edge cases (`npm run test:parse`).

### Production concerns

- **Rate limiting** on AI-backed endpoints — in-memory sliding window keyed by client IP (`lib/rateLimit.ts`).
- **Data hygiene** — Postgres `ON DELETE CASCADE` + a `pg_cron` job purging sessions older than 45 days.
- **Timezone correctness** — all dates are composed from local date parts; `toISOString()` off-by-one-day bugs (UTC+8) are avoided by design.
- **i18n** — full English/Chinese UI with a runtime language toggle (`lib/i18n.tsx`).
- **Dynamic OG images** — invite links get per-session social cards generated on the fly with `next/og` (`app/join/[id]/opengraph-image.tsx`).

## Architecture

```
app/
├── page.tsx               Landing page
├── create/                Start a session
├── join/[id]/             Participant submission (3 input modes)
├── result/[id]/           Top-3 suggestions with AI reasoning
└── api/session/
    ├── create/            POST — new session
    ├── [id]/              GET  — session state
    ├── [id]/submit/       POST — availability (screenshot / text / grid)
    └── [id]/result/       GET  — AI synthesis

components/TimeGrid.tsx    when2meet-style grid w/ touch drag selection
lib/
├── claude.ts              Two-pass vision parsing + synthesis pipeline
├── db.ts                  Supabase data layer
├── rateLimit.ts           Sliding-window rate limiter
└── i18n.tsx               EN/ZH translations + context
```

## Running Locally

```bash
cp .env.local.example .env.local   # add ANTHROPIC_API_KEY + Supabase keys
npm install
npm run dev                        # http://localhost:3000
npm run test:parse                 # NL-parsing regression tests
```

---

Built by [Morris Kuang](https://github.com/Morris-Kuang).
