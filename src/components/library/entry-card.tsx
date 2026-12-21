import { format } from "date-fns"
import { Check } from "lucide-react"
import { cn } from "cn"

import { FeaturedIcons } from "@/components/ui/featured-icons"
import type { Entry } from "@/types/entry"

/**
 * One entry in the Library grid. Mirrors the Card component in Figma
 * (1297:599): Type = Sketch | Decision, State = Default | Hover.
 *
 * - Sketch: lightbulb badge, footer "Sketch · Jun 5" + "N options open",
 *   footer divider inside the card's padding.
 * - Decision: check badge, full-width footer on `bg-section-subtle` with
 *   the chosen option and the seal date.
 * - Hover (whole card): border steps to `border-highlight`, shadow-xs →
 *   shadow-md, and the badge fill deepens (FeaturedIcons listens for the
 *   card's `group/entry`).
 *
 * Not built yet: the footer's delete (trash) button and the Destructive
 * state ("This sketch will be erased…"). Deleting lands in a later session,
 * and a visible button that does nothing would mislead.
 *
 * Click target: the title is a real <button> whose ::after stretches over
 * the whole card, so the entire card is clickable while keyboard users
 * still get one focusable control with the title as its name. When the
 * delete button arrives it can sit above that overlay (`relative z-10`)
 * without nesting a button inside a button.
 */

export interface EntryCardProps {
  entry: Entry
  onOpen: (entry: Entry) => void
}

export function EntryCard({ entry, onOpen }: EntryCardProps) {
  const isDecision = entry.state === "decision"
  const date = format(
    isDecision ? (entry.sealedAt ?? entry.createdAt) : entry.createdAt,
    "MMM d",
  )
  const openOptions = entry.options.filter((o) => o.text.trim()).length

  return (
    <article
      className={cn(
        // Border: Figma's 1.5px only survives on 2x screens. Below that,
        // Chrome rounds borders down to whole screen pixels, so 1.5px drew
        // as 0.8px at 125% Windows scaling. 2px rounds to 1.6px there,
        // which is the closest a screen can get to the Figma weight.
        "group/entry relative flex min-h-60 flex-col overflow-hidden rounded-2xl border-2 [@media(min-resolution:2dppx)]:border-(length:--stroke-1-5) border-border-default bg-bg-surface shadow-xs transition-[border-color,box-shadow]",
        "hover:border-border-highlight hover:shadow-md",
        "has-[:focus-visible]:border-border-highlight has-[:focus-visible]:shadow-focus",
      )}
    >
      <div
        className={cn(
          "flex flex-col gap-3 px-5 pt-5",
          isDecision ? "pb-4" : "flex-1 pb-4",
        )}
      >
        {/* Header: title + badge */}
        <div className="flex items-start justify-between gap-4">
          <h3 className="max-w-60 font-sans text-base font-bold leading-6 text-text-headline">
            <button
              type="button"
              onClick={() => onOpen(entry)}
              className="text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
            >
              {entry.title}
            </button>
          </h3>
          <FeaturedIcons
            type={isDecision ? "decision" : "sketch"}
            size="sm"
          />
        </div>

        {/* Context, clamped to three lines like the Figma card */}
        {entry.context ? (
          <p className="line-clamp-3 text-sm leading-5 text-text-paragraph">
            {entry.context}
          </p>
        ) : null}

        {entry.tags.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5" aria-label="Tags">
            {entry.tags.map((tag) => (
              <li
                key={tag}
                className="rounded-full bg-bg-sunken px-2 py-1 text-xs font-medium leading-4 text-text-strong"
              >
                {tag}
              </li>
            ))}
          </ul>
        ) : null}

        {/* Sketch footer: divider sits inside the card padding */}
        {isDecision ? null : (
          <div className="mt-auto flex items-center justify-between gap-3 border-t border-border-divider pt-2.5 text-xs leading-4">
            <p className="flex items-center gap-2">
              <span className="font-medium text-text-action-strong">
                Sketch
              </span>
              <span aria-hidden className="text-text-secondary">
                ·
              </span>
              <span className="font-mono text-text-secondary">{date}</span>
            </p>
            {openOptions > 0 ? (
              <span className="truncate text-text-secondary">
                {openOptions} {openOptions === 1 ? "option" : "options"} open
              </span>
            ) : null}
          </div>
        )}
      </div>

      {/* Decision footer: full width, soft San Marino surface */}
      {isDecision ? (
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-border-default bg-bg-section-subtle px-5 pt-2.5 pb-3 text-xs leading-4">
          <p className="flex min-w-0 items-center gap-2 font-medium text-text-strong">
            <Check
              className="size-4 shrink-0 text-icon-strong"
              strokeWidth={1.5}
              aria-hidden
            />
            <span className="truncate">{entry.choice}</span>
          </p>
          <span className="shrink-0 font-mono text-text-secondary">
            {date}
          </span>
        </div>
      ) : null}
    </article>
  )
}
