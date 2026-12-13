"use client";

import type { Finding, Level } from "./findings-types";

const PIXEL = 4;
const CELL = 80;
const GRID = CELL * 3;

const SEVERITY_ROW: Record<Level, number> = { high: 0, medium: 1, low: 2 };
const CONFIDENCE_COL: Record<Level, number> = { low: 0, medium: 1, high: 2 };

const IMPACT_VAR: Record<Level, string> = {
  high: "var(--severity-high)",
  medium: "var(--severity-medium)",
  low: "var(--severity-low)",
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

const LABEL_CLASS = "font-mono text-[12px] uppercase tracking-[0.02em]";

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
  const lenis = (window as unknown as { __lenis?: { scrollTo: (t: HTMLElement, o?: { offset?: number }) => void } }).__lenis;
  if (lenis) {
    lenis.scrollTo(target, { offset: -72 });
  } else {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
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
    <div className="w-full max-w-[420px] text-foreground">
      <div className="mb-2 flex justify-end">
        <span className={`${LABEL_CLASS} text-accent`}>FIX FIRST</span>
      </div>

      <div className="flex items-stretch gap-2">
        {/* Impact axis: HIGH at top, IMPACT centred, LOW at bottom */}
        <div className="flex w-10 shrink-0 flex-col items-center justify-between" aria-hidden="true">
          <span className={`${LABEL_CLASS} text-muted`}>HIGH</span>
          <span
            className={`${LABEL_CLASS} text-muted`}
            style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
          >
            IMPACT
          </span>
          <span className={`${LABEL_CLASS} text-muted`}>LOW</span>
        </div>

        {/* Grid */}
        <div className="relative min-w-0 flex-1">
          <svg
            viewBox={`0 0 ${GRID} ${GRID}`}
            width="100%"
            role="img"
            aria-label={`Priority map showing ${findings.length} findings. ${positions}`}
            shapeRendering="crispEdges"
            className="block h-auto w-full"
          >
            {[0, 1, 2].flatMap((i) => [
              <rect key={`v-${i}`} x={i * CELL} y={0} width={CELL} height={GRID} fill="none"
                stroke="var(--edge)" strokeWidth="1" vectorEffect="non-scaling-stroke" />,
              <rect key={`h-${i}`} x={0} y={i * CELL} width={GRID} height={CELL} fill="none"
                stroke="var(--edge)" strokeWidth="1" vectorEffect="non-scaling-stroke" />,
            ])}
            <rect x={2 * CELL + 2} y={2} width={CELL - 4} height={CELL - 4} fill="none"
              stroke="var(--accent)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          </svg>

          {[0, 1, 2].flatMap((row) =>
            [0, 1, 2].map((col) => {
              const indices = cells.get(`${row}-${col}`) ?? [];
              if (!indices.length) return null;
              return (
                <div
                  key={`${row}-${col}`}
                  className="absolute flex h-1/3 w-1/3 flex-wrap items-end justify-center gap-1 overflow-hidden px-1 pb-2"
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
                        onClick={() => {
                          onSelect?.(index);
                          scrollToFinding(index);
                        }}
                        className={`shrink-0 p-1 outline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${
                          selected
                            ? "outline outline-2 outline-[var(--accent)]"
                            : "hover:outline hover:outline-1 hover:outline-[var(--accent)]"
                        }`}
                      >
                        <Digit value={index + 1} fill={IMPACT_VAR[finding.severity]} />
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
          <span className={`${LABEL_CLASS} text-muted`}>UNSURE</span>
          <span className={`${LABEL_CLASS} text-muted`}>SURE</span>
        </div>
        <p className={`${LABEL_CLASS} mt-1 text-center text-muted`}>HOW SURE THE AI IS</p>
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
