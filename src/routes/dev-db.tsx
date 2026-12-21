import { useCallback, useEffect, useState } from "react"

import { clearAllData, listEntries, listProjects } from "@/lib/db"
import { loadSampleEntries } from "@/lib/sample-entries"
import type { Entry } from "@/types/entry"
import type { Project } from "@/types/project"

/**
 * Dev-only readback surface for the IndexedDB storage layer built in
 * Session 8a. Not a real screen — no Figma, no design polish. Its only
 * reason to exist is to verify that entries and projects round-trip through
 * IndexedDB correctly before UI is wired in Session 8b, and to stay as the
 * scratch surface for 8b (create an entry via the modal, come back here to
 * see it appear in the JSON dump).
 *
 * Kept until Settings and Demo Mode land in Phase D (decided 2026-12-21):
 * until then it's the only way to load the sample entries
 * (`@/lib/sample-entries`) or wipe a browser's data. When it goes, the
 * samples stay for Demo Mode.
 * Route registration is DEV-gated in `src/App.tsx`.
 */
export default function DevDbRoute() {
  const [entries, setEntries] = useState<Entry[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [busy, setBusy] = useState(false)
  const [lastError, setLastError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const [nextEntries, nextProjects] = await Promise.all([
      listEntries(),
      listProjects(),
    ])
    setEntries(nextEntries)
    setProjects(nextProjects)
  }, [])

  useEffect(() => {
    // Dev-only scratch page; refresh() reads from IndexedDB (an external
    // system) and setState in the catch runs after promise resolution, not
    // synchronously within the effect body. Suspense + use() would be the
    // idiomatic React 19 answer but is overkill for a route that gets
    // deleted in Phase D.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh().catch((err: unknown) =>
      setLastError(err instanceof Error ? err.message : String(err)),
    )
  }, [refresh])

  const seed = async () => {
    setBusy(true)
    setLastError(null)
    try {
      await loadSampleEntries()
      await refresh()
    } catch (err: unknown) {
      setLastError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  const wipe = async () => {
    setBusy(true)
    setLastError(null)
    try {
      await clearAllData()
      await refresh()
    } catch (err: unknown) {
      setLastError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-bold text-text-headline">
          /dev/db
        </h1>
        <p className="text-sm text-text-secondary">
          IndexedDB storage-layer readback. Dev-only. Kept until Settings and
          Demo Mode can load and clear data (Phase D). Refresh the page after
          seeding to prove persistence.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void seed()}
          disabled={busy}
          className="rounded-md bg-action-primary px-4 py-2 text-sm font-medium text-text-on-action shadow-sm transition-colors hover:bg-action-primary-hover focus-visible:shadow-focus focus-visible:outline-none disabled:opacity-75"
        >
          Load sample entries
        </button>
        <button
          type="button"
          onClick={() => void wipe()}
          disabled={busy}
          className="rounded-md border border-border-default bg-bg-surface px-4 py-2 text-sm font-medium text-text-headline transition-colors hover:bg-mulberry-50 focus-visible:shadow-focus focus-visible:outline-none disabled:opacity-75"
        >
          Clear all
        </button>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={busy}
          className="rounded-md border border-border-default bg-bg-surface px-4 py-2 text-sm font-medium text-text-headline transition-colors hover:bg-mulberry-50 focus-visible:shadow-focus focus-visible:outline-none disabled:opacity-75"
        >
          Refresh
        </button>
        <p className="ml-2 font-mono text-xs text-text-secondary">
          entries: {entries.length} · projects: {projects.length}
        </p>
      </div>

      {lastError ? (
        <p className="rounded-md border border-border-default bg-bg-surface p-3 font-mono text-xs text-mulberry-700">
          error: {lastError}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="flex min-w-0 flex-col gap-2">
          <h2 className="font-mono text-xs uppercase tracking-wider text-text-secondary">
            entries ({entries.length})
          </h2>
          <pre className="max-h-[70vh] overflow-auto rounded-md border border-border-default bg-graychateau-50 p-3 font-mono text-xs leading-relaxed text-text-headline">
            {JSON.stringify(entries, null, 2)}
          </pre>
        </section>
        <section className="flex min-w-0 flex-col gap-2">
          <h2 className="font-mono text-xs uppercase tracking-wider text-text-secondary">
            projects ({projects.length})
          </h2>
          <pre className="max-h-[70vh] overflow-auto rounded-md border border-border-default bg-graychateau-50 p-3 font-mono text-xs leading-relaxed text-text-headline">
            {JSON.stringify(projects, null, 2)}
          </pre>
        </section>
      </div>
    </div>
  )
}
