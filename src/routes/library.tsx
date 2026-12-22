import { useEffect, useRef, useState, type ReactNode } from "react"

import { EntryCard } from "@/components/library/entry-card"
import { ProjectDeleteBanner } from "@/components/library/project-delete-banner"
import { ProjectHeading } from "@/components/library/project-heading"
import { useAppShell } from "@/lib/app-shell"
import { deleteEntry, deleteProject, renameProject } from "@/lib/db"
import { groupLibrary } from "@/lib/group-library"
import { useLibraryData } from "@/lib/use-library-data"
import type { Entry } from "@/types/entry"
import type { Project } from "@/types/project"

/**
 * The Library. Figma: "Library #1_1440w light" (1239:950) for reading,
 * "Library #2" (1335:1567) for renaming and deleting. Every entry, grouped
 * by project, with Unassigned last and split by date. Grouping rules live
 * in `@/lib/group-library`.
 *
 * Deleting an entry, renaming a project and deleting a project all happen
 * in place (Session 10b), one at a time: `active` holds the one that's
 * open, so opening another closes it. After a save or delete it stays set
 * until the re-read data arrives, so the old card or name never flashes.
 *
 * Not here yet, on purpose: search, state/project filters, tag chips and
 * the sort control (Session 18).
 */

type ActiveAction =
  | { type: "delete-entry"; id: string }
  /** `savedAs` is set once saved: the field closes when that name shows. */
  | { type: "rename-project"; id: string; savedAs?: string }
  | { type: "delete-project"; id: string }

// DOM ids for the places focus returns to.
const HEADING_ID = "library-heading"
const UNASSIGNED_ID = "unassigned"
const openButtonId = (entryId: string) => `entry-open-${entryId}`
const deleteButtonId = (entryId: string) => `entry-delete-${entryId}`
const menuButtonId = (projectId: string) => `project-menu-${projectId}`

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`

export default function LibraryRoute() {
  const { entries, projects, loading } = useLibraryData()
  const { openEntry } = useAppShell()
  const [active, setActive] = useState<ActiveAction | null>(null)
  const [announcement, setAnnouncement] = useState("")

  // Where focus goes next. Checked after every render, because the target
  // may only appear once the Library has re-read its data (the Unassigned
  // heading, after a project is deleted).
  const focusNextRef = useRef<string | null>(null)
  useEffect(() => {
    if (!focusNextRef.current) return
    const target = document.getElementById(focusNextRef.current)
    if (!target) return
    focusNextRef.current = null
    target.focus()
  })

  const cancelTo = (focusId: string) => {
    focusNextRef.current = focusId
    setActive(null)
  }

  // Esc backs out of a delete wherever focus is. The rename field handles
  // its own Esc; menus and the entry modal keep theirs.
  useEffect(() => {
    if (!active || active.type === "rename-project") return
    const returnTo =
      active.type === "delete-entry"
        ? deleteButtonId(active.id)
        : menuButtonId(active.id)
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      if (
        e.target instanceof Element &&
        e.target.closest('[role="dialog"], [role="menu"]')
      )
        return
      // Gone if the delete just went through.
      if (document.getElementById(returnTo)) focusNextRef.current = returnTo
      setActive(null)
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [active])

  // Nothing until the first read finishes, so the empty state never
  // flashes on a Library that has entries.
  if (loading) return null

  const decisions = entries.filter((e) => e.state === "decision").length
  const sketches = entries.length - decisions
  const { projectGroups, unassigned } = groupLibrary(entries, projects)

  const handleOpen = (entry: Entry) => {
    setActive(null)
    openEntry(entry)
  }

  /** `siblings` is the entry's own section, in the order it's shown. */
  const handleDeleteEntry = async (entry: Entry, siblings: Entry[]) => {
    const index = siblings.findIndex((e) => e.id === entry.id)
    const neighbour = siblings[index + 1] ?? siblings[index - 1]
    try {
      await deleteEntry(entry.id)
    } catch (err: unknown) {
      console.error("Couldn't delete the entry", err)
      return
    }
    focusNextRef.current = neighbour ? openButtonId(neighbour.id) : HEADING_ID
    setAnnouncement(`“${entry.title}” was erased.`)
  }

  const handleRename = async (
    project: Project,
    name: string,
    viaKeyboard: boolean,
  ) => {
    try {
      await renameProject(project.id, name)
    } catch (err: unknown) {
      console.error("Couldn't rename the project", err)
      closeRename(project.id, viaKeyboard)
      return
    }
    if (viaKeyboard) focusNextRef.current = menuButtonId(project.id)
    setActive((current) =>
      current?.type === "rename-project" && current.id === project.id
        ? { ...current, savedAs: name }
        : current,
    )
    setAnnouncement(`Project renamed to “${name}”.`)
  }

  // Clicking away can open something else before the save finishes, so this
  // only closes the rename it belongs to. Focus returns to "···" only for
  // Enter and Esc; after a click it stays where the click went.
  const closeRename = (projectId: string, viaKeyboard: boolean) => {
    if (viaKeyboard) focusNextRef.current = menuButtonId(projectId)
    setActive((current) =>
      current?.type === "rename-project" && current.id === projectId
        ? null
        : current,
    )
  }

  const handleDeleteProject = async (project: Project, count: number) => {
    try {
      await deleteProject(project.id)
    } catch (err: unknown) {
      console.error("Couldn't delete the project", err)
      return
    }
    focusNextRef.current = UNASSIGNED_ID
    setAnnouncement(
      `“${project.name}” was deleted. ${plural(count, "entry", "entries")} moved to Unassigned.`,
    )
  }

  const renderGrid = (gridEntries: Entry[], siblings: Entry[]) => (
    <CardGrid>
      {gridEntries.map((entry) => (
        <EntryCard
          key={entry.id}
          entry={entry}
          openButtonId={openButtonId(entry.id)}
          deleteButtonId={deleteButtonId(entry.id)}
          confirmingDelete={
            active?.type === "delete-entry" && active.id === entry.id
          }
          onOpen={handleOpen}
          onAskDelete={() => setActive({ type: "delete-entry", id: entry.id })}
          onCancelDelete={() => cancelTo(deleteButtonId(entry.id))}
          onConfirmDelete={() => void handleDeleteEntry(entry, siblings)}
        />
      ))}
    </CardGrid>
  )

  return (
    // Figma places the content 76px from the sidebar (36 + 40); AppShell's
    // p-8 gives 32, so px-11 adds the remaining 44. Content caps at 1040px,
    // which fits three 337px cards with 14px gaps.
    <div className="max-w-[calc(65rem+5.5rem)] px-11 pb-16">
      <p role="status" className="sr-only">
        {announcement}
      </p>

      <header className="flex flex-col gap-2">
        <h1
          id={HEADING_ID}
          tabIndex={-1}
          className="font-display text-2xl font-bold leading-8 text-text-headline outline-none"
        >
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
              aria-label={project.name}
              className="flex flex-col gap-3.5"
            >
              <ProjectHeading
                project={project}
                count={projectEntries.length}
                menuButtonId={menuButtonId(project.id)}
                otherNames={projects
                  .filter((p) => p.id !== project.id)
                  .map((p) => p.name)}
                renaming={
                  active?.type === "rename-project" &&
                  active.id === project.id &&
                  active.savedAs !== project.name
                }
                onAskRename={() =>
                  setActive({ type: "rename-project", id: project.id })
                }
                onSaveName={(name, viaKeyboard) =>
                  void handleRename(project, name, viaKeyboard)
                }
                onCancelRename={(viaKeyboard) =>
                  closeRename(project.id, viaKeyboard)
                }
                onAskDelete={() =>
                  setActive({ type: "delete-project", id: project.id })
                }
              />
              {active?.type === "delete-project" && active.id === project.id ? (
                <ProjectDeleteBanner
                  entryCount={projectEntries.length}
                  onCancel={() => cancelTo(menuButtonId(project.id))}
                  onConfirm={() =>
                    void handleDeleteProject(project, projectEntries.length)
                  }
                />
              ) : null}
              {renderGrid(projectEntries, projectEntries)}
            </section>
          ))}

          {unassigned.total > 0 ? (
            <section
              aria-labelledby={UNASSIGNED_ID}
              className="flex flex-col gap-3"
            >
              <SectionHeading
                id={UNASSIGNED_ID}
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
                  {renderGrid(
                    bucket.entries,
                    unassigned.buckets.flatMap((b) => b.entries),
                  )}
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
      <h2
        id={id}
        tabIndex={-1}
        className="flex items-center gap-2 font-sans outline-none"
      >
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

/**
 * Three 337px columns at the Figma width; drops to two (and one) as the
 * window narrows instead of squeezing cards below ~300px.
 */
function CardGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(18.75rem,1fr))] items-start gap-3.5">
      {children}
    </div>
  )
}
