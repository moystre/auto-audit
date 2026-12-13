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

function domainOf(url: string): string {
  try {
    return new URL(url.startsWith("http") ? url : `https://${url}`).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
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
    setSelectedIndex(index < 0 ? null : index);
  }

  const showForm =
    ui.phase === "idle" || ui.phase === "error";

  // Desktop: no page scroll while the form or loader shows; scrolling
  // comes back when results appear (they are taller than the screen).
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px) and (min-height: 760px)");
    const apply = () => {
      const locked = mq.matches;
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
    <main className={`${GRID} flex-1 pb-24 lg:pb-0`}>
      {/* ── HERO + FORM: title and intro left, form right, same top line ── */}
      {ui.phase !== "success" && (
      <section className="col-span-full grid grid-cols-1 gap-2 pt-[66px] min-[810px]:grid-cols-4 min-[810px]:pt-[98px] min-[1200px]:pt-[162px]">
        <div className={HALF}>
          <h1 className="text-[48px] font-medium leading-none tracking-normal text-foreground min-[810px]:text-[72px] min-[1200px]:text-[108px]">
            Auto-Audit
          </h1>

          <p className="mt-6 max-w-[560px] text-[18px] font-medium leading-[1.25] text-foreground min-[810px]:text-[20px] min-[1200px]:text-[22px]">
            A first look at your website&apos;s UX and conversion
            potential, presenting 5 concrete issues that may cost you
            enquiries. Each comes with a suggested fix, ranked by impact.
            No cost and no commitment.
          </p>

          <div className="mt-12">
            <p className={`${MONO} text-muted`}>How it works</p>
            <ol className={`mt-4 space-y-2 ${MONO} text-foreground`}>
              <li>1. Name your site, audience and goals</li>
              <li>2. The agent reads your page and finds 5 issues relevant to your context</li>
              <li>3. See the issues on the priority map and download the results as a PDF</li>
            </ol>
            <p className={`${MONO} mt-6 text-muted`}>AI-powered. Your answers are not stored.</p>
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
                  Generate audit
                </button>
              </form>
            )}

            {ui.phase === "loading" && (
              <div className="flex animate-fade-in flex-col items-start gap-4 py-10">
                <PixelLoader />
              </div>
            )}

          </div>
        </section>
      )}

      {/* ── RESULTS: domain, summary, map fixed left; findings scroll on the right ── */}
      {ui.phase === "success" && (
        <section className="col-span-full grid grid-cols-1 gap-2 pt-[66px] min-[810px]:grid-cols-4 min-[810px]:pt-[98px] lg:h-screen lg:grid-rows-[minmax(0,1fr)] lg:pt-16 lg:pb-12">
          {/* Left: no scroll needed */}
          <div data-lenis-prevent className={`${HALF} lg:flex lg:min-h-0 lg:flex-col lg:overflow-hidden lg:pt-6 lg:pr-4`}>
            <p className={`${MONO} mb-3 text-muted`}>Auto-Audit results</p>
            <h1 className="break-words text-[48px] font-medium leading-none tracking-normal text-foreground min-[810px]:text-[72px] min-[1200px]:text-[108px]">
              {domainOf(ui.data.url || form.websiteUrl)}
            </h1>

            <p className="mt-4 max-w-[720px] text-[18px] font-medium leading-[1.25] text-foreground min-[810px]:text-[20px]">
              {ui.data.summary}
            </p>

            {ui.data.inputQuality === "vague" && (
              <p className={`${MONO} mt-4 max-w-[560px] border border-edge p-3 text-foreground`}>
                Based on limited context. Adding your target audience and
                business goals will make these sharper.
              </p>
            )}

            <div className="mt-8 h-[260px] lg:h-auto lg:min-h-[140px] lg:flex-1">
              <PriorityMap
                findings={ui.data.findings}
                selectedIndex={selectedIndex}
                onSelect={handleFindingSelect}
              />
            </div>

            <div className="mt-8 grid grid-cols-2 gap-2 print:hidden">
              <a
                href="https://calendly.com/micstudio/30min"
                target="_blank"
                rel="noopener noreferrer"
                className={BUTTON_CLASS}
              >
                Review with a designer
              </a>
              <button
                type="button"
                onClick={() => {
                  // open every "Why this matters" so it prints, then use the browser's Save as PDF
                  document.querySelectorAll("details").forEach((d) => {
                    d.open = true;
                  });
                  window.print();
                  // close them again afterwards, so the page stays tidy
                  document.querySelectorAll("details").forEach((d) => {
                    d.open = false;
                  });
                }}
                className={BUTTON_CLASS}
              >
                Download PDF
              </button>
            </div>
          </div>

          {/* Right: findings, scrolled separately */}
          <div data-lenis-prevent data-findings-scroll className={`${HALF} mt-12 lg:mt-0 lg:min-h-0 lg:overflow-y-auto lg:pt-6 [scrollbar-width:thin]`}>
            <p className={`${MONO} mb-3 text-muted`}>Findings</p>
            <ol role="list" aria-label="Findings">
              {ui.data.findings.map((finding, i) => (
                <li key={i} className="-mt-px first:mt-0">
                  <FindingCard
                    finding={finding}
                    index={i + 1}
                    selected={selectedIndex === i}
                  />
                </li>
              ))}
            </ol>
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

// Finding card: MicStudio type (Geist 500 title, Azeret Mono body), framed when selected on the map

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
      className={`border p-4 transition-colors min-[1200px]:p-6 ${
        selected ? "relative z-10 border-foreground" : "relative border-transparent border-y-edge hover:z-10 hover:border-foreground"
      }`}
    >
      <div className="grid grid-cols-[2.5rem_1fr] gap-x-2 min-[1200px]:grid-cols-[3.5rem_1fr]">
        {/* Number, matches the priority map */}
        <span className="text-[20px] font-medium leading-[1.25] min-[1200px]:text-[22px]" style={{ color: finding.severity === "low" ? "color-mix(in srgb, var(--foreground) 80%, transparent)" : `var(--severity-${finding.severity})` }} aria-hidden="true">
          {index}
        </span>

        <div>
          <h3 className="text-[20px] font-medium leading-[1.25] text-foreground min-[1200px]:text-[22px]">
            {title}
          </h3>

          {/* Badges */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center px-2 py-1 ${MONO} border ${sev.cls.replace(/font-mono text-xs uppercase tracking-\[0\.02em\]/, "")}`}>
              {sev.label}
            </span>
            <span className={`inline-flex items-center gap-2 px-2 py-1 ${MONO} ${CONFIDENCE_CLS[finding.confidence]}`}>
              {CONFIDENCE_LABEL[finding.confidence]}
              <ConfidencePixels level={finding.confidence} />
            </span>
          </div>

          {finding.confidenceReason && (
            <p className={`${MONO} mt-2 text-muted`}>{finding.confidenceReason}</p>
          )}

          <p className={`${MONO} mt-6 text-muted`}>Suggested fix</p>
          <p className={`${MONO} mt-1 text-foreground`}>{finding.suggestedFix}</p>

          <details className="group mt-6">
            <summary className={`${MONO} flex cursor-pointer select-none list-none items-center gap-1.5 text-muted transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-1 focus-visible:outline-foreground focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden`}>
              <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-90 motion-reduce:transition-none">&rarr;</span>
              Why this matters
            </summary>

            <div className="detail-content mt-3 space-y-3">
              <p className={`${MONO} text-foreground`}>{finding.why}</p>
              <p className={`${MONO} text-muted`}>{finding.evidence}</p>
            </div>
          </details>
        </div>
      </div>
    </article>
  );
}
