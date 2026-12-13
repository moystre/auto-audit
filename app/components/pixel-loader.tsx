"use client";

import { useEffect, useState } from "react";

const PIXEL = 8;
const COLS = 12;
const ROWS = 6;
const CELLS = COLS * ROWS;

const TICK_MS = 150;
const HOLD_TICKS = 10;
const MESSAGE_MS = 5000;

const MESSAGES = [
  "Reading your website",
  "Checking the top section",
  "Looking at buttons and forms",
  "Comparing with your goals",
  "Writing findings",
];

const LABEL_CLASS =
  "font-mono text-xs font-light leading-[1.4]";

export function PixelLoader() {
  const [tick, setTick] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    const updateReducedMotion = () => {
      setReduced(mediaQuery.matches);
    };

    updateReducedMotion();

    mediaQuery.addEventListener("change", updateReducedMotion);

    return () => {
      mediaQuery.removeEventListener(
        "change",
        updateReducedMotion,
      );
    };
  }, []);

  useEffect(() => {
    const animationInterval = window.setInterval(() => {
      setTick((current) => current + 1);
    }, TICK_MS);

    const messageInterval = window.setInterval(() => {
      setElapsed((current) => current + 1);
    }, 1000);

    return () => {
      window.clearInterval(animationInterval);
      window.clearInterval(messageInterval);
    };
  }, []);

  const cycle = CELLS + HOLD_TICKS;
  const position = tick % cycle;

  const filled = reduced
    ? 0
    : Math.min(position, CELLS);

  const head =
    !reduced && position < CELLS ? position : -1;

  const messageIndex = Math.min(
    Math.floor(elapsed / (MESSAGE_MS / 1000)),
    MESSAGES.length - 1,
  );

  return (
    <div className="inline-flex flex-col items-start gap-4">
      <svg
        width={COLS * PIXEL}
        height={ROWS * PIXEL}
        viewBox={`0 0 ${COLS * PIXEL} ${ROWS * PIXEL}`}
        shapeRendering="crispEdges"
        aria-hidden="true"
        className="block"
      >
        {Array.from({ length: CELLS }, (_, i) => {
          const x = (i % COLS) * PIXEL;
          const y = Math.floor(i / COLS) * PIXEL;

          let fill = "var(--edge)";
          let opacity = 0.3;

          if (reduced) {
            fill = "var(--foreground)";
            opacity = 1;
          } else if (i < filled) {
            fill = "var(--foreground)";
            opacity = 1;
          } else if (i === head) {
            fill = "var(--accent)";
            opacity = 1;
          }

          return (
            <rect
              key={i}
              x={x}
              y={y}
              width={PIXEL}
              height={PIXEL}
              fill={fill}
              opacity={opacity}
            />
          );
        })}
      </svg>

      <div>
        <p className={`${LABEL_CLASS} text-muted`}>
          Analysis
        </p>

        <p
          className="mt-2 text-[18px] font-medium leading-[1.25] text-foreground min-[810px]:text-[20px] min-[1200px]:text-[22px]"
          role="status"
          aria-live="polite"
        >
          {MESSAGES[messageIndex]}
        </p>
      </div>
    </div>
  );
}
