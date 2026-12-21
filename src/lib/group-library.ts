import { isSameDay, isSameWeek } from "date-fns"

import type { Entry } from "@/types/entry"
import type { Project } from "@/types/project"

/**
 * How the Library groups entries (Product Spec § Library, Session 9a):
 *
 * - One section per project, most recently touched first. "Touched" means
 *   the newest `createdAt` among that project's entries. Entries carry no
 *   `updatedAt`, so editing an old entry doesn't move its project up.
 * - Inside a project: newest first, no date sub-groups.
 * - Unassigned is always last. It holds entries with no `projectId`, and
 *   also entries whose project no longer exists (a safety net:
 *   `deleteProject` already moves them to Unassigned).
 * - Inside Unassigned only: Today / This week / Earlier. "This week" is the
 *   calendar week starting Monday (the German convention), minus today.
 * - Projects with no entries get no section.
 */

export interface ProjectGroup {
  project: Project
  entries: Entry[]
}

export interface DateBucket {
  key: "today" | "this-week" | "earlier"
  label: string
  entries: Entry[]
}

export interface LibraryGroups {
  projectGroups: ProjectGroup[]
  unassigned: {
    total: number
    buckets: DateBucket[]
  }
}

const newestFirst = (a: Entry, b: Entry) => b.createdAt - a.createdAt

export function groupLibrary(
  entries: Entry[],
  projects: Project[],
  now: Date = new Date(),
): LibraryGroups {
  const projectsById = new Map(projects.map((p) => [p.id, p]))
  const byProject = new Map<string, Entry[]>()
  const unassigned: Entry[] = []

  for (const entry of entries) {
    if (entry.projectId && projectsById.has(entry.projectId)) {
      const list = byProject.get(entry.projectId) ?? []
      list.push(entry)
      byProject.set(entry.projectId, list)
    } else {
      unassigned.push(entry)
    }
  }

  const projectGroups: ProjectGroup[] = [...byProject.entries()]
    .map(([projectId, list]) => ({
      project: projectsById.get(projectId)!,
      entries: list.sort(newestFirst),
    }))
    // Each list is already newest first, so [0] is the most recent touch.
    .sort((a, b) => b.entries[0].createdAt - a.entries[0].createdAt)

  const buckets: DateBucket[] = [
    { key: "today", label: "Today", entries: [] },
    { key: "this-week", label: "This week", entries: [] },
    { key: "earlier", label: "Earlier", entries: [] },
  ]
  for (const entry of unassigned.sort(newestFirst)) {
    const created = new Date(entry.createdAt)
    if (isSameDay(created, now)) buckets[0].entries.push(entry)
    else if (isSameWeek(created, now, { weekStartsOn: 1 }))
      buckets[1].entries.push(entry)
    else buckets[2].entries.push(entry)
  }

  return {
    projectGroups,
    unassigned: {
      total: unassigned.length,
      buckets: buckets.filter((b) => b.entries.length > 0),
    },
  }
}
