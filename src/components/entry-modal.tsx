import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { format } from "date-fns"
import { Plus, X as XIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { cn } from "cn"

import { OptionRow } from "@/components/option-row"
import { ProjectCombobox } from "@/components/project-combobox"
import { Button } from "@/components/ui/button"
import { FeaturedIcons } from "@/components/ui/featured-icons"
import { createEntry, pruneEmptyProjects, updateEntry } from "@/lib/db"
import { useForceUnmountOnClose } from "@/lib/use-force-unmount-on-close"
import type { Entry, Option } from "@/types/entry"

/**
 * The entry modal: one Dialog, three modes (Session 9b).
 *
 * - **create** (no `entry`): the New Sketch form from 8b (Figma 1823:2642).
 *   Nothing is stored until Save Sketch or ⌘/Ctrl+Enter; closing discards
 *   it (Product Spec § New Sketch — persistence rule).
 * - **edit-sketch** (a Sketch): Figma 1179:642. Everything stays editable
 *   and saves as you go (Product Spec § Entry Detail — edit-mode
 *   persistence rule): text fields on blur, options / tags / project the
 *   moment they change. No Save button; × just closes, because everything
 *   is already saved. The footer is the Lock-in bar: press and hold to
 *   seal (Session 10a, Figma 1222:481).
 * - **view-decision** (a Decision): Figma 2003:2695. Everything is
 *   locked, tags and project included (the Figma frame wins over the
 *   older spec line, decided 2026-12-21); unchosen options are struck
 *   through. The footer is the sealed record with Break the seal.
 *
 * Sealing and breaking the seal switch between edit-sketch and
 * view-decision in place, so the mode is state. It starts from `entry`.
 *
 * Layout follows Component_Conventions § Modals: Header and Footer are
 * pinned, only the Body scrolls, and the whole thing never outgrows the
 * window.
 *
 * AppShell owns `open` and remounts the modal (via `key`) on every open,
 * so `entry` is read once, at mount.
 */

type Mode = "create" | "edit-sketch" | "view-decision"

export interface EntryModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The entry to show. Omitted = create mode. Read once, at mount. */
  entry?: Entry
  /** Optional notify hook — fires with the new entry's id after a save. */
  onSaved?: (entryId: string) => void
}

const makeEmptyOption = (): Option => ({
  id: crypto.randomUUID(),
  text: "",
})

interface ValidationErrors {
  title?: string
  context?: string
  options?: string
}

/** The text fields that save on blur in edit mode. */
interface TextFields {
  title: string
  context: string
  rationale: string
}

const sectionLabel =
  "font-sans text-xs font-medium uppercase leading-4 tracking-[0.3px] text-text-secondary"

export function EntryModal({
  open,
  onOpenChange,
  entry,
  onSaved,
}: EntryModalProps) {
  const [mode, setMode] = useState<Mode>(() =>
    !entry
      ? "create"
      : entry.state === "decision"
        ? "view-decision"
        : "edit-sketch",
  )
  const [sealedAt, setSealedAt] = useState(entry?.sealedAt)
  // The last in-place switch, so only a live seal plays the set-in motion
  // and focus lands on what replaced the footer. Opening an entry is null.
  const [lastSwitch, setLastSwitch] = useState<"sealed" | "unsealed" | null>(
    null,
  )
  const [confirmingBreak, setConfirmingBreak] = useState(false)
  // Read out by the live region at the bottom of the popup.
  const [announcement, setAnnouncement] = useState("")
  const isLocked = mode === "view-decision"
  const headerLabel =
    mode === "create" ? "New Sketch" : isLocked ? "Decision" : "Sketch"

  const [title, setTitle] = useState(entry?.title ?? "")
  const [projectId, setProjectId] = useState<string | undefined>(
    entry?.projectId,
  )
  const [context, setContext] = useState(entry?.context ?? "")
  const [options, setOptions] = useState<Option[]>(
    () => entry?.options ?? [makeEmptyOption(), makeEmptyOption()],
  )
  const [choiceOptionId, setChoiceOptionId] = useState<string | undefined>(
    entry?.choiceOptionId,
  )
  const [rationale, setRationale] = useState(entry?.rationale ?? "")
  const [tags, setTags] = useState<string[]>(entry?.tags ?? [])
  const [tagDraft, setTagDraft] = useState("")
  const [errors, setErrors] = useState<ValidationErrors>({})
  const [saving, setSaving] = useState(false)

  // What's in storage right now, for edit mode: blur only writes what
  // actually changed, and a title cleared to nothing snaps back to this.
  const savedText = useRef<TextFields>({
    title: entry?.title ?? "",
    context: entry?.context ?? "",
    rationale: entry?.rationale ?? "",
  })
  const savedOptions = useRef<Option[]>(entry?.options ?? [])

  // Safety net for Base UI popups that never finish closing. It waits
  // for the 150ms fade/zoom-out first, so every close path (Escape, ×,
  // backdrop, the post-save close) still animates.
  const actionsRef = useRef<DialogPrimitive.Root.Actions | null>(null)
  useForceUnmountOnClose(open, actionsRef)

  // ─── Persistence (edit-sketch + view-decision) ───────────────────────────

  /**
   * Writes a patch to the stored entry. Create mode never calls it.
   * A failed write only logs for now; save-failure UI is Phase E.
   */
  const persist = (patch: Partial<Omit<Entry, "id" | "createdAt">>) => {
    if (!entry) return
    void updateEntry(entry.id, patch).catch((err: unknown) => {
      console.error("Couldn't save the entry", err)
    })
  }

  /** Saves one text field if it changed. Title can't be emptied. */
  const commitText = (field: keyof TextFields, value: string) => {
    if (mode !== "edit-sketch") return
    const trimmed = value.trim()
    if (field === "title" && !trimmed) {
      setTitle(savedText.current.title)
      return
    }
    if (trimmed === savedText.current[field]) return
    savedText.current = { ...savedText.current, [field]: trimmed }
    persist({ [field]: trimmed })
  }

  /** Saves option texts if any changed (on a row's blur, or on close). */
  const commitOptionTexts = (next: Option[] = options) => {
    if (mode !== "edit-sketch") return
    const changed =
      next.length !== savedOptions.current.length ||
      next.some((o, i) => o.text !== savedOptions.current[i]?.text)
    if (!changed) return
    savedOptions.current = next
    persist({ options: next })
  }

  /** Structured fields in edit mode: write the moment they change. */
  const saveOptions = (next: Option[], nextChoice: string | undefined) => {
    if (mode !== "edit-sketch") return
    savedOptions.current = next
    persist({ options: next, choiceOptionId: nextChoice })
  }

  const saveTags = (next: string[]) => {
    if (mode === "edit-sketch") persist({ tags: next })
  }

  // ─── Open / close ────────────────────────────────────────────────────────

  const handleOpenChange = (
    nextOpen: boolean,
    details?: DialogPrimitive.Root.ChangeEventDetails,
  ) => {
    // While Break the seal is asking, Escape backs out of the question
    // instead of closing the modal.
    if (!nextOpen && confirmingBreak && details?.reason === "escape-key") {
      details.cancel()
      setConfirmingBreak(false)
      return
    }
    if (!nextOpen) {
      if (mode === "edit-sketch") {
        // Escape can close without a blur, so save whatever is typed.
        commitText("title", title)
        commitText("context", context)
        commitText("rationale", rationale)
        commitOptionTexts()
      } else if (mode === "create") {
        // Closing unsaved discards the Sketch. A project made for it in
        // the combobox would be left empty, so it goes too.
        void pruneEmptyProjects()
      }
    }
    onOpenChange(nextOpen)
  }

  // ─── Lock-in and Break the seal ──────────────────────────────────────────

  // What a Lock-in would seal. The leaned option wins. With no lean, a
  // single filled option is the choice (Product Spec § Options & the
  // Lean pill).
  const filledOptions = options.filter((o) => o.text.trim())
  const sealChoice =
    filledOptions.find((o) => o.id === choiceOptionId) ??
    (filledOptions.length === 1 ? filledOptions[0] : undefined)
  // Sealing needs what creating a Sketch needs: a title, some context and
  // a choice (decided 2026-12-21). Until then the hold is disabled and the
  // hint names the first missing piece. It reads the fields as typed, not
  // as stored, so it updates before a blur saves them.
  const lockInHint = !title.trim()
    ? "Give it a title to lock it in."
    : !context.trim()
      ? "Add context to lock it in."
      : filledOptions.length === 0
        ? "Add an option to lock it in."
        : !sealChoice
          ? "Lean toward one option to lock it in."
          : undefined

  /**
   * Runs when a hold completes. Empty option rows are dropped here and
   * nowhere else (Product Spec § New Sketch). Any typed text that hasn't
   * blurred yet goes into the same write.
   */
  const handleSeal = async () => {
    if (!entry || mode !== "edit-sketch" || !sealChoice || lockInHint) return
    const now = Date.now()
    const nextText: TextFields = {
      title: title.trim() || savedText.current.title,
      context: context.trim(),
      rationale: rationale.trim(),
    }
    await updateEntry(entry.id, {
      ...nextText,
      options: filledOptions,
      choiceOptionId: sealChoice.id,
      choice: sealChoice.text.trim(),
      state: "decision",
      sealedAt: now,
    })
    savedText.current = nextText
    savedOptions.current = filledOptions
    setTitle(nextText.title)
    setContext(nextText.context)
    setRationale(nextText.rationale)
    setOptions(filledOptions)
    setChoiceOptionId(sealChoice.id)
    setSealedAt(now)
    setMode("view-decision")
    setLastSwitch("sealed")
    setAnnouncement(`Sealed. “${sealChoice.text.trim()}” is the decision.`)
  }

  /**
   * Turns the Decision back into a Sketch (decided 2026-12-21): `choice`
   * and `sealedAt` are cleared, the lean stays on the chosen option, so
   * re-sealing is one hold. Rows dropped at sealing don't come back.
   */
  const handleBreakSeal = async () => {
    if (!entry || mode !== "view-decision") return
    // Older sample Decisions may carry only `choice`; keep their lean too.
    const lean = chosenId
    try {
      await updateEntry(entry.id, {
        state: "sketch",
        choice: undefined,
        sealedAt: undefined,
        choiceOptionId: lean,
      })
    } catch (err) {
      console.error("Couldn't break the seal", err)
      return
    }
    savedOptions.current = options
    setChoiceOptionId(lean)
    setSealedAt(undefined)
    setConfirmingBreak(false)
    setMode("edit-sketch")
    setLastSwitch("unsealed")
    setAnnouncement("Seal broken. It's a Sketch again.")
  }

  // ─── Create mode: validate + save ────────────────────────────────────────

  const validate = (): ValidationErrors => {
    const next: ValidationErrors = {}
    if (!title.trim()) next.title = "Give your sketch a title."
    if (!context.trim())
      next.context = "What prompted this? A line or two is enough."
    if (!options.some((o) => o.text.trim()))
      next.options = "Add at least one option to weigh."
    return next
  }

  const handleSave = async () => {
    if (mode !== "create") return
    const nextErrors = validate()
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSaving(true)
    try {
      const created = await createEntry({
        title: title.trim(),
        context: context.trim(),
        options,
        choiceOptionId,
        rationale: rationale.trim(),
        state: "sketch",
        projectId,
        tags,
      })
      onSaved?.(created.id)
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  // Clear a validation error the moment its field becomes valid again.
  // Errors only appear after Save is clicked; never set from typing.
  const clearErrorIfValid = (
    field: keyof ValidationErrors,
    isValid: boolean,
  ) => {
    if (errors[field] && isValid) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  // ─── Field handlers ──────────────────────────────────────────────────────

  const handleProjectChange = (next: string | undefined) => {
    setProjectId(next)
    if (mode === "edit-sketch") persist({ projectId: next })
  }

  const handleAddOption = () => {
    const next = [...options, makeEmptyOption()]
    setOptions(next)
    saveOptions(next, choiceOptionId)
  }

  const handleRemoveOption = (id: string) => {
    const next = options.filter((o) => o.id !== id)
    // Removing the leaning option clears the lean, so choiceOptionId
    // never points at an id that no longer exists.
    const nextChoice = choiceOptionId === id ? undefined : choiceOptionId
    setOptions(next)
    setChoiceOptionId(nextChoice)
    clearErrorIfValid("options", next.some((o) => o.text.trim().length > 0))
    saveOptions(next, nextChoice)
  }

  // Single-lean across the list: leaning Option B auto-unleans Option A
  // because there's only one choiceOptionId slot.
  const handleLean = (id: string) => {
    setChoiceOptionId(id)
    saveOptions(options, id)
  }

  const handleUnlean = () => {
    setChoiceOptionId(undefined)
    saveOptions(options, undefined)
  }

  const handleOptionTextChange = (id: string, text: string) => {
    const next = options.map((o) => (o.id === id ? { ...o, text } : o))
    setOptions(next)
    clearErrorIfValid("options", next.some((o) => o.text.trim().length > 0))
  }

  const commitTag = () => {
    const trimmed = tagDraft.trim()
    setTagDraft("")
    if (!trimmed || tags.includes(trimmed)) return
    const next = [...tags, trimmed]
    setTags(next)
    saveTags(next)
  }

  const handleRemoveTag = (tag: string) => {
    const next = tags.filter((t) => t !== tag)
    setTags(next)
    saveTags(next)
  }

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
      commitTag()
    } else if (e.key === "Backspace" && !tagDraft && tags.length > 0) {
      handleRemoveTag(tags[tags.length - 1])
    }
  }

  // ⌘+Enter (Mac) / Ctrl+Enter (Windows/Linux) saves in create mode. On the
  // Popup so it only fires with focus inside; Base UI handles Escape.
  const handlePopupKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (mode === "create" && (e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault()
      void handleSave()
    }
  }

  // ─── Derived display values ──────────────────────────────────────────────

  // A Decision shows only the options that had text (empties are dropped at
  // Lock-in). The chosen one is choiceOptionId, or — for entries sealed
  // before that field existed — the option whose text matches `choice`.
  const visibleOptions = isLocked
    ? options.filter((o) => o.text.trim())
    : options
  const chosenId = isLocked
    ? (choiceOptionId ??
      options.find((o) => o.text.trim() === entry?.choice?.trim())?.id)
    : choiceOptionId

  const projectPill = (
    // `contents` keeps the fieldset out of the layout; it only carries
    // `disabled` down to the combobox trigger.
    <fieldset disabled={isLocked} className="contents">
      <ProjectCombobox value={projectId} onValueChange={handleProjectChange} />
    </fieldset>
  )

  // Text fields in edit mode get a soft sunken fill while focused
  // (Figma 1179:662). The negative margin keeps the text from shifting.
  const editableFieldFocus =
    mode === "edit-sketch"
      ? "-mx-1.5 -my-1 rounded-lg px-1.5 py-1 transition-colors focus:bg-bg-sunken"
      : ""

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={handleOpenChange}
      actionsRef={actionsRef}
      // New Sketch stores nothing before Save, so a stray backdrop click
      // would lose everything typed. × and Esc stay the ways out. Saved
      // entries still close on an outside click (decided 2026-12-21).
      disablePointerDismissal={mode === "create"}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop
          data-slot="dialog-overlay"
          className="fixed inset-0 z-40 bg-bg-backdrop backdrop-blur-xs transition-opacity duration-150 ease-out data-ending-style:opacity-0 data-starting-style:opacity-0"
        />
        <DialogPrimitive.Popup
          data-slot="dialog-content"
          onKeyDown={handlePopupKeyDown}
          // max-h caps the modal at the viewport (1rem margin top + bottom,
          // matching the horizontal max-w margin). Header and footer stay
          // pinned; the field stack between them scrolls.
          className="fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[555px] min-w-[476px] max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-3xl border border-border-default bg-bg-surface shadow-md outline-none transition-[opacity,scale] duration-150 ease-out data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:data-ending-style:scale-95 motion-safe:data-starting-style:scale-95"
        >
          {/* Header: icon + label (+ project pill on existing entries),
              timestamp, close. Create mode keeps the pill on the right. */}
          <div className="flex shrink-0 items-center justify-between gap-5 border-b border-border-divider px-6 pt-5 pb-5">
            <div className="flex min-w-0 items-center gap-4">
              <div className="flex items-center gap-2">
                <FeaturedIcons
                  type={isLocked ? "decision" : "sketch"}
                  size="sm"
                />
                <DialogPrimitive.Title className="font-sans text-base font-bold leading-6 text-text-headline">
                  {headerLabel}
                </DialogPrimitive.Title>
              </div>
              {mode === "create" ? null : projectPill}
            </div>
            <div className="flex shrink-0 items-center gap-5">
              {mode === "create" ? projectPill : null}
              {entry ? (
                <time
                  dateTime={new Date(entry.createdAt).toISOString()}
                  className="font-mono text-xs leading-4 text-text-secondary"
                >
                  {format(entry.createdAt, "MMM d, HH:mm")}
                </time>
              ) : null}
              <DialogPrimitive.Close
                // Container is 30px so the hover bg has 6px of padding on
                // each side of the 18px icon. Matches Figma 1825:3009.
                className="flex size-[30px] items-center justify-center rounded-md p-1.5 text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-headline focus-visible:shadow-focus focus-visible:outline-none"
                aria-label="Close"
              >
                <XIcon className="size-[18px]" strokeWidth={2} aria-hidden />
              </DialogPrimitive.Close>
            </div>
          </div>

          {/* Scrollable body: title → tags. min-h-0 lets it shrink below
              its content height inside the flex column. */}
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain">
            {/* Title (editorial weight) */}
            <div className="border-b border-border-divider px-6 pt-4 pb-4">
              {isLocked ? (
                <p className="font-display text-xl font-bold leading-7 text-text-headline">
                  {title}
                </p>
              ) : (
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value)
                    clearErrorIfValid("title", e.target.value.trim().length > 0)
                  }}
                  onBlur={() => commitText("title", title)}
                  placeholder="What are you working through?"
                  aria-label="Title"
                  className="w-full bg-transparent font-display text-xl font-bold leading-7 text-text-headline outline-none placeholder:text-text-muted"
                  autoFocus={mode === "create"}
                  aria-invalid={errors.title ? "true" : undefined}
                />
              )}
              {errors.title ? (
                <p className="mt-1 text-xs text-text-danger" role="alert">
                  {errors.title}
                </p>
              ) : null}
            </div>

            {/* Context */}
            <div className="flex flex-col gap-2 border-b border-border-divider px-6 pt-4 pb-4">
              <label htmlFor="entry-context" className={sectionLabel}>
                Context
              </label>
              {isLocked ? (
                <p
                  id="entry-context"
                  className="whitespace-pre-line text-sm leading-5 text-text-paragraph"
                >
                  {context}
                </p>
              ) : (
                <textarea
                  id="entry-context"
                  value={context}
                  onChange={(e) => {
                    setContext(e.target.value)
                    clearErrorIfValid(
                      "context",
                      e.target.value.trim().length > 0,
                    )
                  }}
                  onBlur={() => commitText("context", context)}
                  placeholder="What prompted this? What's the constraint?"
                  // Grows with its text: at least 3 lines, up to 12, then it
                  // scrolls. The modal body scrolls past the window height.
                  className={cn(
                    "field-sizing-content min-h-15 max-h-60 resize-none bg-transparent font-sans text-sm leading-5 text-text-paragraph outline-none placeholder:text-text-muted",
                    editableFieldFocus,
                  )}
                  aria-invalid={errors.context ? "true" : undefined}
                />
              )}
              {errors.context ? (
                <p className="text-xs text-text-danger" role="alert">
                  {errors.context}
                </p>
              ) : null}
            </div>

            {/* Options you're weighing (Lean pill, not radio) */}
            <div className="flex flex-col gap-2.5 border-b border-border-divider px-6 pt-4 pb-4">
              <span className={sectionLabel}>Options you&rsquo;re weighing</span>
              <div className="flex flex-col gap-1">
                {visibleOptions.map((option, index) => (
                  <OptionRow
                    key={option.id}
                    option={option}
                    index={index}
                    isLeaning={chosenId === option.id}
                    sealed={isLocked}
                    onTextChange={handleOptionTextChange}
                    onTextCommit={() => commitOptionTexts()}
                    onLean={handleLean}
                    onUnlean={handleUnlean}
                    onRemove={handleRemoveOption}
                  />
                ))}
              </div>
              {isLocked ? null : (
                <Button
                  variant="ghost"
                  onClick={handleAddOption}
                  className="self-start rounded-xl px-4 py-1.5"
                >
                  <Plus className="size-[18px]" strokeWidth={2} aria-hidden />
                  Add option
                </Button>
              )}
              {errors.options ? (
                <p className="text-xs text-text-danger" role="alert">
                  {errors.options}
                </p>
              ) : null}
            </div>

            {/* Rationale */}
            <div className="flex flex-col gap-2 border-b border-border-divider px-6 pt-4 pb-4">
              <label htmlFor="entry-rationale" className={sectionLabel}>
                Rationale
              </label>
              {isLocked ? (
                <p
                  id="entry-rationale"
                  className="whitespace-pre-line text-sm leading-5 text-text-strong"
                >
                  {rationale}
                </p>
              ) : (
                <textarea
                  id="entry-rationale"
                  value={rationale}
                  onChange={(e) => setRationale(e.target.value)}
                  onBlur={() => commitText("rationale", rationale)}
                  placeholder="The reasoning you'd want to remember later..."
                  className={cn(
                    "field-sizing-content min-h-15 max-h-60 resize-none bg-transparent font-sans text-sm leading-5 text-text-strong outline-none placeholder:text-text-muted",
                    editableFieldFocus,
                  )}
                />
              )}
            </div>

            {/* Tags: editable on a Sketch, plain chips on a Decision
                (Figma 2003:2746). No border-b: the footer's border-t
                draws this divider, so it stays put while the body scrolls. */}
            <div className="flex flex-col gap-2 px-6 pt-4 pb-4">
              <span className={sectionLabel}>Tags</span>
              {isLocked ? (
                tags.length > 0 ? (
                  <ul className="flex flex-wrap items-center gap-2" aria-label="Tags">
                    {tags.map((tag) => (
                      <li
                        key={tag}
                        className="rounded-full bg-bg-sunken px-2 py-1 text-xs font-medium leading-4 text-text-strong"
                      >
                        {tag}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm leading-5 text-text-muted">No tags</p>
                )
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      // Figma Tag component (1823:2968): px-2 py-1, text-xs,
                      // gap-1. Hover swaps the border to border-highlight.
                      className="inline-flex items-center gap-1 rounded-full border border-border-default bg-bg-sunken px-2 py-1 text-xs leading-4 text-text-strong transition-colors hover:border-border-highlight"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        className="text-text-secondary transition-colors hover:text-text-headline focus-visible:shadow-focus focus-visible:outline-none"
                        aria-label={`Remove tag ${tag}`}
                      >
                        <XIcon className="size-3" strokeWidth={2} aria-hidden />
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={handleTagKeyDown}
                    onBlur={commitTag}
                    placeholder="Type a tag, press Enter"
                    aria-label="Add a tag"
                    className="min-w-[140px] flex-1 bg-transparent font-sans text-sm leading-5 text-text-paragraph outline-none placeholder:text-text-muted"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Footer, one per mode */}
          {mode === "create" ? (
            <div className="flex shrink-0 items-center justify-end border-t border-border-divider px-6 py-3.5">
              <Button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving}
                className="rounded-xl px-4 py-1.5"
              >
                Save Sketch
              </Button>
            </div>
          ) : mode === "edit-sketch" ? (
            <LockInBar
              hint={lockInHint}
              onSeal={handleSeal}
              focusOnMount={lastSwitch === "unsealed"}
            />
          ) : (
            <SealedRecord
              sealedAt={sealedAt ?? entry?.createdAt ?? 0}
              justSealed={lastSwitch === "sealed"}
              confirming={confirmingBreak}
              onAskBreak={() => setConfirmingBreak(true)}
              onCancelBreak={() => setConfirmingBreak(false)}
              onConfirmBreak={() => void handleBreakSeal()}
            />
          )}

          {/* Says what a seal or a broken seal did, for screen readers. */}
          <p role="status" aria-live="polite" className="sr-only">
            {announcement}
          </p>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

// ─── Lock-in bar ──────────────────────────────────────────────────────────

/** The wait before wax starts creeping (Figma 1222:481, Press). */
const WAX_WAIT_MS = 160
/** How long the wax takes to fill the bar (Figma 1222:481, Melt). */
const WAX_CREEP_MS = 1400
/** The whole hold: release any earlier and nothing seals. */
const HOLD_MS = WAX_WAIT_MS + WAX_CREEP_MS

type HoldPhase = "idle" | "holding" | "sealing"

interface LockInBarProps {
  /** Why the bar can't seal yet. Set = disabled, shown under the bar. */
  hint?: string
  /** Runs when a hold completes. A throw resets the bar. */
  onSeal: () => Promise<void>
  /** Focus the bar on mount (after Break the seal brought it back). */
  focusOnMount: boolean
}

/**
 * The Lock-in bar on a Sketch: Figma 1201:432 for layout, 1222:481 for the
 * ceremony.
 *
 * - **Rest:** a physical key on a hard 3px under-shadow. A matte wax dot
 *   (flat fill, 1.2px inset rim) and a HOLD pill.
 * - **Press (0–120ms, ease-out):** the key sinks 4px, the under-shadow
 *   flips to an inset, the dot squashes and the label reads "Setting the
 *   wax…".
 * - **Melt:** after a 160ms beat, wax creeps left to right over 1.4s with
 *   a rounded leading edge while the dot swells and softens.
 * - **Release early:** the wax snaps back in ~180ms. No penalty, no shake.
 *
 * Pointer, Space and Enter all hold. Key repeats are ignored, so holding
 * a key down doesn't restart anything. Reduced motion keeps the wax fill
 * (it's the progress) and drops the sink, squash and swell.
 */
function LockInBar({ hint, onSeal, focusOnMount }: LockInBarProps) {
  const [phase, setPhase] = useState<HoldPhase>("idle")
  const timerRef = useRef<number | null>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const disabled = Boolean(hint)
  const pressed = phase !== "idle"

  // One frame late: the "Break it" button that had focus was just removed,
  // and Base UI parks focus on the popup first. This lands after that.
  useEffect(() => {
    if (!focusOnMount) return
    const frame = requestAnimationFrame(() => buttonRef.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [focusOnMount])

  // A pending hold never outlives the bar.
  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    },
    [],
  )

  const startHold = () => {
    if (disabled || phase !== "idle") return
    setPhase("holding")
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      setPhase("sealing")
      onSeal().catch((err: unknown) => {
        console.error("Couldn't seal the entry", err)
        setPhase("idle")
      })
    }, HOLD_MS)
  }

  const releaseHold = () => {
    // Once sealing has started, letting go changes nothing.
    if (phase !== "holding") return
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    timerRef.current = null
    setPhase("idle")
  }

  const isHoldKey = (key: string) => key === " " || key === "Enter"

  return (
    <div className="shrink-0 border-t border-border-divider px-6 py-4">
      <button
        ref={buttonRef}
        type="button"
        aria-disabled={disabled || undefined}
        aria-describedby="lock-in-help"
        data-pressed={pressed || undefined}
        data-disabled={disabled || undefined}
        onPointerDown={(e) => {
          if (e.button === 0) startHold()
        }}
        onPointerUp={releaseHold}
        onPointerLeave={releaseHold}
        onPointerCancel={releaseHold}
        onBlur={releaseHold}
        onKeyDown={(e) => {
          if (!isHoldKey(e.key)) return
          // No native click (Enter fires one on keydown) and no scroll.
          e.preventDefault()
          if (!e.repeat) startHold()
        }}
        onKeyUp={(e) => {
          if (!isHoldKey(e.key)) return
          e.preventDefault()
          releaseHold()
        }}
        // A long press on touch would open the context menu.
        onContextMenu={(e) => e.preventDefault()}
        className={cn(
          "group relative flex h-9 w-full touch-none items-center justify-center gap-3 overflow-hidden rounded-xl bg-action-primary px-4 py-1.5 text-sm font-medium text-text-on-action select-none outline-none",
          // Rest: a key on a hard 3px under-shadow (mulberry/800, the
          // wax tone). Focus adds the standard ring on top of it.
          "shadow-[0_3px_0_var(--color-mulberry-800)] focus-visible:shadow-[0_3px_0_var(--color-mulberry-800),var(--shadow-focus)]",
          "transition-[translate,box-shadow,background-color] duration-120 ease-out",
          "not-data-disabled:hover:bg-action-primary-hover",
          // Press: sinks 4px onto its shadow, which goes away.
          "data-pressed:bg-action-primary-hover data-pressed:shadow-none data-pressed:focus-visible:shadow-focus motion-safe:data-pressed:translate-y-1",
          // Disabled: 75% of Default (Component_Conventions § Disabled).
          "data-disabled:cursor-default data-disabled:opacity-75",
        )}
      >
        {/* The wax. Translated rather than scaled, so its leading edge
            keeps a true rounded-xl curve. Creeps linear after the 160ms
            beat; snaps back ease-out on release. */}
        <span
          aria-hidden
          className="absolute inset-0 -translate-x-full rounded-xl bg-bg-wax transition-transform duration-180 ease-out group-data-pressed:translate-x-0 group-data-pressed:delay-160 group-data-pressed:duration-1400 group-data-pressed:ease-linear"
        />
        {/* Matte wax dot: flat fill and a 1.2px inset rim, no gradient. */}
        <span
          aria-hidden
          className="relative size-[18px] shrink-0 rounded-full bg-bg-wax shadow-[inset_0_0_0_1.2px_var(--color-border-wax)] motion-safe:group-data-pressed:animate-[wax-dot-hold_1560ms_forwards]"
        />
        <span className="relative">
          {pressed ? "Setting the wax…" : "Lock in as decision"}
        </span>
        <span
          aria-hidden
          className="relative flex h-6 items-center rounded-full border border-border-on-primary-subtle px-2.5 text-xs font-medium uppercase leading-4 tracking-[0.3px] text-text-on-primary-subtle"
        >
          Hold
        </span>
        {/* The pressed key's inset shadow, drawn over the wax. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 shadow-[inset_0_3px_6px_color-mix(in_srgb,var(--color-mulberry-950)_45%,transparent)] transition-opacity duration-120 ease-out group-data-pressed:opacity-100"
        />
      </button>
      {hint ? (
        <p
          id="lock-in-help"
          className="mt-2.5 text-center text-xs leading-4 text-text-secondary"
        >
          {hint}
        </p>
      ) : (
        <p id="lock-in-help" className="sr-only">
          Press and hold, or hold Space or Enter, for about two seconds.
        </p>
      )}
    </div>
  )
}

// ─── Sealed record ────────────────────────────────────────────────────────

interface SealedRecordProps {
  sealedAt: number
  /** True right after a live seal: the seal sets and the record rises. */
  justSealed: boolean
  /** Break the seal is asking for a yes. */
  confirming: boolean
  onAskBreak: () => void
  onCancelBreak: () => void
  onConfirmBreak: () => void
}

/**
 * The sealed record on a Decision (Figma 2003:2756): a 44px matte wax disc
 * with the Reckon "R", two static flecks, "Sealed" and the seal's date.
 *
 * Right after a live seal (Figma 1222:481, At rest sealed): the seal sets
 * with a 340ms scale(.9→1) and fade, no punch or bounce. 160ms later the
 * record rises 4px and fades in. Reduced motion keeps only the fades.
 *
 * Break the seal asks inline first (decided 2026-12-21): the footer swaps
 * to one line and two buttons. Esc backs out (handled in EntryModal).
 */
function SealedRecord({
  sealedAt,
  justSealed,
  confirming,
  onAskBreak,
  onCancelBreak,
  onConfirmBreak,
}: SealedRecordProps) {
  const recordRef = useRef<HTMLDivElement>(null)
  const breakRef = useRef<HTMLButtonElement>(null)
  const keepRef = useRef<HTMLButtonElement>(null)
  const askedRef = useRef(false)

  // After a seal the bar is gone, so focus lands on the record. That also
  // keeps a still-held Space or Enter from pressing anything new.
  useEffect(() => {
    if (justSealed) recordRef.current?.focus()
  }, [justSealed])

  // Asking puts focus on the safe answer; backing out returns it to
  // Break the seal.
  useEffect(() => {
    if (confirming) {
      askedRef.current = true
      keepRef.current?.focus()
    } else if (askedRef.current) {
      breakRef.current?.focus()
    }
  }, [confirming])

  if (confirming) {
    return (
      <div className="flex shrink-0 items-center justify-between gap-6 border-t border-border-divider px-6 py-5">
        <p className="min-h-12 content-center text-sm leading-5 text-text-strong">
          This goes back to a Sketch. The seal date won&rsquo;t come back.
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            ref={keepRef}
            type="button"
            variant="ghost"
            onClick={onCancelBreak}
            className="rounded-xl px-4 py-1.5"
          >
            Keep it sealed
          </Button>
          <Button
            type="button"
            onClick={onConfirmBreak}
            className="rounded-xl px-4 py-1.5"
          >
            Break it
          </Button>
        </div>
      </div>
    )
  }

  const setIn = justSealed
    ? "animate-in fade-in-0 duration-340 ease-out motion-safe:zoom-in-90"
    : ""
  const riseIn = justSealed
    ? "animate-in fade-in-0 duration-340 ease-out delay-160 fill-mode-both motion-safe:slide-in-from-bottom-1"
    : ""

  return (
    <div className="flex shrink-0 items-center justify-between gap-6 border-t border-border-divider px-6 py-5">
      <div
        ref={recordRef}
        tabIndex={-1}
        className="flex items-center gap-6 outline-none"
      >
        {/* 1px hard shadow: it sits on the page, never floats above it. */}
        <div
          aria-hidden
          className={cn(
            "relative flex size-11 shrink-0 items-center justify-center rounded-full border border-border-wax bg-mulberry-700 shadow-[0_1px_0_var(--color-border-wax)]",
            setIn,
          )}
        >
          <span className="absolute inset-1 rounded-full bg-bg-wax" />
          <span className="relative font-display text-lg font-bold leading-4 text-text-on-action">
            R
          </span>
          <span className="absolute top-1.5 -left-[11px] size-[5px] rounded-full bg-mulberry-700" />
          <span className="absolute -right-[9px] bottom-[9px] size-1 rounded-full bg-mulberry-700" />
        </div>
        <div className={cn("flex flex-col gap-1", riseIn)}>
          <p className="font-display text-xl font-bold leading-7 text-text-headline">
            Sealed
          </p>
          <p className="flex items-center gap-2 text-xs leading-4 text-text-secondary">
            <time
              dateTime={new Date(sealedAt).toISOString()}
              className="font-mono"
            >
              {format(sealedAt, "MMM d, yyyy")}
            </time>
            <span aria-hidden>·</span>
            <span className="font-mono">{format(sealedAt, "HH:mm")}</span>
          </p>
        </div>
      </div>
      <Button
        ref={breakRef}
        type="button"
        variant="ghost"
        onClick={onAskBreak}
        className={cn("rounded-xl px-4 py-1.5", riseIn)}
      >
        Break the seal
      </Button>
    </div>
  )
}
