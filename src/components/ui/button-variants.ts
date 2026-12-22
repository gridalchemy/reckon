import { cva } from "class-variance-authority"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-75 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-action-primary-hover",
        outline:
          "border-border-default bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-action-secondary-hover aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          // Reckon Ghost hover: bg-sunken (#F4F6FB, subtle) + shadow-sm.
          // Text stays as text-strong (no darken) — matches Figma Ghost
          // 819:263. The base-nova default `bg-muted` was too dark
          // (bg-highlight #E9EDF5) and had no shadow.
          "text-text-strong hover:bg-bg-sunken hover:shadow-sm aria-expanded:bg-bg-sunken",
        destructive:
          // Solid red: the commit button inside a confirmation. Darkens on
          // hover (danger/700 to danger/800). Figma 1554:2530.
          "bg-action-destructive text-text-on-destructive shadow-sm hover:bg-action-destructive-hover",
        "destructive-ghost":
          // The quiet partner on a red surface (Cancel beside Delete).
          // Its hover is the stronger tint, made to sit on bg-danger.
          "text-text-on-danger hover:bg-bg-destructive-ghost-strong hover:shadow-sm",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        // Figma Button 712:1702: 36px tall (20px line + 8px above and
        // below), 16px sides, 10px radius. Raised from 32px in Session 10b
        // to match the Lock-in bar.
        default: "h-9 gap-2 rounded-xl px-4",
        xs: "h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-10 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        icon: "size-8",
        "icon-xs":
          "size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg",
        "icon-lg": "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export { buttonVariants }
