import { useOutletContext } from "react-router-dom"

import type { Entry } from "@/types/entry"

/**
 * What AppShell hands to every route through React Router's `<Outlet
 * context>`. The entry modal lives in AppShell (not in the Sidebar), so any
 * screen can open it: the sidebar's "+ New Sketch", Library cards now, Home
 * cards in Session 15.
 */
export interface AppShellContext {
  /** Opens the modal on an existing entry. */
  openEntry: (entry: Entry) => void
  /** Opens the modal empty, in create mode. */
  openNewSketch: () => void
}

export function useAppShell(): AppShellContext {
  return useOutletContext<AppShellContext>()
}
