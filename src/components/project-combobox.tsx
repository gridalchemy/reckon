import { Popover as PopoverPrimitive } from "@base-ui/react/popover"

import Fuse from "fuse.js"
import { Check, ChevronDown } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { cn } from "cn"

import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { createProject, listProjects } from "@/lib/db"
import { useForceUnmountOnClose } from "@/lib/use-force-unmount-on-close"
import type { Project } from "@/types/project"

/**
 * The project chooser in the New Sketch modal header — a Combobox built by
 * composing shadcn's Popover (floating dropdown) with Command (searchable
 * list). Fuse.js handles fuzzy matching over project names.
 *
 * Interaction model:
 * - Empty state (no project selected): trigger shows "No project" + chevron.
 *   Clicking opens the dropdown.
 * - Selected state: trigger shows the project name + chevron. Clicking opens
 *   the dropdown to change.
 * - To clear a selection: open the dropdown and pick "No project".
 *
 * (The Figma design shows a `×` affordance on the pill when a project is
 * selected. In code we defer that to a follow-up — it would require a
 * nested button inside the Popover trigger, which is an a11y anti-pattern
 * unless carefully handled. The "No project" option in the dropdown gives
 * the user the same clear affordance without the nesting.)
 *
 * The component owns its own projects list (fetched once on mount) so
 * consumers just pass a `value` / `onValueChange` pair — same shape as
 * shadcn's Select. Creating a new project happens inline: type text that
 * doesn't match any project → "Create '[typed]'" appears in the dropdown
 * → clicking it calls `createProject` and selects the returned project.
 */

export interface ProjectComboboxProps {
  /** Selected project's id. `undefined` = "No project" (unassigned). */
  value: string | undefined
  /** Called with the new selected id, or `undefined` to clear. */
  onValueChange: (projectId: string | undefined) => void
  className?: string
}

export function ProjectCombobox({
  value,
  onValueChange,
  className,
}: ProjectComboboxProps) {
  const [projects, setProjects] = useState<Project[]>([])
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")

  // Refetch on every open too: projects can be created or auto-deleted
  // while the modal is up (Session 9b).
  useEffect(() => {
    void listProjects().then(setProjects)
  }, [open])

  // Safety net for Base UI popups that never finish closing. It waits
  // for the 100ms zoom-out before forcing the unmount, so every close
  // path (Escape, outside click, item select, handleCreate) still animates.
  const actionsRef = useRef<PopoverPrimitive.Root.Actions | null>(null)
  useForceUnmountOnClose(open, actionsRef)

  const fuse = useMemo(
    () => new Fuse(projects, { keys: ["name"], threshold: 0.4 }),
    [projects],
  )

  const filteredProjects = useMemo(() => {
    const trimmed = search.trim()
    if (!trimmed) return projects
    return fuse.search(trimmed).map((result) => result.item)
  }, [fuse, projects, search])

  const trimmedSearch = search.trim()
  const exactMatchExists = projects.some(
    (p) => p.name.toLowerCase() === trimmedSearch.toLowerCase(),
  )
  const showCreate = trimmedSearch.length > 0 && !exactMatchExists

  const selectedProject = projects.find((p) => p.id === value)
  const triggerLabel = selectedProject?.name ?? "No project"

  const handleCreate = async () => {
    const project = await createProject(trimmedSearch)
    setProjects((prev) => [...prev, project])
    onValueChange(project.id)
    setSearch("")
    setOpen(false)
  }

  const handleSelectProject = (projectId: string) => {
    onValueChange(projectId)
    setSearch("")
    setOpen(false)
  }

  const handleSelectNoProject = () => {
    onValueChange(undefined)
    setSearch("")
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen} actionsRef={actionsRef}>
      <PopoverTrigger
        className={cn(
          // Rounded like inputs, not a pill: pills are for tags and filter
          // chips (Figma 2142:2482). Padding is 10px left, 8px right on
          // purpose: the chevron's box adds empty space on its right side.
          "group/trigger inline-flex h-8 max-w-[220px] items-center gap-1.5 rounded-lg border border-border-default bg-bg-sunken pl-2.5 pr-2 text-sm text-text-strong shadow-xs transition-colors enabled:hover:border-border-highlight enabled:hover:bg-bg-highlight focus-visible:shadow-focus focus-visible:outline-none",
          // Disabled (a Decision's project is locked, Figma 2003:2703).
          "disabled:border-border-disabled disabled:bg-bg-disabled disabled:text-text-disabled disabled:shadow-none",
          className,
        )}
      >
        <span className="truncate">{triggerLabel}</span>
        <ChevronDown
          className="size-4 shrink-0 text-icon-strong group-disabled/trigger:text-icon-disabled"
          strokeWidth={1.25}
          aria-hidden
        />
      </PopoverTrigger>
      <PopoverContent
        className="w-[265px] p-0"
        align="start"
        sideOffset={6}
      >
        {/* Command has its own filter; we're using Fuse externally so we
            turn cmdk's built-in filter off with shouldFilter={false}.
            We control cmdk's `value` prop to point at the chosen item —
            that way the highlight (bg-bg-hover) starts on the chosen
            row on open, and moves cleanly to whichever row the user
            hovers next. Chosen identity is signaled by the checkmark
            alone; the bg follows the cursor. Sentinel "__no-project__"
            is used when nothing is selected. */}
        <Command
          shouldFilter={false}
          value={value ?? "__no-project__"}
        >
          <CommandInput
            placeholder="Find or create…"
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            {/* Headless CommandGroup wraps "No project" so it gets the
                same p-1 outer padding the Projects section has —
                otherwise the row's bg would touch the dividers. */}
            <CommandGroup>
              <CommandItem
                value="__no-project__"
                onSelect={handleSelectNoProject}
                className="cursor-pointer"
              >
                <span className="min-w-0 flex-1 truncate">No project</span>
                {value === undefined ? (
                  <Check
                    className="ml-auto size-4 text-icon-action"
                    aria-hidden
                  />
                ) : null}
              </CommandItem>
            </CommandGroup>

            {(filteredProjects.length > 0 || showCreate) ? (
              <CommandSeparator />
            ) : null}

            {filteredProjects.length > 0 ? (
              <CommandGroup heading="Projects">
                {filteredProjects.map((project) => (
                  <CommandItem
                    key={project.id}
                    value={project.id}
                    onSelect={() => handleSelectProject(project.id)}
                    className="cursor-pointer"
                  >
                    <span className="min-w-0 flex-1 truncate">
                      {project.name}
                    </span>
                    {value === project.id ? (
                      <Check
                        className="ml-auto size-4 text-icon-action"
                        aria-hidden
                      />
                    ) : null}
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}

            {showCreate ? (
              <CommandGroup>
                <CommandItem
                  value="__create__"
                  onSelect={() => void handleCreate()}
                  className="cursor-pointer text-text-strong"
                >
                  Create &ldquo;{trimmedSearch}&rdquo;
                </CommandItem>
              </CommandGroup>
            ) : null}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
