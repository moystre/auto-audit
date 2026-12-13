import type { Level } from "./findings-types";

const PIXEL = 4;
const COLS = 10;
const ROWS = 3;

const FILL_VAR: Record<Level, string> = {
  high: "var(--confidence-high)",
  medium: "var(--confidence-medium)",
  low: "var(--confidence-low)",
};

const PATTERNS: Record<Level, string[]> = {
  high: [
    "1111111111",
    "1111111111",
    "1111111111",
  ],
  medium: [
    "1101101101",
    "1110110110",
    "0111010110",
  ],
  low: [
    "1010001010",
    "0101010010",
    "1000101000",
  ],
};

export function ConfidencePixels({
  level,
}: {
  level: Level;
}) {
  const pattern = PATTERNS[level];

  return (
    <svg
      width={COLS * PIXEL}
      height={ROWS * PIXEL}
      viewBox={`0 0 ${COLS * PIXEL} ${ROWS * PIXEL}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      className="block shrink-0"
    >
      {pattern.flatMap((row, y) =>
        row.split("").map((cell, x) =>
          cell === "1" ? (
            <rect
              key={`${x}-${y}`}
              x={x * PIXEL}
              y={y * PIXEL}
              width={PIXEL}
              height={PIXEL}
              fill={FILL_VAR[level]}
            />
          ) : null,
        ),
      )}
    </svg>
  );
}
