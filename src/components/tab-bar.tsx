"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui";

const TABS = [
  { label: "Tonight", icon: "⚡", match: (p: string) => p === "/" || p.startsWith("/events") },
  { label: "Board", icon: "🏆", match: (p: string) => p.startsWith("/leaderboards") },
  {
    label: "Me",
    icon: "👤",
    match: (p: string) => p.startsWith("/account") || p.startsWith("/players") || p.startsWith("/login"),
  },
  { label: "Rules", icon: "📖", match: (p: string) => p.startsWith("/rules") },
] as const;

/**
 * Four big tabs along the bottom of the screen (thumb reach on phones): Tonight, Board, Me, Rules.
 * "Me" is the account page when signed in, or the login page.
 */
export function TabBar({ signedIn, admin = false }: { signedIn: boolean; admin?: boolean }) {
  const pathname = usePathname() ?? "/";
  const tabs = admin
    ? [...TABS, { label: "Admin", icon: "🛠", match: (p: string) => p.startsWith("/admin") }]
    : TABS;
  const hrefs = ["/", "/leaderboards", signedIn ? "/account" : "/login", "/rules", "/admin"];
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className={cx("mx-auto grid max-w-3xl", admin ? "grid-cols-5" : "grid-cols-4")}>
        {tabs.map((t, i) => {
          const active = t.match(pathname);
          return (
            <li key={t.label}>
              <Link
                href={hrefs[i]!}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 font-mono text-xs tracking-wider uppercase",
                  active ? "border-t-2 border-cyan text-cyan" : "border-t-2 border-transparent text-muted",
                )}
              >
                <span aria-hidden className="text-lg leading-none">
                  {t.icon}
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
