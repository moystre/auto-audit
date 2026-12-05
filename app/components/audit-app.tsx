'use client';

import { useState, useRef, type FormEvent, type ReactNode } from 'react';

// ── Types ──────────────────────────────────────────────────────────────────

type Severity   = 'high' | 'medium' | 'low';
type Confidence = 'high' | 'medium' | 'low';
type ErrorCode  = 'INVALID_INPUT' | 'SITE_UNREACHABLE' | 'MODEL_ERROR' | 'RATE_LIMITED';

type Finding = {
  title: string;
  severity: Severity;
  confidence: Confidence;
  confidenceReason: string;
  why: string;
  suggestedFix: string;
  evidence: string;
};

type AuditResult = {
  url: string;
  summary: string;
  inputQuality: 'good' | 'vague';
  findings: Finding[];
};

type FormValues = {
  websiteUrl: string;
  targetAudience: string;
  businessGoals: string;
  reasoning: string;
};

type UIState =
  | { phase: 'idle' }
  | { phase: 'loading'; stage: string }
  | { phase: 'success'; data: AuditResult }
  | { phase: 'error'; code: ErrorCode };

// ── Static config ──────────────────────────────────────────────────────────

const STAGES = [
  'Fetching the site...',
  'Analysing the page...',
  'Preparing your findings...',
];

const SEVERITY_STYLES: Record<Severity, { label: string; cls: string }> = {
  high:   { label: 'High impact',   cls: 'bg-severity-high-bg text-severity-high border border-severity-high-edge font-mono text-xs uppercase tracking-[0.02em]' },
  medium: { label: 'Medium impact', cls: 'bg-severity-medium-bg text-severity-medium border border-severity-medium-edge font-mono text-xs uppercase tracking-[0.02em]' },
  low:    { label: 'Low impact',    cls: 'bg-severity-low-bg text-severity-low border border-severity-low-edge font-mono text-xs uppercase tracking-[0.02em]' },
};

const CONFIDENCE_LABEL: Record<Confidence, string> = {
  high:   'AI is sure',
  medium: 'AI is fairly sure',
  low:    'AI is unsure - please check',
};
const CONFIDENCE_CLS: Record<Confidence, string> = {
  high:   'bg-confidence-high-bg text-confidence-high border border-confidence-high-edge font-mono text-xs uppercase tracking-[0.02em]',
  medium: 'bg-confidence-medium-bg text-confidence-medium border border-confidence-medium-edge font-mono text-xs uppercase tracking-[0.02em]',
  low:    'bg-confidence-low-bg text-confidence-low border border-confidence-low-edge font-mono text-xs uppercase tracking-[0.02em]',
};

const ERROR_COPY: Record<ErrorCode, { title: string; body: string }> = {
  INVALID_INPUT:    { title: 'Check the URL',      body: 'Please enter a full website address, including https://' },
  SITE_UNREACHABLE: { title: 'Site not reachable', body: 'We could not load that website. Check the URL is correct and publicly accessible, then try again.' },
  MODEL_ERROR:      { title: 'Analysis failed',    body: 'Something went wrong. Please try again in a moment.' },
  RATE_LIMITED:     { title: 'Too many audits',    body: 'You have run 5 audits in the past hour. Please wait a little while before trying again.' },
};

// ── Helpers ────────────────────────────────────────────────────────────────

/** Strip the "Needs a human check: " prefix the model adds to low-confidence titles. */
function cleanTitle(title: string): string {
  return title.replace(/^needs a human check:\s*/i, '').trim();
}

// ── Main component ──────────────────────────────────────────────────────────

export default function AuditApp() {
  const [form, setForm] = useState<FormValues>({
    websiteUrl: '',
    targetAudience: '',
    businessGoals: '',
    reasoning: '',
  });
  const [ui, setUi] = useState<UIState>({ phase: 'idle' });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  function clearTimers() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    clearTimers();
    setUi({ phase: 'loading', stage: STAGES[0] });

    timers.current = [
      setTimeout(
        () => setUi(u => u.phase === 'loading' ? { phase: 'loading', stage: STAGES[1] } : u),
        3_000,
      ),
      setTimeout(
        () => setUi(u => u.phase === 'loading' ? { phase: 'loading', stage: STAGES[2] } : u),
        11_000,
      ),
    ];

    try {
      const res  = await fetch('/api/audit', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(form),
      });
      clearTimers();
      const data = await res.json();
      if (!res.ok) {
        setUi({ phase: 'error', code: (data.error as ErrorCode) ?? 'MODEL_ERROR' });
      } else {
        setUi({ phase: 'success', data });
      }
    } catch {
      clearTimers();
      setUi({ phase: 'error', code: 'MODEL_ERROR' });
    }
  }

  const showForm = ui.phase === 'idle' || ui.phase === 'error';

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-xl px-6 py-16">

        {/* ── Intro ── */}
        <header className="mb-10">
          <p className="mb-3 font-mono text-xs uppercase tracking-[0.02em] text-muted">
            MicStudio
          </p>
          <h1 className="mb-3 text-3xl font-medium tracking-tight text-foreground">
            Website Audit
          </h1>
          <p className="text-sm leading-relaxed text-muted">
            An AI-powered first pass at your site&rsquo;s UX and conversion
            potential. Not a full audit, but a useful starting point.
          </p>
        </header>

        {/* ── Error banner ── */}
        {ui.phase === 'error' && (
          <div
            role="alert"
            className="mb-6 animate-fade-in border border-accent bg-severity-high-bg px-4 py-3"
          >
            <p className="font-mono text-xs uppercase tracking-[0.02em] text-accent">
              {ERROR_COPY[ui.code].title}
            </p>
            <p className="mt-1 text-sm text-foreground">
              {ERROR_COPY[ui.code].body}
            </p>
          </div>
        )}

        {/* ── Form ── */}
        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="animate-fade-in space-y-5"
            noValidate
          >
            <Field
              id="websiteUrl"
              label="Current website"
              required
            >
              <input
                id="websiteUrl"
                type="url"
                required
                autoComplete="url"
                placeholder="https://example.com"
                value={form.websiteUrl}
                onChange={e => setForm(f => ({ ...f, websiteUrl: e.target.value }))}
                className="input-base"
              />
            </Field>

            <Field
              id="targetAudience"
              label="Target audience"
            >
              <input
                id="targetAudience"
                type="text"
                placeholder="e.g. small business owners, coffee shops"
                value={form.targetAudience}
                onChange={e => setForm(f => ({ ...f, targetAudience: e.target.value }))}
                className="input-base"
              />
            </Field>

            <Field
              id="businessGoals"
              label="Business goals"
            >
              <input
                id="businessGoals"
                type="text"
                placeholder="e.g. book a discovery call, get more project enquiries"
                value={form.businessGoals}
                onChange={e => setForm(f => ({ ...f, businessGoals: e.target.value }))}
                className="input-base"
              />
            </Field>

            <Field
              id="reasoning"
              label="What is not working?"
            >
              <textarea
                id="reasoning"
                rows={3}
                placeholder="e.g. bounce rate is high and I am not getting enquiries"
                value={form.reasoning}
                onChange={e => setForm(f => ({ ...f, reasoning: e.target.value }))}
                className="input-base resize-none"
              />
            </Field>

            <button
              type="submit"
              className="w-full border border-foreground bg-transparent px-5 py-2 font-mono text-xs uppercase tracking-[0.02em] text-foreground transition-colors hover:bg-foreground hover:text-accent-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              Get my audit
            </button>
          </form>
        )}

        {/* ── Loading ── */}
        {ui.phase === 'loading' && (
          <div
            aria-live="polite"
            className="flex animate-fade-in flex-col items-center gap-4 py-20"
          >
            <div
              aria-hidden="true"
              className="h-5 w-5 animate-spin rounded-full border-2 border-edge border-t-foreground"
            />
            <p className="font-mono text-xs uppercase tracking-[0.02em] text-muted">{ui.stage}</p>
          </div>
        )}

        {/* ── Results ── */}
        {ui.phase === 'success' && (
          <div className="animate-fade-in space-y-8">

            {/* Vague input notice */}
            {ui.data.inputQuality === 'vague' && (
              <div className="border border-edge px-4 py-4">
                <p className="text-sm text-foreground">
                  These findings are based on limited context. Adding your target
                  audience and business goals will make them sharper.
                </p>
                <button
                  type="button"
                  onClick={() => setUi({ phase: 'idle' })}
                  className="mt-2 text-sm text-foreground underline underline-offset-2 hover:no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground focus-visible:outline-offset-2"
                >
                  Edit and re-run
                </button>
              </div>
            )}

            {/* Findings */}
            <section>
              <p className="mb-3 font-mono text-xs uppercase tracking-[0.02em] text-muted">
                Findings
              </p>
              <ul className="divide-y divide-edge" role="list">
                {ui.data.findings.map((finding, i) => (
                  <li key={i}>
                    <FindingCard finding={finding} index={i + 1} />
                  </li>
                ))}
              </ul>
            </section>

            {/* Human handover */}
            <div className="border-t border-edge pt-8 text-center">
              <p className="mb-4 text-sm text-muted">
                Want a full review? A designer can go deeper.
              </p>
              <a
                href="https://calendly.com/micstudio/30min"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 border border-foreground bg-transparent px-5 py-2 font-mono text-xs uppercase tracking-[0.02em] text-foreground transition-colors hover:bg-foreground hover:text-accent-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
              >
                Review with a designer
              </a>
            </div>

          </div>
        )}

      </div>
    </main>
  );
}

// ── Field wrapper ──────────────────────────────────────────────────────────

function Field({
  id,
  label,
  required,
  helper,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  helper?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-mono text-xs uppercase tracking-[0.02em] text-foreground">
        {label}
        {required && (
          <>
            <span className="ml-1 text-accent" aria-hidden="true">*</span>
            <span className="sr-only"> (required)</span>
          </>
        )}
      </label>
      {children}
      {helper && (
        <p className="mt-1 text-xs text-muted">{helper}</p>
      )}
    </div>
  );
}

// ── Finding card ───────────────────────────────────────────────────────────

function FindingCard({ finding, index }: { finding: Finding; index: number }) {
  const sev  = SEVERITY_STYLES[finding.severity];
  const conf = {
    label: CONFIDENCE_LABEL[finding.confidence],
    cls:   CONFIDENCE_CLS[finding.confidence],
  };
  const title = cleanTitle(finding.title);

  return (
    <article
      className="py-6"
      aria-label={`Finding ${index}: ${title}`}
    >
      {/* Badges */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center px-2 py-0.5 ${sev.cls}`}>
          {sev.label}
        </span>
        <span className={`inline-flex items-center px-2 py-0.5 ${conf.cls}`}>
          {conf.label}
        </span>
      </div>

      {/* Title */}
      <h3 className="mb-1 text-sm font-semibold leading-snug text-foreground">
        {title}
      </h3>
      <p className="mb-3 text-xs text-muted">{finding.confidenceReason}</p>

      {/* Suggested fix */}
      <div className="mb-4">
        <p className="mb-1 font-mono text-xs uppercase tracking-[0.02em] text-muted">
          Suggested fix
        </p>
        <p className="text-sm leading-relaxed text-foreground">
          {finding.suggestedFix}
        </p>
      </div>

      {/* Expandable: Why this matters */}
      <details className="group">
        <summary
          className="flex cursor-pointer select-none list-none items-center gap-1.5 font-mono text-xs uppercase tracking-[0.02em] text-muted transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden"
        >
          {/* Chevron */}
          <svg
            className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-open:rotate-90"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z"
              clipRule="evenodd"
            />
          </svg>
          Why this matters
        </summary>

        <div className="detail-content mt-3 space-y-3 pl-5">
          <p className="text-sm leading-relaxed text-foreground">
            {finding.why}
          </p>
          <p className="border-l-2 border-edge pl-3 text-sm italic leading-relaxed text-muted">
            {finding.evidence}
          </p>
        </div>
      </details>
    </article>
  );
}
