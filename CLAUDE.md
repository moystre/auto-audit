# Audit Assistant
AI UX & conversion audit copilot for small business websites. Portfolio prototype by Michał Adam (MicStudio).

## Stack
- Next.js (App Router), React, TypeScript, Tailwind
- Vercel AI SDK + Anthropic API. Key in ANTHROPIC_API_KEY (.env.local), never commit keys
- Deployed on Vercel at audit.micstudio.org

## Product rules
- Return 5 findings, each with: title, severity (high/medium/low), confidence (high/medium/low), why, suggested fix, evidence
- Label low-confidence findings "Needs a human check"
- Design every state: empty, loading, success, partial, error, site unreachable, vague input
- Human handover: "Review with a designer" links to https://calendly.com/micstudio/30min
- Never invent facts about the site; if evidence is missing, say so

## Design rules
- Use design tokens from app/tokens.css (colour, type, spacing, radius); no hard-coded values
- Calm, minimal, editorial look; plain fade-in only, no slide animations
- Accessible: semantic HTML, keyboard support, visible focus, respect reduced motion
- No em dashes in UI copy

## Workflow
- Work in small steps; explain the plan before larger changes
- Commit after each working step with a clear message
- Log AI-assisted steps and how output was checked in NOTES.md (feeds the README)
