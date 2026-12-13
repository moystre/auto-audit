import type { ReactNode } from "react";

const MONO = "font-mono text-xs font-light leading-[1.4]";

function Muted({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`${MONO} text-muted ${className}`}>{children}</p>;
}

// Bottom bar only, pinned to the bottom of the screen (same 4-column grid as the header)
export function SiteFooter() {
  return (
    <footer className="fixed inset-x-0 bottom-0 z-50 bg-background px-2 py-2 print:hidden">
      <div className="grid grid-cols-2 gap-2 min-[810px]:grid-cols-4">
        <Muted>MicStudio&trade;</Muted>
        <Muted className="text-right min-[810px]:text-left">&copy; 2026</Muted>
        <Muted className="hidden min-[810px]:block">All rights reserved.</Muted>
        <Muted className="hidden text-right min-[810px]:block">51.9356&deg; N, 15.5062&deg; E</Muted>
      </div>
    </footer>
  );
}
