"use client";

import {
  useEffect,
  useState,
  useRef,
  type FormEvent,
  type ReactNode,
} from "react";

import type { Finding, Level } from "./findings-types";
import { PriorityMap } from "./priority-map";
import { ConfidencePixels } from "./confidence-pixels";
import { PixelLoader } from "./pixel-loader";

type ErrorCode =
  | "INVALID_INPUT"
  | "SITE_UNREACHABLE"
  | "MODEL_ERROR"
  | "RATE_LIMITED";

type AuditResult = {
  url: string;
  summary: string;
  inputQuality: "good" | "vague";
  findings: Finding[];
};

type FormValues = {
  websiteUrl: string;
  targetAudience: string;
  businessGoals: string;
  reasoning: string;
};

type UIState =
  | { phase: "idle" }
  | { phase: "loading"; stage: string }
  | { phase: "success"; data: AuditResult }
  | { phase: "error"; code: ErrorCode };

const SEVERITY_STYLES: Record<
  Level,
  { label: string; cls: string }
> = {
  high: {
    label: "High impact",
    cls: "bg-severity-high-bg text-severity-high border border-severity-high-edge font-mono text-xs uppercase tracking-[0.02em]",
  },
  medium: {
    label: "Medium impact",
    cls: "bg-severity-medium-bg text-severity-medium border border-severity-medium-edge font-mono text-xs uppercase tracking-[0.02em]",
  },
  low: {
    label: "Low impact",
    cls: "bg-severity-low-bg text-severity-low border border-severity-low-edge font-mono text-xs uppercase tracking-[0.02em]",
  },
};

const CONFIDENCE_LABEL: Record<Level, string> = {
  high: "AI is sure",
  medium: "AI is fairly sure",
  low: "AI is unsure - please check",
};

const CONFIDENCE_CLS: Record<Level, string> = {
  high: "bg-confidence-high-bg text-confidence-high border border-confidence-high-edge",
  medium:
    "bg-confidence-medium-bg text-confidence-medium border border-confidence-medium-edge",
  low: "bg-confidence-low-bg text-confidence-low border border-confidence-low-edge",
};

const ERROR_COPY: Record<
  ErrorCode,
  { title: string; body: string }
> = {
  INVALID_INPUT: {
    title: "Check the URL",
    body: "Please enter a full website address, including https://",
  },
  SITE_UNREACHABLE: {
    title: "Site not reachable",
    body: "We could not load that website. Check the URL is correct and publicly accessible, then try again.",
  },
  MODEL_ERROR: {
    title: "Analysis failed",
    body: "Something went wrong. Please try again in a moment.",
  },
  RATE_LIMITED: {
    title: "Too many audits",
    body: "You have run 5 audits in the past hour. Please wait a little while before trying again.",
  },
};

function getErrorCopy(code: string): { title: string; body: string } {
  return ERROR_COPY[code as ErrorCode] ?? ERROR_COPY.MODEL_ERROR;
}

function cleanTitle(title: string): string {
  return title
    .replace(/^needs a human check:\s*/i, "")
    .trim();
}

/* ── Layout constants (Tailwind v4, tokens only) ── */

// Mono: Azeret Mono 300, 12px, line-height 1.4, normal case
const MONO = "font-mono text-xs font-light leading-[1.4]";
// Uppercase is used only for nav links, footer links and buttons
const MONO_UPPER = `${MONO} uppercase`;
// Section top padding: 64px phone / 96px tablet / 128px desktop
const SECTION_PAD = "pt-16 min-[810px]:pt-24 min-[1200px]:pt-32";
// 4-column page grid, 8px outer padding, 8px gutter; single column < 810px
const GRID =
  "grid grid-cols-1 gap-2 px-2 min-[810px]:grid-cols-4";
// Two-column span that degrades to full width on the phone grid
const HALF = "col-span-full min-[810px]:col-span-2";

const BUTTON_CLASS =
  "inline-flex w-full items-center justify-center border border-foreground bg-transparent px-5 py-3 font-mono text-xs font-light uppercase leading-[1.4] text-foreground transition-colors hover:bg-foreground hover:text-background focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foreground";

const INPUT_LABEL_CLASS = `${MONO} mb-2 block text-foreground`;

export default function AuditApp() {
  const [form, setForm] = useState<FormValues>({
    websiteUrl: "",
    targetAudience: "",
    businessGoals: "",
    reasoning: "",
  });

  const [ui, setUi] = useState<UIState>({
    phase: "idle",
  });

  const [selectedIndex, setSelectedIndex] = useState<
    number | null
  >(null);

  const timers = useRef<
    ReturnType<typeof setTimeout>[]
  >([]);

  function clearTimers() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    clearTimers();
    setSelectedIndex(null);
    setUi({ phase: "loading", stage: "" });

    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      const data = await res.json();

      if (!res.ok) {
        const raw: string = data.error ?? "MODEL_ERROR";
        const code = (raw in ERROR_COPY ? raw : "MODEL_ERROR") as ErrorCode;
        setUi({ phase: "error", code });
      } else {
        setUi({
          phase: "success",
          data,
        });
      }
    } catch {
      setUi({
        phase: "error",
        code: "MODEL_ERROR",
      });
    }
  }

  function handleFindingSelect(index: number) {
    setSelectedIndex(index);
  }

  const showForm =
    ui.phase === "idle" || ui.phase === "error";

  // Desktop: no page scroll while the form or loader shows; scrolling
  // comes back when results appear (they are taller than the screen).
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px) and (min-height: 760px)");
    const apply = () => {
      const locked = ui.phase !== "success" && mq.matches;
      document.documentElement.classList.toggle("lock-scroll", locked);
      const lenis = (window as unknown as { __lenis?: { stop: () => void; start: () => void } }).__lenis;
      if (locked) {
        window.scrollTo(0, 0);
        lenis?.stop();
      } else {
        lenis?.start();
      }
    };
    apply();
    mq.addEventListener("change", apply);
    return () => {
      mq.removeEventListener("change", apply);
      document.documentElement.classList.remove("lock-scroll");
    };
  }, [ui.phase]);

  return (
    <main className={`${GRID} flex-1 pb-24`}>
      {/* ── HERO + FORM: title and intro left, form right, same top line ── */}
      <section className="col-span-full grid grid-cols-1 gap-2 pt-[66px] min-[810px]:grid-cols-4 min-[810px]:pt-[98px] min-[1200px]:pt-[162px]">
        <div className={HALF}>
          <h1 className="text-[48px] font-medium leading-none tracking-normal text-foreground min-[810px]:text-[72px] min-[1200px]:text-[108px]">
            Auto-Audit
          </h1>

          <p className="mt-6 max-w-[560px] text-[18px] font-medium leading-[1.25] text-foreground min-[810px]:text-[20px] min-[1200px]:text-[22px]">
            An AI-powered first pass at your site&apos;s UX and
            conversion potential. Not a full audit, but a useful
            starting point.
          </p>

          <div className="mt-12">
            <p className={`${MONO} text-muted`}>How it works</p>
            <ol className={`mt-4 space-y-2 ${MONO} text-foreground`}>
              <li>1. Tell it about your site and goals</li>
              <li>2. It reads your page and finds 5 issues</li>
              <li>3. Review with a designer if you want to go deeper</li>
            </ol>
          </div>
        </div>

        <div className={`${HALF} mt-12 min-[810px]:mt-0`}>
            {ui.phase === "error" && (
              <div
                role="alert"
                className="animate-fade-in mb-6 border border-accent bg-severity-high-bg px-4 py-3"
              >
                <p className={`${MONO} text-accent`}>
                  {getErrorCopy(ui.code).title}
                </p>

                <p className="mt-1 text-sm text-foreground">
                  {getErrorCopy(ui.code).body}
                </p>
              </div>
            )}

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
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        websiteUrl: e.target.value,
                      }))
                    }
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
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        targetAudience: e.target.value,
                      }))
                    }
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
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        businessGoals: e.target.value,
                      }))
                    }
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
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        reasoning: e.target.value,
                      }))
                    }
                    className="input-base resize-none"
                  />
                </Field>

                <button type="submit" className={BUTTON_CLASS}>
                  Get my audit
                </button>
              </form>
            )}

            {ui.phase === "loading" && (
              <div className="flex animate-fade-in flex-col items-start gap-4 py-10">
                <PixelLoader />
              </div>
            )}

            {ui.phase === "success" && (
              <div className="animate-fade-in">
                <p className={`${MONO} mb-3 text-muted`}>Summary</p>
                <p className="text-[18px] font-medium leading-[1.25] text-foreground min-[810px]:text-[20px] min-[1200px]:text-[22px]">
                  {ui.data.summary}
                </p>
                <button
                  type="button"
                  onClick={() => setUi({ phase: "idle" })}
                  className={`${MONO_UPPER} mt-6 underline underline-offset-2 transition-colors hover:text-muted focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foreground`}
                >
                  Run another audit
                </button>
              </div>
            )}
          </div>
        </section>

      {/* ── RESULTS ── */}
      {ui.phase === "success" && (
        <section className={`col-span-full grid grid-cols-1 gap-2 min-[810px]:grid-cols-4 ${SECTION_PAD}`}>
          {/* Priority map - sticky below the fixed header on >= 1024px */}
          <div className="col-span-full min-[810px]:col-span-2 lg:col-span-2">
            <div className="self-start lg:sticky lg:top-16">
              <p
                id="priority-heading"
                className={`${MONO} mb-3 text-muted`}
              >
                Priority map
              </p>

              <PriorityMap
                findings={ui.data.findings}
                selectedIndex={selectedIndex}
                onSelect={handleFindingSelect}
              />
            </div>
          </div>

          {/* Summary + findings + handover */}
          <div className="col-span-full min-[810px]:col-span-2 lg:col-span-2">
            {/* Vague input notice */}
            {ui.data.inputQuality === "vague" && (
              <div className="mb-10 border border-edge px-4 py-4">
                <p className="text-sm text-foreground">
                  These findings are based on limited context.
                  Adding your target audience and business goals
                  will make them sharper.
                </p>

                <button
                  type="button"
                  onClick={() =>
                    setUi({ phase: "idle" })
                  }
                  className={`${MONO_UPPER} mt-3 underline underline-offset-2 transition-colors hover:text-muted focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foreground`}
                >
                  Edit and re-run
                </button>
              </div>
            )}

            {/* Findings */}
            <p
              id="findings-heading"
              className={`${MONO} mb-3 text-muted`}
            >
              Findings
            </p>

            <ul
              className="divide-y divide-edge"
              role="list"
            >
              {ui.data.findings.map((finding, i) => (
                <li key={i}>
                  <FindingCard
                    finding={finding}
                    index={i + 1}
                    selected={selectedIndex === i}
                  />
                </li>
              ))}
            </ul>

            {/* Human handover */}
            <div className="border-t border-edge pt-8 text-center">
              <p className="mb-4 text-sm text-muted">
                Want a full review? A designer can go deeper.
              </p>

              <a
                href="https://calendly.com/micstudio/30min"
                target="_blank"
                rel="noopener noreferrer"
                className={BUTTON_CLASS.replace("w-full", "w-auto")}
              >
                Review with a designer
              </a>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

// Field wrapper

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
      <label
        htmlFor={id}
        className={INPUT_LABEL_CLASS}
      >
        {label}

        {required && (
          <>
            <span
              className="ml-1 text-accent"
              aria-hidden="true"
            >
              *
            </span>
            <span className="sr-only"> (required)</span>
          </>
        )}
      </label>

      {children}

      {helper && (
        <p className="mt-1 text-xs text-muted">
          {helper}
        </p>
      )}
    </div>
  );
}

// Finding card

function FindingCard({
  finding,
  index,
  selected,
}: {
  finding: Finding;
  index: number;
  selected: boolean;
}) {
  const sev = SEVERITY_STYLES[finding.severity];
  const title = cleanTitle(finding.title);

  return (
    <article
      id={`finding-${index - 1}`}
      tabIndex={-1}
      aria-label={`Finding ${index}: ${title}`}
      aria-current={selected ? "true" : undefined}
      className={`py-6 transition-colors ${
        selected
          ? "border-l-2 border-accent pl-4"
          : "border-l-2 border-transparent"
      }`}
    >
      {/* Badges */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center px-2 py-0.5 ${sev.cls}`}
        >
          {sev.label}
        </span>

        <span
          className={`inline-flex items-center gap-2 px-2 py-0.5 font-mono text-xs uppercase tracking-[0.02em] ${CONFIDENCE_CLS[finding.confidence]}`}
        >
          {CONFIDENCE_LABEL[finding.confidence]}
          <ConfidencePixels level={finding.confidence} />
        </span>
      </div>

      {/* Title */}
      <h3 className="mb-1 text-sm font-semibold leading-snug text-foreground">
        {title}
      </h3>

      <p className="mb-3 text-xs text-muted">
        {finding.confidenceReason}
      </p>

      {/* Suggested fix */}
      <div className="mb-4">
        <p className="mb-1 font-mono text-xs uppercase tracking-[0.02em] text-muted">
          Suggested fix
        </p>

        <p className="text-sm leading-relaxed text-foreground">
          {finding.suggestedFix}
        </p>
      </div>

      {/* Why this matters */}
      <details className="group">
        <summary className="flex cursor-pointer select-none list-none items-center gap-1.5 font-mono text-xs uppercase tracking-[0.02em] text-muted transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
          <svg
            className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-open:rotate-90 motion-reduce:transition-none"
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