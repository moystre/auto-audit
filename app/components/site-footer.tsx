import type { ReactNode } from "react";

// TODO: replace with the real LinkedIn profile URL
const LINKEDIN_URL = "#";

const MONO = "font-mono text-xs font-light leading-[1.4]";

const LINK_CLASS = `block ${MONO} uppercase text-foreground transition-colors hover:text-muted focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foreground`;

const FOOTER_COLS: { label: string; links: { label: string; href: string }[] }[] = [
  {
    label: "Say Hi",
    links: [
      { label: "michal@micstudio.org", href: "mailto:michal@micstudio.org" },
      { label: "LinkedIn", href: LINKEDIN_URL },
      { label: "Instagram", href: "https://instagram.com/micstudio_org" },
    ],
  },
  {
    label: "Legal",
    links: [
      { label: "Privacy Policy", href: "https://micstudio.org/privacy-policy" },
      { label: "Terms of Service", href: "https://micstudio.org/terms-of-service" },
    ],
  },
  {
    label: "Links",
    links: [
      { label: "Send a Message", href: "https://micstudio.org/contact" },
      { label: "Book a Call", href: "https://calendly.com/micstudio/30min" },
      { label: "UX & Conversion Audit", href: "https://micstudio.org/audit" },
    ],
  },
];

function Muted({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`${MONO} text-muted ${className}`}>{children}</p>;
}

export function SiteFooter() {
  return (
    <footer className="px-2 pt-32 pb-2">
      <div className="grid grid-cols-1 gap-8 min-[810px]:grid-cols-4 min-[810px]:gap-2">
        {FOOTER_COLS.map((col) => (
          <div key={col.label}>
            <Muted>{col.label}</Muted>
            <ul className="mt-3 space-y-1.5">
              {col.links.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className={LINK_CLASS}
                    {...(link.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* Bottom row: same 4-column grid as the header */}
      <div className="mt-16 grid grid-cols-2 gap-2 min-[810px]:grid-cols-4">
        <Muted>MicStudio&trade;</Muted>
        <Muted>&copy; 2026</Muted>
        <Muted>All rights reserved.</Muted>
        <Muted className="text-right">51.9356&deg; N, 15.5062&deg; E</Muted>
      </div>
    </footer>
  );
}
