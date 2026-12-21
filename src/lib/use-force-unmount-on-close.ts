import { useEffect, useRef, type RefObject } from "react"

/**
 * A safety net for Base UI popups (Dialog, Popover) that sometimes never
 * finish closing: `data-ending-style` sticks and the popup stays in the
 * DOM (seen on Base UI 1.8 in 8b, commit `0992c44`).
 *
 * The 8b fix called `actionsRef.unmount()` the moment `open` went false,
 * which also cut off any exit animation. This version waits `delayMs`
 * first, so the fade/zoom-out plays, then forces the unmount. If Base UI
 * already unmounted the popup by then, the call does nothing visible.
 *
 * Re-checked in Session 10a on Base UI 1.8.0 and 1.10.0: neither hung in
 * a clean test, and neither changelog names a fix, so the net stays.
 * Keep `delayMs` longer than the popup's exit animation.
 *
 * `hasEverOpened` skips the first mount, so nothing fires before the
 * popup has ever opened.
 */
export function useForceUnmountOnClose(
  open: boolean,
  actionsRef: RefObject<{ unmount: () => void } | null>,
  delayMs = 250,
) {
  const hasEverOpenedRef = useRef(false)
  useEffect(() => {
    if (open) {
      hasEverOpenedRef.current = true
      return
    }
    if (!hasEverOpenedRef.current) return
    const timer = window.setTimeout(() => actionsRef.current?.unmount(), delayMs)
    return () => window.clearTimeout(timer)
  }, [open, actionsRef, delayMs])
}
