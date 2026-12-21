import { cva, type VariantProps } from "class-variance-authority"
import { CircleCheckBig, Lightbulb } from "lucide-react"
import { cn } from "cn"

/**
 * The wax-seal indicator that marks an entry as a Sketch (lightbulb) or a
 * Decision (checkmark). FeaturedIcons in Figma (component set 709:1707):
 * Size Sm | Md × Type Sketch | Decision × State Default | Hover.
 *
 * - Sm: 16px icon, 6px padding, radius-md.
 * - Md: 18px icon, 8px padding, radius-lg.
 * - Hover deepens the fill on both sizes: Sketch → `bg-accent-highlight`,
 *   Decision → `bg-highlight`.
 *
 * Hover is driven by the thing you point at, not the icon itself: any
 * ancestor marked `group/entry` (the Library card, for one) triggers it.
 * An icon with no such ancestor simply never shows Hover.
 */

const featuredIconsVariants = cva(
  "inline-flex shrink-0 items-center justify-center transition-colors",
  {
    variants: {
      type: {
        sketch:
          "bg-bg-accent text-icon-on-accent group-hover/entry:bg-bg-accent-highlight",
        decision:
          "bg-bg-sunken text-icon-strong group-hover/entry:bg-bg-highlight",
      },
      size: {
        sm: "rounded-md p-1.5 [&>svg]:size-4",
        md: "rounded-lg p-2 [&>svg]:size-4.5",
      },
    },
    defaultVariants: {
      type: "sketch",
      size: "sm",
    },
  },
)

export interface FeaturedIconsProps
  extends VariantProps<typeof featuredIconsVariants> {
  className?: string
}

export function FeaturedIcons({
  type = "sketch",
  size = "sm",
  className,
}: FeaturedIconsProps) {
  const Icon = type === "decision" ? CircleCheckBig : Lightbulb

  return (
    <span
      className={cn(featuredIconsVariants({ type, size }), className)}
      data-slot="featured-icons"
      aria-hidden
    >
      <Icon strokeWidth={2} />
    </span>
  )
}
