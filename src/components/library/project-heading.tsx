import { Ellipsis, Pencil, Trash } from "lucide-react"
import { useRef, useState } from "react"
import { type Menu as MenuPrimitive } from "@base-ui/react/menu"

import { ProjectRenameField } from "@/components/library/project-rename-field"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useForceUnmountOnClose } from "@/lib/use-force-unmount-on-close"
import type { Project } from "@/types/project"

/**
 * A project's heading row in the Library: name, entry count and the "···"
 * menu with Rename and Delete (Figma 1335:1635 and 1549:2372). While
 * renaming, the name turns into a text field in place. Unassigned has no
 * menu, so it doesn't use this component.
 */

export interface ProjectHeadingProps {
  project: Project
  count: number
  /** DOM id for the "···" button, so the Library can return focus to it. */
  menuButtonId: string
  otherNames: string[]
  renaming: boolean
  onAskRename: () => void
  onSaveName: (name: string, viaKeyboard: boolean) => void
  onCancelRename: (viaKeyboard: boolean) => void
  onAskDelete: () => void
}

export function ProjectHeading({
  project,
  count,
  menuButtonId,
  otherNames,
  renaming,
  onAskRename,
  onSaveName,
  onCancelRename,
  onAskDelete,
}: ProjectHeadingProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const actionsRef = useRef<MenuPrimitive.Root.Actions | null>(null)
  useForceUnmountOnClose(menuOpen, actionsRef)

  // Picking an item moves focus into the field or the banner it opens.
  // Closing the menu any other way returns focus to "···".
  const pickedRef = useRef(false)
  const pick = (action: () => void) => () => {
    pickedRef.current = true
    action()
  }

  return (
    <div className="flex items-center gap-2">
      {renaming ? (
        <ProjectRenameField
          name={project.name}
          otherNames={otherNames}
          onSave={onSaveName}
          onCancel={onCancelRename}
        />
      ) : (
        <h2 className="truncate font-sans text-base font-bold leading-6 text-text-headline">
          {project.name}
        </h2>
      )}
      <span className="font-mono text-sm font-medium leading-5 text-text-secondary">
        {count}
      </span>

      {/* Not modal: a modal menu locks page scroll, and the scrollbar blinks
          out and back on Windows. */}
      <DropdownMenu
        modal={false}
        open={menuOpen}
        onOpenChange={(open) => {
          if (open) pickedRef.current = false
          setMenuOpen(open)
        }}
        actionsRef={actionsRef}
      >
        <DropdownMenuTrigger
          id={menuButtonId}
          aria-label={`Actions for ${project.name}`}
          className="ml-1 flex size-6 shrink-0 items-center justify-center rounded-sm border-(length:--stroke-1-25) border-border-default bg-bg-surface text-icon-default shadow-sm transition-colors outline-none hover:border-border-highlight hover:bg-bg-hover focus-visible:border-border-focus focus-visible:shadow-focus data-popup-open:border-border-highlight data-popup-open:bg-bg-hover"
        >
          <Ellipsis className="size-4" strokeWidth={1.875} aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side="right"
          sideOffset={6}
          finalFocus={() => !pickedRef.current}
        >
          <DropdownMenuItem onClick={pick(onAskRename)}>
            <Pencil strokeWidth={1.875} aria-hidden />
            Rename project
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={pick(onAskDelete)}>
            <Trash strokeWidth={1.875} aria-hidden />
            Delete project
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
