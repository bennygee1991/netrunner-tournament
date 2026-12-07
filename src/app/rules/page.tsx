import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardTitle, PageTitle } from "@/components/ui";
import { BADGES } from "@/engine";
import { rulesContent } from "@/lib/rules-content";

export const metadata: Metadata = { title: "Rules" };

export default function RulesPage() {
  const sections = rulesContent();
  return (
    <>
      <PageTitle kicker="how it works">Rules</PageTitle>
      <nav aria-label="Rules sections" className="mb-4 flex flex-wrap gap-2 font-mono text-xs">
        {sections.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="rounded border border-border px-2 py-1 hover:border-cyan"
          >
            {s.title}
          </a>
        ))}
      </nav>
      {sections.map((s) => (
        <Card key={s.id} id={s.id} tone={s.tone} className="scroll-mt-20">
          <CardTitle>{s.title}</CardTitle>
          {s.badges ? (
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2" aria-label="All badges">
              {BADGES.filter((x) => x.group !== "archive").map((x) => (
                <li key={x.key} className="flex items-center gap-3 rounded border border-border p-2">
                  <span className="text-2xl" aria-hidden>
                    {x.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold">{x.label}</span>
                    <span className="block text-xs text-muted">{x.description}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {s.blocks
            .filter((b) => !s.badges || b.heading === "Archive")
            .map((b, i) => (
              <div key={i} className="mb-3 last:mb-0">
                {b.heading && (
                  <h3 className="mt-3 mb-1 font-mono text-sm tracking-widest text-muted uppercase">
                    {b.heading}
                  </h3>
                )}
                <ul className="list-disc space-y-1 pl-5">
                  {(s.badges ? b.items.slice(0, 1) : b.items).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
        </Card>
      ))}
      <p className="mb-3 text-sm">
        New to the game, or looking for venue info and house rules? See the{" "}
        <Link href="/guides" className="text-cyan underline">
          Guides
        </Link>
        .
      </p>
      <p className="text-xs text-muted">
        Casual fan-run league, loosely based on the Null Signal Games tournament rules.
      </p>
    </>
  );
}
