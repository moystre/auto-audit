# Audit Assistant

AI-powered UX and conversion audit tool for small business websites. A portfolio prototype by [Michał Adam](https://micstudio.org) (MicStudio).

Live at **[audit.micstudio.org](https://audit.micstudio.org)**

---

## What it does

Enter a website URL along with optional context (target audience, business goals, what is not working) and the tool fetches the page, analyses it with Claude, and returns five structured findings — each with a severity rating, a confidence level, a plain-English explanation, a suggested fix, and evidence from the actual page.

## Stack

- **Next.js 16** (App Router, TypeScript)
- **Vercel AI SDK** + **Anthropic Claude** (`claude-sonnet-4-6`)
- **Tailwind CSS v4** with CSS custom property tokens
- **Geist** (body/headings) + **Azeret Mono** (labels) via `next/font/google`
- Deployed on **Vercel** at audit.micstudio.org

## Features

- Fetches the target page server-side (1 MB cap, 8 s timeout, SSRF protection)
- Returns exactly 5 findings: title, severity, confidence, confidence reason, why it matters, suggested fix, evidence
- Flags low-confidence findings and vague input separately in the UI
- In-memory rate limit: 5 audits per IP per hour
- Plain language throughout — no jargon, written for business owners

## Local development

```bash
npm install
```

Create `.env.local`:

```
ANTHROPIC_API_KEY=your_key_here
```

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Project structure

```
app/
  api/audit/route.ts   # POST handler: rate limit, SSRF check, page fetch, AI call
  components/
    audit-app.tsx      # Client component: form, loading, results, error states
  tokens.css           # Design tokens (colours, type, spacing, radius)
  globals.css          # Tailwind setup, input styles, animations
  layout.tsx           # Font loading, root layout
  page.tsx             # Entry point
NOTES.md               # Build log: AI-assisted steps, issues caught, fixes applied
```

## Design

Calm, minimal, editorial. Beige background (`#F8F7F5`), near-black text (`#020212`), red accent (`#E30000`) only for errors and required markers. Square corners throughout. All values come from `tokens.css`.

## Human handover

Results include a "Review with a designer" link to book a call at [calendly.com/micstudio/30min](https://calendly.com/micstudio/30min).
