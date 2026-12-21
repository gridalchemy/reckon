import { useEffect, useState } from "react"

import { listEntries, listProjects, subscribeToDataChanges } from "@/lib/db"
import type { Entry } from "@/types/entry"
import type { Project } from "@/types/project"

export interface LibraryData {
  entries: Entry[]
  projects: Project[]
  /** True until the first read from IndexedDB has finished. */
  loading: boolean
}

/**
 * Reads every entry and project, and reads them again after any storage
 * write (`subscribeToDataChanges` in `@/lib/db`). That's what keeps the
 * Library current when a Sketch is saved from the sidebar while the
 * Library is open, and later when Entry Detail saves edits (Session 9b).
 *
 * The full re-read is deliberate: entry volume is hundreds at most, and
 * reading everything is simpler than patching state per write.
 */
export function useLibraryData(): LibraryData {
  const [data, setData] = useState<LibraryData>({
    entries: [],
    projects: [],
    loading: true,
  })

  useEffect(() => {
    let cancelled = false

    const load = () => {
      void Promise.all([listEntries(), listProjects()]).then(
        ([entries, projects]) => {
          if (!cancelled) setData({ entries, projects, loading: false })
        },
      )
    }

    load()
    const unsubscribe = subscribeToDataChanges(load)
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [])

  return data
}
