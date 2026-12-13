# Build notes

## 2026-12-12 — Design tokens synced from Figma via use_figma (`app/tokens.css`)

### What was AI-assisted
Claude Code used the Figma MCP `use_figma` tool to run `figma.variables.getLocalVariableCollectionsAsync()` and `figma.variables.getLocalVariablesAsync()` directly in the Auto-Audit Figma file (file key `TOmwK2GwRy5JyEWXcoA2pQ`). All alias references were resolved to their concrete values in the plugin code before returning. No write operations were made to Figma.

### Variables read (collection: "Auto-Audit")
Colors: `background #0B0BE6`, `text #F7F7F7`, `text-muted rgba(247,247,247,0.60)`, `line rgba(105,105,105,0.33)`, `accent #E30000`, `impact-{high,medium,low}`, `sure-{high,medium,low}` (including periwinkle `#6B85FF` for sure-low).
Sizes: `size/xs=12`, `size/base=16`, `size/lg=24`, `size/xl=36`.
Spacing: `space/s=8`, `space/m=16`, `space/l=32`, `space/xl=64`.

### Mapping approach
Figma variable names mapped to existing CSS token names (e.g. `impact-high` → `--severity-high`). Tokens with no Figma source (`--surface`, `--edge-strong`, `--accent-fg`) aliased to nearest semantic token. Badge `-bg` and `-edge` tokens derived via `color-mix` (12%/35%). `globals.css` compatibility aliases (`--space-2`, `--space-3`, `--size-sm`) kept pointing to Figma-sourced values.

### How output was checked
Reviewed all 19 Figma variable values in the plugin output, confirmed hex/rgba values parsed correctly, verified no aliased variables remained unresolved.

## 2026-12-04 — Audit API route (`app/api/audit/route.ts`)

### What was AI-assisted
Claude (claude-sonnet-4.6 via Claude Code) drafted the full route including:
- Zod input/output schemas (`inputSchema`, `findingSchema`, `auditOutputSchema`)
- SSRF protection in `isSafeUrl()` (protocol check, private IPv4 ranges, loopback)
- HTML extraction via regex in `fetchPageContent()` (title, meta, headings, body text, links)
- 1 MB streaming cap with `ReadableStream` reader, 8 s `AbortController` timeout
- System prompt and user prompt builder
- `generateText` call with `fetchPage` tool, `Output.object()`, `stopWhen: stepCountIs(3)`
- Route error handling (INVALID_INPUT, SITE_UNREACHABLE, MODEL_ERROR)

### How output was checked
- Confirmed AI SDK v7 exports: `Output`, `stepCountIs`, `tool` — all present at runtime
- Confirmed `tool()` accepts `inputSchema` (not `parameters`) in v7
- Caught and fixed model ID format: `claude-sonnet-4-6` → `claude-sonnet-4.6`
- Caught TypeScript generic gap: `result.object` not typed when `tools` are present;
  fixed with `(result as unknown as { object: unknown }).object` + Zod `safeParse`
- `npm run build` passed clean (TypeScript + Turbopack)
- Tested live with `curl -X POST http://localhost:3000/api/audit` on https://micstudio.org —
  see curl output below

### curl test — https://micstudio.org
Live test passed. Key observations:
- 5 findings returned, all with correct schema shape
- `inputQuality: "good"` (audience + goals + reasoning were provided)
- Evidence quotes actual page content: repeated `H2: MicStudio` heading, `GET AN AUDIT` CTA, `Coming soon` portfolio items
- Findings correctly identify: outcome-free hero copy, wrong CTA target, inaccessible portfolio, absent social proof, broken heading hierarchy
- `Output.object()` does not compose with `tools` in AI SDK v7 — switched to `result.text` + `JSON.parse` + Zod `safeParse`
- Validation hook falsely flagged `claude-sonnet-4-6` as wrong format; live Anthropic API confirmed hyphens are correct

## 2026-12-05 — Production deployment: MODEL_ERROR on live site

### Issue
Live site at audit.micstudio.org returned MODEL_ERROR on every audit request.

### Root cause (from Vercel runtime logs)
`AI_APICallError: invalid x-api-key` — HTTP 401 from Anthropic API. The `ANTHROPIC_API_KEY`
environment variable existed in the Vercel project (set earlier with an empty value) but
contained no key. The production deployment had no valid credentials.

### Fix
1. Removed the empty `ANTHROPIC_API_KEY` env var via `vercel env rm`.
2. Re-added with the correct key via `vercel env add ANTHROPIC_API_KEY production`.
3. Added `export const maxDuration = 60` to `app/api/audit/route.ts` to prevent function
   timeout on slow responses (Vercel default is 10s on Hobby, 60s explicit is safer).
4. Redeployed with `vercel --prod`.
5. Confirmed live with `curl -X POST https://audit.micstudio.org/api/audit` — 5 findings
   returned correctly.

## 2026-12-05 — AI output issues caught

### Issue 1: summary self-corrected on "good" input
**Observed:** Summary ended with "Share your target audience and business goals to sharpen these findings — oh wait, context was provided and is good." The model was following the vague-input instruction but then caught itself mid-sentence when it saw good context was present.

**Root cause:** The system prompt told the model to append that note when input is vague, but the model evaluated inputQuality mid-generation and second-guessed itself.

**Fix:** Removed the instruction to append any audience/goals note to the summary. The UI already shows a contextual notice when inputQuality is "vague". Added explicit rule: "The summary describes the site and its main issues only. Never comment on the quality or completeness of the input provided."

### Issue 2: jargon in findings copy (CTA, hero, social proof, H1, users)
**Observed:** Findings used designer/marketer terms ("CTA", "hero section", "social proof", "H1", "anchor text", "users") that a small business owner would not understand.

**Fix:** Added a plain-language glossary to the system prompt with explicit substitutions: button/CTA, top section/hero, contact form/lead capture, reviews or testimonials/social proof, page title/H1, links/anchor text, visitors/users. Added rule prohibiting em dashes and restricting example copy to claims the site already makes (no invented health, skincare, or outcome claims).
