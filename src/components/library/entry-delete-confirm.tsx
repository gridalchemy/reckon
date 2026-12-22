import { TriangleAlert } from "lucide-react"
import { useEffect, useId, useRef } from "react"

import { Button } from "@/components/ui/button"

/**
 * What a Library card shows while it asks before deleting (Figma Card,
 * State=Destructive: 1417:1848 Decision, 1417:2125 Sketch). It covers the
 * card's hidden content, so the card keeps its size and the grid stays put.
 *
 * It repeats the entry's title, because the card's own title is hidden by
 * then. The buttons follow the text instead of sitting at the bottom: there,
 * Delete would land where the trash icon was, one double-click from a loss.
 *
 * Focus starts on Cancel, the safe answer. Esc is handled by the Library,
 * so it works wherever focus is.
 */

export interface EntryDeleteConfirmProps {
  kind: "sketch" | "decision"
  title: string
  onCancel: () => void
  onConfirm: () => void
}

export function EntryDeleteConfirm({
  kind,
  title,
  onCancel,
  onConfirm,
}: EntryDeleteConfirmProps) {
  const messageId = useId()
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    cancelRef.current?.focus()
  }, [])

  return (
    <div
      role="group"
      aria-labelledby={messageId}
      className="absolute inset-0 flex flex-col items-end gap-7 px-5 pt-5"
    >
      <div className="flex w-full items-start gap-2.5">
        <TriangleAlert
          className="mt-0.5 size-[18px] shrink-0 text-icon-on-danger"
          strokeWidth={2}
          aria-hidden
        />
        <div
          id={messageId}
          className="flex min-w-0 flex-col gap-1 text-sm leading-5 text-text-on-danger"
        >
          <p className="line-clamp-2 font-bold wrap-break-word">{title}</p>
          <p>
            {kind === "decision"
              ? "This decision and the reasoning behind it will be erased."
              : "This sketch and everything in it will be erased."}{" "}
            It won&rsquo;t come back.
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Button
          ref={cancelRef}
          type="button"
          variant="destructive-ghost"
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button type="button" variant="destructive" onClick={onConfirm}>
          Delete {kind}
        </Button>
      </div>
    </div>
  )
}
