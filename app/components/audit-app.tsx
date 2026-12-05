'use client';

import { useState, useRef, type FormEvent, type ReactNode } from 'react';

// ── Types ──────────────────────────────────────────────────────────────────

type Severity   = 'high' | 'medium' | 'low';
type Confidence = 'high' | 'medium' | 'low';
type ErrorCode  = 'INVALID_INPUT' | 'SITE_UNREACHABLE' | 'MODEL_ERROR';

type Finding = {
  title: string;
  severity: Severity;
  confidence: Confidence;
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
  high:   { label: 'High',   cls: 'bg-severity-high-bg text-severity-high border border-severity-high-edge' },
  medium: { label: 'Medium', cls: 'bg-severity-medium-bg text-severity-medium border border-severity-medium-edge' },
  low:    { label: 'Low',    cls: 'bg-severity-low-bg text-severity-low border border-severity-low-edge' },
};

// Low confidence reuses the low-confidence tokens and shows a distinct label.
const CONFIDENCE_LABEL: Record<Confidence, string> = {
  high:   'High confidence',
  medium: 'Medium confidence',
  low:    'Needs a human check',
};
const CONFIDENCE_CLS: Record<Confidence, string> = {
  high:   'bg-confidence-high-bg text-confidence-high',
  medium: 'bg-confidence-medium-bg text-confidence-medium',
  low:    'bg-confidence-low-bg text-confidence-low',
};

const ERROR_COPY: Record<ErrorCode, { title: string; body: string }> = {
  INVALID_INPUT:    { title: 'Check the URL',      body: 'Please enter a full website address, including https://' },
  SITE_UNREACHABLE: { title: 'Site not reachable', body: 'We could not load that website. Check the URL is correct and publicly accessible, then try again.' },
  MODEL_ERROR:      { title: 'Analysis failed',    body: 'Something went wrong. Please try again in a moment.' },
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
          <p className="mb-3 text-xs font-medium uppercase tracking-widest text-muted">
            MicStudio
          </p>
          <h1 className="mb-3 text-3xl font-semibold tracking-tight text-foreground">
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
            className="mb-6 animate-fade-in rounded-lg border border-severity-high-edge bg-severity-high-bg px-4 py-3"
          >
            <p className="text-sm font-medium text-severity-high">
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
              helper="Full URL including https://"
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
              helper="Who are your main customers? e.g. local restaurants, yoga studios"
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
              helper="What do you want visitors to do? e.g. get more enquiries, book a class"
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
              helper="What prompted this audit? e.g. visitors leave without contacting me"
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
              className="w-full rounded-md bg-accent py-3 text-sm font-medium text-accent-fg transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
              className="h-5 w-5 animate-spin rounded-full border-2 border-edge border-t-accent"
            />
            <p className="text-sm text-muted">{ui.stage}</p>
          </div>
        )}

        {/* ── Results ── */}
        {ui.phase === 'success' && (
          <div className="animate-fade-in space-y-8">

            {/* Vague input notice */}
            {ui.data.inputQuality === 'vague' && (
              <div className="rounded-lg border border-edge bg-surface px-4 py-4">
                <p className="text-sm text-foreground">
                  These findings are based on limited context. Adding your target
                  audience and business goals will make them sharper.
                </p>
                <button
                  type="button"
                  onClick={() => setUi({ phase: 'idle' })}
                  className="mt-2 rounded-sm text-sm font-medium text-accent underline underline-offset-2 hover:no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2"
                >
                  Edit and re-run
                </button>
              </div>
            )}

            {/* Summary */}
            <section>
              <p className="mb-2 text-xs font-medium uppercase tracking-widest text-muted">
                Summary
              </p>
              <p className="text-sm leading-relaxed text-foreground">
                {ui.data.summary}
              </p>
            </section>

            {/* Findings */}
            <section>
              <p className="mb-3 text-xs font-medium uppercase tracking-widest text-muted">
                Findings
              </p>
              <ul className="space-y-3" role="list">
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
                className="inline-flex items-center gap-2 rounded-md bg-accent px-6 py-3 text-sm font-medium text-accent-fg transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-foreground">
        {label}
        {required && (
          <>
            <span className="ml-1 text-severity-high" aria-hidden="true">*</span>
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
      className="rounded-lg border border-edge bg-surface px-5 py-4"
      aria-label={`Finding ${index}: ${title}`}
    >
      {/* Badges */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${sev.cls}`}>
          {sev.label}
        </span>
        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${conf.cls}`}>
          {conf.label}
        </span>
      </div>

      {/* Title */}
      <h3 className="mb-3 text-sm font-semibold leading-snug text-foreground">
        {title}
      </h3>

      {/* Suggested fix */}
      <div className="mb-4">
        <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted">
          Suggested fix
        </p>
        <p className="text-sm leading-relaxed text-foreground">
          {finding.suggestedFix}
        </p>
      </div>

      {/* Expandable: Why this matters */}
      <details className="group">
        <summary
          className="flex cursor-pointer select-none list-none items-center gap-1.5 rounded-sm text-xs font-medium text-muted transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden"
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
