"use client";

import type { Finding, Level } from "./findings-types";

const PIXEL = 4;
const CELL = 80;
const GRID = CELL * 3;
const CELL_H = 40; // shorter rows: a wide rectangle that fits the column
const GRID_H = CELL_H * 3;

const SEVERITY_ROW: Record<Level, number> = { high: 0, medium: 1, low: 2 };
const CONFIDENCE_COL: Record<Level, number> = { low: 0, medium: 1, high: 2 };

const IMPACT_VAR: Record<Level, string> = {
  high: "var(--severity-high)",
  medium: "var(--severity-medium)",
  low: "color-mix(in srgb, var(--foreground) 80%, transparent)",
};

const CONFIDENCE_LABEL: Record<Level, string> = {
  high: "AI is sure",
  medium: "AI is fairly sure",
  low: "AI is unsure",
};

const DIGITS: Record<number, string[]> = {
  1: ["010", "110", "010", "010", "111"],
  2: ["111", "001", "111", "100", "111"],
  3: ["111", "001", "111", "001", "111"],
  4: ["101", "101", "111", "001", "001"],
  5: ["111", "100", "111", "001", "111"],
};

const LABEL_CLASS = "font-mono text-xs font-light leading-[1.4]";

type PriorityMapProps = {
  findings: Finding[];
  selectedIndex?: number | null;
  onSelect?: (index: number) => void;
};

function Digit({ value, fill }: { value: number; fill: string }) {
  const rows = DIGITS[value] ?? DIGITS[1];
  return (
    <svg
      width={3 * PIXEL}
      height={5 * PIXEL}
      viewBox={`0 0 ${3 * PIXEL} ${5 * PIXEL}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="block"
    >
      {rows.flatMap((row, y) =>
        row.split("").map((cell, x) =>
          cell === "1" ? (
            <rect key={`${x}-${y}`} x={x * PIXEL} y={y * PIXEL} width={PIXEL} height={PIXEL} fill={fill} />
          ) : null,
        ),
      )}
    </svg>
  );
}

function scrollToFinding(index: number) {
  const target = document.getElementById(`finding-${index}`);
  if (!target) return;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const behavior: ScrollBehavior = reducedMotion ? "auto" : "smooth";
  const column = target.closest<HTMLElement>("[data-findings-scroll]");
  if (column && column.scrollHeight > column.clientHeight) {
    const top = target.getBoundingClientRect().top - column.getBoundingClientRect().top + column.scrollTop - 8;
    column.scrollTo({ top, behavior });
  } else {
    const lenis = (window as unknown as { __lenis?: { scrollTo: (t: HTMLElement, o?: { offset?: number }) => void } }).__lenis;
    if (lenis) lenis.scrollTo(target, { offset: -72 });
    else target.scrollIntoView({ behavior, block: "start" });
  }
  target.focus({ preventScroll: true });
}

export function PriorityMap({ findings, selectedIndex = null, onSelect }: PriorityMapProps) {
  const cells = new Map<string, number[]>();
  findings.forEach((finding, index) => {
    const key = `${SEVERITY_ROW[finding.severity]}-${CONFIDENCE_COL[finding.confidence]}`;
    const indices = cells.get(key) ?? [];
    indices.push(index);
    cells.set(key, indices);
  });

  const positions = findings
    .map((f, i) => `Finding ${i + 1}: ${f.severity} impact, ${CONFIDENCE_LABEL[f.confidence]}`)
    .join(". ");

  return (
    <div className="flex h-full w-full flex-col text-foreground">
      <div className="mb-2 flex justify-between">
        <span className={`${LABEL_CLASS} text-muted`}>Priority map</span>
        <span className={`${LABEL_CLASS} text-accent`}>Fix first</span>
      </div>

      <div className="flex min-h-[120px] flex-1 items-stretch gap-2 lg:min-h-0">
        {/* Impact axis: HIGH at top, IMPACT centred, LOW at bottom */}
        <div className="flex w-10 shrink-0 flex-col items-center justify-between" aria-hidden="true">
          <span className={`${LABEL_CLASS} text-muted`}>High</span>
          <span
            className={`${LABEL_CLASS} text-muted`}
            style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
          >
            Impact
          </span>
          <span className={`${LABEL_CLASS} text-muted`}>Low</span>
        </div>

        {/* Grid */}
        <div className="relative min-w-0 flex-1">
          <svg
            viewBox={`0 0 ${GRID} ${GRID_H}`}
            preserveAspectRatio="none"
            role="img"
            aria-label={`Priority map showing ${findings.length} findings. ${positions}`}
            shapeRendering="crispEdges"
            className="block h-full w-full"
          >
            {[0, 1, 2].flatMap((i) => [
              <rect key={`v-${i}`} x={i * CELL} y={0} width={CELL} height={GRID_H} fill="none"
                stroke="var(--edge)" strokeWidth="1" vectorEffect="non-scaling-stroke" />,
              <rect key={`h-${i}`} x={0} y={i * CELL_H} width={GRID} height={CELL_H} fill="none"
                stroke="var(--edge)" strokeWidth="1" vectorEffect="non-scaling-stroke" />,
            ])}
            <rect x={2 * CELL + 2} y={2} width={CELL - 4} height={CELL_H - 4} fill="none"
              stroke="var(--accent)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          </svg>

          {[0, 1, 2].flatMap((row) =>
            [0, 1, 2].map((col) => {
              const indices = cells.get(`${row}-${col}`) ?? [];
              if (!indices.length) return null;
              return (
                <div
                  key={`${row}-${col}`}
                  className="absolute flex h-1/3 w-1/3 flex-wrap items-center justify-center gap-1 overflow-hidden px-1"
                  style={{ left: `${(col / 3) * 100}%`, top: `${(row / 3) * 100}%` }}
                >
                  {indices.map((index) => {
                    const finding = findings[index];
                    const selected = selectedIndex === index;
                    return (
                      <button
                        key={index}
                        type="button"
                        aria-label={`Finding ${index + 1}: ${finding.severity} impact. ${CONFIDENCE_LABEL[finding.confidence]}. Go to finding.`}
                        aria-pressed={selected}
                        onMouseEnter={() => onSelect?.(index)}
                        onFocus={() => onSelect?.(index)}
                        onMouseLeave={() => onSelect?.(-1)}
                        onBlur={() => onSelect?.(-1)}
                        onClick={() => {
                          onSelect?.(index);
                          scrollToFinding(index);
                        }}
                        className="shrink-0 px-1.5 py-1 outline-offset-2 hover:outline hover:outline-1 hover:outline-[var(--foreground)] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[var(--foreground)]"
                      >
                        <span className="block text-[20px] font-medium leading-none" style={{ color: IMPACT_VAR[finding.severity] }}>{index + 1}</span>
                      </button>
                    );
                  })}
                </div>
              );
            }),
          )}
        </div>
      </div>

      {/* Confidence axis, offset = axis column (40px) + gap (8px) */}
      <div className="mt-2 ml-12" aria-hidden="true">
        <div className="flex justify-between">
          <span className={`${LABEL_CLASS} text-muted`}>Unsure</span>
          <span className={`${LABEL_CLASS} text-muted`}>How sure the AI is</span>
          <span className={`${LABEL_CLASS} text-muted`}>Sure</span>
        </div>
      </div>

      <ul className="sr-only">
        {findings.map((finding, index) => (
          <li key={index}>
            {`Finding ${index + 1}: ${finding.title}. ${finding.severity} impact. ${CONFIDENCE_LABEL[finding.confidence]}.`}
          </li>
        ))}
      </ul>
    </div>
  );
}
