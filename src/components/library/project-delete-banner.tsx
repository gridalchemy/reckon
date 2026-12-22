import { TriangleAlert } from "lucide-react"
import { useEffect, useId, useRef } from "react"

import { Button } from "@/components/ui/button"

/**
 * The confirmation that opens between a project's heading and its cards
 * (Figma "Alert", 1335:2187). Deleting a project never deletes entries, so
 * the message says where they go.
 *
 * Focus starts on Cancel, the safe answer. Esc is handled by the Library,
 * so it works wherever focus is.
 */

export interface ProjectDeleteBannerProps {
  entryCount: number
  onCancel: () => void
  onConfirm: () => void
}

export function ProjectDeleteBanner({
  entryCount,
  onCancel,
  onConfirm,
}: ProjectDeleteBannerProps) {
  const messageId = useId()
  const cancelRef = useRef<HTMLButtonElement>(null)

  // One frame late: the menu that opened this is still closing, and it
  // would otherwise take focus back.
  useEffect(() => {
    const frame = requestAnimationFrame(() => cancelRef.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <div
      role="group"
      aria-labelledby={messageId}
      className="flex items-center justify-between gap-4 rounded-lg border-(length:--stroke-1-25) border-border-danger bg-bg-danger px-4 py-3"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <TriangleAlert
          className="size-5 shrink-0 text-icon-on-danger"
          strokeWidth={2.1}
          aria-hidden
        />
        <p id={messageId} className="text-sm leading-5 text-text-on-danger">
          Delete this project?{" "}
          {entryCount === 1
            ? "Its 1 entry will be moved to Unassigned."
            : `Its ${entryCount} entries will be moved to Unassigned.`}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <Button
          ref={cancelRef}
          type="button"
          variant="destructive-ghost"
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button type="button" variant="destructive" onClick={onConfirm}>
          Delete project
        </Button>
      </div>
    </div>
  )
}
