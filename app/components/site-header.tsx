"use client";

import { Fragment, useEffect, useState } from "react";

const clockFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Warsaw",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZoneName: "shortOffset",
});

const MONO = "font-mono text-xs font-light leading-[1.4]";
const FOCUS =
  "focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foreground";

const NAV_LINKS = [
  { label: "Projects", href: "https://micstudio.org/projects" },
  { label: "About", href: "https://micstudio.org/about" },
  { label: "Contact", href: "https://micstudio.org/contact" },
];

function Clock() {
  // null until mounted, so server and client markup match
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (now === null) return null;

  return <span>{clockFormatter.format(new Date(now))}</span>;
}

export function SiteHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 bg-background py-2 print:hidden">
      <div className="grid grid-cols-2 gap-2 px-2 min-[810px]:grid-cols-4">
        {/* Col 1 */}
        <div className="flex items-center">
          <a
            href="https://micstudio.org"
            className={`${MONO} text-foreground transition-colors hover:text-muted ${FOCUS}`}
          >
            MicStudio&trade;
          </a>
        </div>

        {/* Col 2: clock, hidden on phone */}
        <div
          aria-hidden="true"
          className={`${MONO} hidden items-center text-muted min-[810px]:flex`}
        >
          <Clock />
        </div>

        {/* Col 3: nav, on phone it sits on the right of row 1 */}
        <nav
          aria-label="Primary"
          className={`${MONO} flex items-center justify-end uppercase text-foreground min-[810px]:justify-start`}
        >
          {NAV_LINKS.map((link, i) => (
            <Fragment key={link.label}>
              <a
                href={link.href}
                className={`transition-colors hover:text-muted ${FOCUS}`}
              >
                {link.label}
              </a>
              {i < NAV_LINKS.length - 1 && <span aria-hidden="true">,&nbsp;</span>}
            </Fragment>
          ))}
        </nav>

        {/* Col 4: email, hidden on phone */}
        <div className="hidden items-center justify-end min-[810px]:flex">
          <a
            href="mailto:michal@micstudio.org"
            className={`${MONO} text-muted transition-colors hover:text-foreground ${FOCUS}`}
          >
            michal@micstudio.org
          </a>
        </div>
      </div>
    </header>
  );
}
