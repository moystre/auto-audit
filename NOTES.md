# Build notes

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
