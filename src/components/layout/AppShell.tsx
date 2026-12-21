import { useState } from "react"
import { Outlet } from "react-router-dom"

import Sidebar from "@/components/layout/Sidebar"
import { NewSketchModal } from "@/components/new-sketch-modal"
import type { AppShellContext } from "@/lib/app-shell"
import type { Entry } from "@/types/entry"

/**
 * App shell: sidebar rail on the left, active route rendered in <Outlet />
 * on the right. The min-h-screen + flex row lets the sidebar stretch to full
 * viewport height so its footer can pin to the bottom via `mt-auto`.
 *
 * Background: every screen carries the `.bg-canvas-dots` treatment per
 * locked decision #9 (dotted-canvas surface), layered over `bg-bg-page`.
 * Scope was Home-only through Session 8 while the dot values were being
 * eyeballed; they settled 2026-10-05 and the route check came out, so the
 * canvas is now uniform across the app. Values and the reasoning behind
 * them live in `globals.css` under "Canvas dots".
 *
 * Both classes are written out together rather than composed via `cn()`:
 * tailwind-merge doesn't know `.bg-canvas-dots` is a background-image-only
 * utility and could dedupe it against `bg-bg-page` under the shared `bg-*`
 * prefix. Keeping them as one literal string lets the browser layer them
 * naturally.
 *
 * The entry modal lives here (Session 9a) so every screen can open it:
 * the Sidebar gets `onNewSketch`, routes get `openEntry` / `openNewSketch`
 * through the Outlet context (`useAppShell()` in `@/lib/app-shell`).
 */

interface ModalState {
  open: boolean
  /** The entry being viewed; `undefined` means create mode. */
  entry?: Entry
  /**
   * Bumped on every open and used as the modal's `key`, so each open mounts
   * a fresh modal whose fields start from `entry` (or empty). Reopening the
   * same entry after closing it then shows its data, not the cleared fields.
   */
  session: number
}

export default function AppShell() {
  const [modal, setModal] = useState<ModalState>({ open: false, session: 0 })

  const context: AppShellContext = {
    openEntry: (entry) =>
      setModal((prev) => ({ open: true, entry, session: prev.session + 1 })),
    openNewSketch: () =>
      setModal((prev) => ({
        open: true,
        entry: undefined,
        session: prev.session + 1,
      })),
  }

  return (
    <div className="flex min-h-screen items-stretch bg-bg-page bg-canvas-dots">
      <Sidebar onNewSketch={context.openNewSketch} />
      <main className="min-w-0 flex-1 p-8">
        <Outlet context={context} />
      </main>

      {/* Renders via portal, so its place in the tree only sets ownership. */}
      <NewSketchModal
        key={modal.session}
        open={modal.open}
        entry={modal.entry}
        onOpenChange={(open) => setModal((prev) => ({ ...prev, open }))}
      />
    </div>
  )
}
