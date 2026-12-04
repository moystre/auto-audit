# Audit Assistant
AI UX & conversion audit copilot for small business websites. Portfolio prototype by Michał Adam (MicStudio).

## Stack
- Next.js (App Router), React, TypeScript, Tailwind
- Vercel AI SDK + Anthropic API. Key in ANTHROPIC_API_KEY (.env.local), never commit keys
- Deployed on Vercel at audit.micstudio.org

## Product rules
- Audit form inputs: websiteUrl (required), targetAudience, businessGoals, reasoning (what is not working)
- Return 5 findings, each with: title, severity (high/medium/low), confidence (high/medium/low), why (goal/audience affected), suggestedFix, evidence
- Label confidence "low" findings "Needs a human check: " (title prefix)
- If audience or goals are missing/vague: set inputQuality "vague", lower confidence, add note asking for context
- Design every state: empty, loading, success, partial, error, site unreachable, vague input
- Human handover: "Review with a designer" links to https://calendly.com/micstudio/30min
- Never invent facts about the site; if evidence is missing, say so
- Error codes from API: INVALID_INPUT, SITE_UNREACHABLE, MODEL_ERROR

## Design rules
- Use design tokens from app/tokens.css (colour, type, spacing, radius); no hard-coded values
- Calm, minimal, editorial look; plain fade-in only, no slide animations
- Accessible: semantic HTML, keyboard support, visible focus, respect reduced motion
- No em dashes in UI copy

## Workflow
- Work in small steps; explain the plan before larger changes
- Commit after each working step with a clear message
- Log AI-assisted steps and how output was checked in NOTES.md (feeds the README)
