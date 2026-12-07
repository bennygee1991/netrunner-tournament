import { cx } from "@/components/ui";
import { BADGE_GROUPS } from "@/lib/tournament/badges";
import type { ProfileBadge } from "@/lib/tournament/profiles";

/** Every badge: earned ones lit (with ×N when repeated), locked ones dimmed. */
export function BadgeGrid({ badges }: { badges: ProfileBadge[] }) {
  const earned = badges.filter((b) => b.earned).length;
  return (
    <div>
      <h3 className="mb-2 font-mono text-sm font-bold tracking-widest uppercase">
        Badges · {earned} of {badges.length}
      </h3>
      {BADGE_GROUPS.map(({ group, label }) => {
        const list = badges.filter((b) => b.group === group);
        if (!list.length) return null;
        return (
          <section key={group} className="mb-3">
            <h4 className="mb-1 font-mono text-xs tracking-widest text-muted uppercase">
              {group === "archive" ? "Archive" : label}
            </h4>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2" aria-label={label}>
              {list.map((b) => (
                <li
                  key={b.key}
                  className={cx(
                    "flex items-center gap-3 rounded border p-2",
                    b.earned ? "border-cyan" : "border-border",
                  )}
                >
                  <span className={cx("text-2xl", !b.earned && "opacity-40 grayscale")} aria-hidden>
                    {b.icon}
                  </span>
                  <span className="min-w-0">
                    <span className={cx("block font-semibold", !b.earned && "text-muted")}>
                      {b.label}
                      {b.times > 1 && <span className="ml-1 font-mono text-cyan">×{b.times}</span>}
                      <span className="sr-only">{b.earned ? " (earned)" : " (locked)"}</span>
                    </span>
                    <span className="block text-xs text-muted">{b.description}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
