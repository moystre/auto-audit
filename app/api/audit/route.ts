import { NextResponse } from 'next/server';
import { generateText, stepCountIs, tool } from 'ai';

export const maxDuration = 60; // seconds
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';

// ─── Rate limiter ─────────────────────────────────────────────────────────────

const RATE_LIMIT    = 5;
const WINDOW_MS     = 60 * 60 * 1000; // 1 hour

type RateEntry = { count: number; resetAt: number };
const rateMap = new Map<string, RateEntry>();

function checkRateLimit(ip: string): boolean {
  const now   = Date.now();
  const entry = rateMap.get(ip);

  if (!entry || now > entry.resetAt) {
    rateMap.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false; // not limited
  }

  if (entry.count >= RATE_LIMIT) return true; // limited

  entry.count++;
  return false;
}

function getIp(request: Request): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
    request.headers.get('x-real-ip') ??
    'unknown'
  );
}

// ─── Input schema ─────────────────────────────────────────────────────────────

const inputSchema = z.object({
  websiteUrl:     z.string().url('websiteUrl must be a valid URL.'),
  targetAudience: z.string().optional(),
  businessGoals:  z.string().optional(),
  reasoning:      z.string().optional(), // what isn't working / why they want the audit
});

// ─── Output schema ────────────────────────────────────────────────────────────

const findingSchema = z.object({
  title:            z.string(),
  severity:         z.enum(['high', 'medium', 'low']),
  confidence:       z.enum(['high', 'medium', 'low']),
  confidenceReason: z.string(), // one short sentence: why the model is or isn't sure
  why:              z.string(), // which goal or audience segment this affects
  suggestedFix:     z.string(),
  evidence:         z.string(), // specific element, quote, or observed absence
});

const auditOutputSchema = z.object({
  summary:      z.string(),
  inputQuality: z.enum(['good', 'vague']),
  findings:     z.array(findingSchema).length(5),
});

type AuditOutput = z.infer<typeof auditOutputSchema>;

// ─── SSRF protection ──────────────────────────────────────────────────────────

function isSafeUrl(urlStr: string): boolean {
  let url: URL;
  try { url = new URL(urlStr); } catch { return false; }

  if (!['http:', 'https:'].includes(url.protocol)) return false;

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, ''); // strip IPv6 brackets

  if (['localhost', '0.0.0.0', '::1'].includes(host)) return false;

  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [parseInt(ipv4[1], 10), parseInt(ipv4[2], 10)];
    if (a === 0)                           return false; // 0.x
    if (a === 127)                         return false; // 127.x loopback
    if (a === 10)                          return false; // 10.x private
    if (a === 172 && b >= 16 && b <= 31)   return false; // 172.16–31
    if (a === 192 && b === 168)            return false; // 192.168
    if (a === 169 && b === 254)            return false; // 169.254 link-local
  }

  return true;
}

// ─── Page fetcher ─────────────────────────────────────────────────────────────

type PageContent = {
  title:        string;
  metaDescription: string;
  headings:     string[];
  mainText:     string;
  ctasAndLinks: { text: string; href: string }[];
};

async function fetchPageContent(url: string): Promise<PageContent | { error: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'AuditBot/1.0 (+https://audit.micstudio.org)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });

    if (!res.ok || !res.body) return { error: 'SITE_UNREACHABLE' };

    // Stream up to 1 MB
    const MAX = 1_000_000;
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    try {
      while (total < MAX) {
        const { done, value } = await reader.read();
        if (done || !value) break;
        chunks.push(value);
        total += value.byteLength;
      }
    } finally {
      reader.cancel();
    }

    // Merge chunks, capped at MAX
    const merged = new Uint8Array(Math.min(total, MAX));
    let off = 0;
    for (const c of chunks) {
      const take = Math.min(c.byteLength, MAX - off);
      merged.set(c.subarray(0, take), off);
      off += take;
      if (off >= MAX) break;
    }

    const html = new TextDecoder().decode(merged);

    // title
    const title =
      html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.trim() ?? '';

    // meta description (attr order varies)
    const metaDescription =
      html.match(/<meta\s[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i)?.[1]?.trim() ??
      html.match(/<meta\s[^>]*content=["']([^"']+)["'][^>]*name=["']description["']/i)?.[1]?.trim() ??
      '';

    // h1-h6, strip inner tags, cap at 20
    const headings = [...html.matchAll(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi)]
      .map(m => `H${m[1]}: ${m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()}`)
      .filter(h => h.length > 5)
      .slice(0, 20);

    // stripped body text, cap at 3 000 chars
    const mainText = html
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 3_000);

    // links with text, skip fragments and very long hrefs
    const ctasAndLinks = [...html.matchAll(/<a\s[^>]*href=["']([^"'#][^"']{0,300})["'][^>]*>([\s\S]*?)<\/a>/gi)]
      .map(m => ({
        href: m[1].trim(),
        text: m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(),
      }))
      .filter(l => l.text.length > 0 && l.text.length < 200)
      .slice(0, 30);

    return { title, metaDescription, headings, mainText, ctasAndLinks };

  } catch {
    return { error: 'SITE_UNREACHABLE' };
  } finally {
    clearTimeout(timer);
  }
}

// ─── Prompts ──────────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `\
You are a UX and conversion reviewer for small business websites. Your audience is the business owner, not a designer or marketer.

Workflow:
1. Call fetchPage to retrieve the page.
2. Review the content against any provided audience, goals, and reasoning.
3. Return exactly 5 findings as JSON — no more, no fewer.

Language rules — apply these everywhere, including suggestedFix and evidence:
- Write for a small business owner. Use plain, everyday words.
- Say "button" not "CTA", "top section" not "hero", "contact form" not "lead capture",
  "reviews or testimonials" not "social proof", "page title" not "H1",
  "links" not "anchor text", "visitors" not "users".
- No jargon, no marketing terms, no technical terms.
- No em dashes (-- or —) anywhere. Use a comma, a full stop, or rewrite the sentence.
- Example copy (in suggestedFix) must stay within what the site already claims. Do not add
  health, skincare, nutrition, legal, financial, or any other product/outcome claims unless
  the site itself already makes them.

Summary rules:
- The summary describes the site and its main issues only.
- Never comment on the quality or completeness of the input provided.
- Never ask for more information or suggest adding audience/goals.
- Keep it to 2-3 sentences.

Other rules:
- Never invent facts. Base every finding only on what you observe; if evidence is thin, say so.
- If targetAudience or businessGoals are absent or vague, set inputQuality to "vague" and lower most findings to confidence "low" or "medium".
- If context is specific and useful, set inputQuality to "good".
- Prefix any confidence "low" finding's title with "Needs a human check: ".
- The "why" field must name which goal or audience segment this finding affects.
- "evidence" must quote or reference a specific element (heading text, missing button, link label, etc.).
- "suggestedFix" should be concrete and actionable, not generic.
- "confidenceReason" must be one short sentence (under 12 words) explaining why you are or are not sure.
  Write it in first person, plain language. Examples:
  "I found this in the page text." / "I can see the button label but not how it looks."
  / "I cannot see images or layout, only the text." / "The heading was missing from the page."
  Never use jargon. Never use an em dash.

After calling fetchPage, respond with ONLY valid JSON — no markdown fences, no explanation, nothing else.
Use exactly this structure:
{
  "summary": "string",
  "inputQuality": "good" | "vague",
  "findings": [
    {
      "title": "string",
      "severity": "high" | "medium" | "low",
      "confidence": "high" | "medium" | "low",
      "confidenceReason": "string",
      "why": "string",
      "suggestedFix": "string",
      "evidence": "string"
    }
  ]
}
The findings array must contain exactly 5 items.`;

function buildUserPrompt(
  url: string,
  targetAudience?: string,
  businessGoals?: string,
  reasoning?: string,
): string {
  const lines = [`Audit this website: ${url}`];
  if (targetAudience) lines.push(`Target audience: ${targetAudience}`);
  if (businessGoals)  lines.push(`Business goals: ${businessGoals}`);
  if (reasoning)      lines.push(`What is not working / reason for audit: ${reasoning}`);
  if (!targetAudience && !businessGoals && !reasoning)
    lines.push('No audience, goals, or reasoning were provided.');
  lines.push('\nCall fetchPage, then return your 5 findings.');
  return lines.join('\n');
}

// ─── Route handler ────────────────────────────────────────────────────────────

export async function POST(request: Request) {

  // 1. Rate limit
  if (checkRateLimit(getIp(request))) {
    return NextResponse.json(
      { error: 'RATE_LIMITED', message: 'Too many requests. Please try again in an hour.' },
      { status: 429 },
    );
  }

  // 2. Parse body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'INVALID_INPUT', message: 'Request body must be valid JSON.' },
      { status: 400 },
    );
  }

  // 2. Validate input
  const parsed = inputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'INVALID_INPUT', message: 'websiteUrl is required and must be a valid URL.' },
      { status: 400 },
    );
  }

  const { websiteUrl, targetAudience, businessGoals, reasoning } = parsed.data;

  if (!isSafeUrl(websiteUrl)) {
    return NextResponse.json(
      { error: 'INVALID_INPUT', message: 'URL must use http or https and must not be a private or loopback address.' },
      { status: 400 },
    );
  }

  // 3. Pre-fetch page (fail fast before the expensive model call)
  const pageContent = await fetchPageContent(websiteUrl);
  if ('error' in pageContent) {
    return NextResponse.json(
      { error: 'SITE_UNREACHABLE', message: 'Could not reach the site. Check the URL and try again.' },
      { status: 503 },
    );
  }

  // 4. Run the audit
  try {
    const result = await generateText({
      model: anthropic('claude-sonnet-4-6'),
      system: SYSTEM_PROMPT,
      prompt: buildUserPrompt(websiteUrl, targetAudience, businessGoals, reasoning),
      tools: {
        fetchPage: tool({
          description: 'Fetches a webpage and returns its title, meta description, headings, body text, and links for UX analysis.',
          inputSchema: z.object({ url: z.string().describe('The URL to fetch') }),
          execute: async () => pageContent, // pre-fetched; model's url arg is ignored
        }),
      },
      stopWhen: stepCountIs(3),
    });

    // Output.object() does not compose with tools in AI SDK v7;
    // the model responds with JSON text — parse and validate with Zod.
    const auditParsed = auditOutputSchema.safeParse(JSON.parse(result.text));
    if (!auditParsed.success) {
      console.error('[audit] output schema mismatch:', auditParsed.error);
      throw new Error('output schema mismatch');
    }
    const audit: AuditOutput = auditParsed.data;

    return NextResponse.json({ url: websiteUrl, ...audit });

  } catch (err) {
    console.error('[audit] model error:', err);
    return NextResponse.json(
      { error: 'MODEL_ERROR', message: 'The analysis failed. Please try again.' },
      { status: 500 },
    );
  }
}
