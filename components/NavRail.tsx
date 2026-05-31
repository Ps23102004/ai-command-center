"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Left navigation rail shared by every route. Active state is derived from the
// current path. Icons are inline SVG (no icon dependency).

type NavItem = { href: string; label: string; icon: React.ReactNode };

const I = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);

const NAV: NavItem[] = [
  { href: "/", label: "Cockpit", icon: I("M12 2a7 7 0 0 0-7 7c0 2 1 3 1 5a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3c0-2 1-3 1-5a7 7 0 0 0-7-7zM9 20h6M10 22h4") },
  { href: "/agents", label: "Agents", icon: I("M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM3 21a7 7 0 0 1 18 0") },
  { href: "/runs", label: "Runs", icon: I("M5 4v16M5 12h11l-3-3m3 3-3 3M19 4v16") },
  { href: "/memory", label: "Memory", icon: I("M12 3v18M5 6h4M5 18h4m6-12h4m-4 12h4M9 6v12m6-12v12") },
  { href: "/code", label: "Code", icon: I("M8 9l-3 3 3 3m8-6 3 3-3 3M14 5l-4 14") },
  { href: "/system", label: "System", icon: I("M4 7h16M4 12h16M4 17h16") },
  { href: "/observer", label: "Observer", icon: I("M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z") },
  { href: "/settings", label: "Settings", icon: I("M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 13a7.8 7.8 0 0 0 0-2l1.6-1.2-1.6-2.8-1.9.5a7.4 7.4 0 0 0-1.7-1l-.3-2H10.5l-.3 2a7.4 7.4 0 0 0-1.7 1l-1.9-.5L5 7.8 6.6 9a7.8 7.8 0 0 0 0 2L5 12.2l1.6 2.8 1.9-.5c.5.4 1.1.7 1.7 1l.3 2h3.5l.3-2c.6-.3 1.2-.6 1.7-1l1.9.5 1.6-2.8z") },
];

export function NavRail() {
  const pathname = usePathname();
  return (
    <nav className="nav-rail" aria-label="Primary">
      <Link href="/" className="nav-logo" aria-label="KRONOS home" title="PULSEOS / KRONOS">
        K
      </Link>
      {NAV.map((item) => {
        const active =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`nav-link${active ? " is-active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            {item.icon}
            <span className="nav-tip">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
