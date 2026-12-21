import type { ReactNode } from "react"

import { EntryCard } from "@/components/library/entry-card"
import { useAppShell } from "@/lib/app-shell"
import { groupLibrary } from "@/lib/group-library"
import { useLibraryData } from "@/lib/use-library-data"
import type { Entry } from "@/types/entry"

/**
 * The Library (Session 9a, read path). Figma: "Library #1_1440w light"
 * (1239:950). Every entry, grouped by project, with Unassigned last and
 * split by date. Grouping rules live in `@/lib/group-library`.
 *
 * Not here yet, on purpose:
 * - Search, state/project filters, tag chips, sort control: Session 18.
 * - Section "···" menu (rename / delete project): later session.
 * - Card delete: later session.
 */

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`

export default function LibraryRoute() {
  const { entries, projects, loading } = useLibraryData()
  const { openEntry } = useAppShell()

  // Nothing until the first read finishes, so the empty state never
  // flashes on a Library that has entries.
  if (loading) return null

  const decisions = entries.filter((e) => e.state === "decision").length
  const sketches = entries.length - decisions
  const { projectGroups, unassigned } = groupLibrary(entries, projects)

  return (
    // Figma places the content 76px from the sidebar (36 + 40); AppShell's
    // p-8 gives 32, so px-11 adds the remaining 44. Content caps at 1040px,
    // which fits three 337px cards with 14px gaps.
    <div className="max-w-[calc(65rem+5.5rem)] px-11 pb-16">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-2xl font-bold leading-8 text-text-headline">
          Library
        </h1>
        {entries.length > 0 ? (
          <p className="flex flex-wrap items-center gap-2.5 text-base leading-6 text-text-secondary-solid">
            <span>{plural(entries.length, "entry", "entries")}</span>
            <span aria-hidden className="font-bold">
              ·
            </span>
            <span>
              {plural(decisions, "decision", "decisions")},{" "}
              {plural(sketches, "sketch", "sketches")}
            </span>
          </p>
        ) : null}
      </header>

      {entries.length === 0 ? (
        <p className="mt-7 text-base leading-6 text-text-paragraph">
          Nothing here yet. Start with a Sketch.
        </p>
      ) : (
        <div className="mt-7 flex flex-col gap-8">
          {projectGroups.map(({ project, entries: projectEntries }) => (
            <section
              key={project.id}
              aria-labelledby={`project-${project.id}`}
              className="flex flex-col gap-3.5"
            >
              <SectionHeading
                id={`project-${project.id}`}
                name={project.name}
                count={projectEntries.length}
              />
              <CardGrid entries={projectEntries} onOpen={openEntry} />
            </section>
          ))}

          {unassigned.total > 0 ? (
            <section
              aria-labelledby="unassigned"
              className="flex flex-col gap-3"
            >
              <SectionHeading
                id="unassigned"
                name="Unassigned"
                count={unassigned.total}
                trailing={
                  <span className="text-xs leading-4 text-text-secondary">
                    grouped by date
                  </span>
                }
              />
              {unassigned.buckets.map((bucket) => (
                <div key={bucket.key} className="flex flex-col gap-3">
                  <h3 className="pt-2.5 font-sans text-xs font-medium uppercase leading-4 tracking-wide text-text-secondary">
                    {bucket.label}
                  </h3>
                  <CardGrid entries={bucket.entries} onOpen={openEntry} />
                </div>
              ))}
            </section>
          ) : null}
        </div>
      )}
    </div>
  )
}

interface SectionHeadingProps {
  id: string
  name: string
  count: number
  trailing?: ReactNode
}

function SectionHeading({ id, name, count, trailing }: SectionHeadingProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 id={id} className="flex items-center gap-2 font-sans">
        <span className="text-base font-bold leading-6 text-text-headline">
          {name}
        </span>
        <span className="font-mono text-sm font-medium leading-5 text-text-secondary">
          {count}
        </span>
      </h2>
      {trailing}
    </div>
  )
}

interface CardGridProps {
  entries: Entry[]
  onOpen: (entry: Entry) => void
}

/**
 * Three 337px columns at the Figma width; drops to two (and one) as the
 * window narrows instead of squeezing cards below ~300px.
 */
function CardGrid({ entries, onOpen }: CardGridProps) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(18.75rem,1fr))] items-start gap-3.5">
      {entries.map((entry) => (
        <EntryCard key={entry.id} entry={entry} onOpen={onOpen} />
      ))}
    </div>
  )
}
