# Auto-Audit

An AI-powered UX and conversion audit tool for small business websites, built as a portfolio prototype by [Michał Adam](https://micstudio.org) (MicStudio).

**Live: [audit.micstudio.org](https://audit.micstudio.org)**

---

## The problem

Small business owners cannot afford a full UX audit, but most of their websites have fixable issues that cost them enquiries. Auto-Audit gives them a structured, plain-English first pass in under 30 seconds, then hands off to a designer for the work that requires human judgement.

---

## How it works

1. The user enters their URL plus optional context: target audience, business goals, what is not working.
2. The API route uses a `fetchPage` tool (via Vercel AI SDK) to fetch the page server-side, extract text, headings, links, and meta, then pass it to Claude.
3. Claude returns exactly five findings. Each includes:
   - **Impact** (high / medium / low) and **How sure the AI is** (AI is sure / fairly sure / unsure, please check)
   - A one-line confidence reason ("I found this in the page text" or "I cannot see images, only text")
   - A plain-English suggested fix and a quoted piece of evidence from the page
4. A "Review with a designer" button links to a Calendly booking for a full review.

---

## My AI workflow

The build was done entirely in **Claude Code** with a structured collaboration setup:

- **`CLAUDE.md`** at the project root sets the product rules, design constraints, and coding conventions. Claude reads this on every session.
- **`.claude/settings.json`** pre-approves shell commands so the session does not stall on permission prompts.
- **Plan-first prompting**: for each major feature I asked Claude to plan first and waited for my approval before it wrote any code. This kept changes reviewable and avoidable.
- **`NOTES.md`** is a build log I asked Claude to maintain: every AI-assisted step, what was checked, issues caught, and how they were fixed.

---

## AI output issues I caught

Working with Claude on the prompt and reviewing real outputs surfaced several problems I had to fix.

**1. Self-correcting summary**
Claude appended "Share your target audience and business goals to sharpen these findings -- oh wait, context was provided and is good." to the summary. It was following a vague-input instruction but then second-guessed itself mid-sentence when it saw good context.

Fix: removed the instruction to include that note in the summary entirely. The UI shows it separately based on the `inputQuality` field returned by the model.

**2. Jargon (CTA, hero, social proof, H1)**
Findings used designer terms a small business owner would not understand.

Fix: added an explicit substitution list to the system prompt: button for CTA, top section for hero, reviews or testimonials for social proof, page title for H1. Tested against real output to confirm compliance.

**3. Unverifiable product claims in suggested fixes**
Example copy in findings occasionally introduced health or outcome claims ("this moisturiser improves skin tone") that the site did not make.

Fix: added a rule to the system prompt restricting example copy to claims the site itself already makes.

**4. Unclear confidence labels**
"High confidence" and "Medium confidence" did not tell a non-technical user anything useful.

Fix: renamed to "AI is sure", "AI is fairly sure", "AI is unsure, please check". Added a `confidenceReason` field: a first-person sentence the model writes for each finding explaining why it is or is not confident ("I can see the button label but not how it looks on the page").

---

## Stack

- Next.js 16 (App Router, TypeScript)
- Vercel AI SDK + Anthropic Claude (`claude-sonnet-4-6`)
- Tailwind CSS v4 with CSS custom property tokens
- Geist (body/headings) + Azeret Mono (labels) via `next/font/google`
- Deployed on Vercel, custom domain via Google Cloud DNS

---

## Run locally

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

---

## Design tokens

All visual values live in `app/tokens.css` as CSS custom properties. Components reference tokens via Tailwind utilities mapped in `app/globals.css`; nothing is hard-coded.

**Figma Variables are the source of truth.** The token file is kept in sync with the [Auto-Audit Figma file](https://www.figma.com/design/TOmwK2GwRy5JyEWXcoA2pQ/Auto-Audit) using the **Figma MCP** inside Claude Code. When the Figma variables change, run the sync prompt and Claude rewrites `tokens.css` to match.

| Token group | Variables |
|---|---|
| Base palette | `--background`, `--foreground`, `--surface`, `--muted`, `--edge`, `--edge-strong`, `--accent`, `--accent-fg` |
| Severity badges | `--severity-{high,medium,low}` — bg and border derived via `color-mix` at 12 % and 35 % |
| Confidence badges | `--confidence-{high,medium,low}` — same derivation pattern |
| Type | `--size-sm` |
| Spacing | `--space-2`, `--space-3` |
| Radius | `--rad-{sm,md,lg,xl,full}` (all `0` — square corners) |
| Animation | `--duration-fade` |

Text selection (`::selection`) is derived from `--foreground` / `--background`, so it inverts automatically with theme changes.
