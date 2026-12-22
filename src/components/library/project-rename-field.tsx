import { useEffect, useId, useRef, useState } from "react"
import { cn } from "cn"

/**
 * The project name as a text field (Figma 1346:2575). Enter or clicking
 * away saves, Esc puts the old name back.
 *
 * - Empty snaps back to the old name, like the entry title does.
 * - A name another project already has is refused, ignoring case (the
 *   project picker uses the same rule). The field stays open and says so.
 *
 * The field is 8px taller than the heading it replaces; the negative
 * margin absorbs that, so the cards below don't jump.
 */

export interface ProjectRenameFieldProps {
  name: string
  /** Every other project's name, for the duplicate check. */
  otherNames: string[]
  /** `viaKeyboard` is true for Enter, so focus can go back to "···". */
  onSave: (name: string, viaKeyboard: boolean) => void
  onCancel: (viaKeyboard: boolean) => void
}

export function ProjectRenameField({
  name,
  otherNames,
  onSave,
  onCancel,
}: ProjectRenameFieldProps) {
  const [value, setValue] = useState(name)
  const [takenName, setTakenName] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  // Closing the field can fire one more blur; this makes it a no-op.
  const doneRef = useRef(false)
  const errorId = useId()

  // One frame late: the menu that opened this is still closing, and it
  // would otherwise take focus back.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus()
      inputRef.current?.select()
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  const commit = (viaKeyboard: boolean) => {
    if (doneRef.current) return
    const next = value.trim()
    if (!next || next === name) {
      doneRef.current = true
      onCancel(viaKeyboard)
      return
    }
    const taken = otherNames.find(
      (other) => other.trim().toLowerCase() === next.toLowerCase(),
    )
    if (taken) {
      setTakenName(taken)
      return
    }
    doneRef.current = true
    onSave(next, viaKeyboard)
  }

  return (
    <>
      <input
        ref={inputRef}
        value={value}
        aria-label="Project name"
        aria-invalid={takenName !== null || undefined}
        aria-describedby={takenName !== null ? errorId : undefined}
        onChange={(e) => {
          setValue(e.target.value)
          setTakenName(null)
        }}
        onBlur={() => commit(false)}
        onKeyDown={(e) => {
          // Enter also confirms an IME suggestion; leave that alone.
          if (e.nativeEvent.isComposing) return
          if (e.key === "Enter") {
            e.preventDefault()
            commit(true)
          } else if (e.key === "Escape") {
            e.preventDefault()
            e.stopPropagation()
            doneRef.current = true
            onCancel(true)
          }
        }}
        className={cn(
          "-my-1 h-8 w-46 min-w-46 max-w-90 field-sizing-content rounded-lg border border-border-focus bg-bg-surface px-3 text-sm leading-5 text-text-strong outline-none focus:shadow-focus",
          "supports-[field-sizing:content]:w-auto",
          "aria-invalid:border-status-danger",
        )}
      />
      {takenName !== null ? (
        <p
          id={errorId}
          role="alert"
          className="order-last ml-1 text-xs leading-4 text-text-danger"
        >
          There&rsquo;s already a project called &ldquo;{takenName}&rdquo;.
        </p>
      ) : null}
    </>
  )
}
