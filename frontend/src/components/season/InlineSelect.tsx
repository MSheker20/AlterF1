import type { ReactNode } from 'react'

interface InlineSelectProps {
  label: string
  value: string
  /** Text of the chosen option; sizes the control to exactly that word in every browser. */
  display: string
  onChange: (value: string) => void
  disabled?: boolean
  children: ReactNode
}

/**
 * A native select that reads as a word inside a headline ("The [2008] season…"): same font and
 * size as the heading, an accent underline, and only as wide as the chosen option (an invisible
 * copy of that word shares the grid cell and sets the width). Native, so keyboard and
 * screen-reader behaviour come for free.
 */
export function InlineSelect({ label, value, display, onChange, disabled = false, children }: InlineSelectProps) {
  return (
    <span className="relative inline-grid">
      <span
        aria-hidden="true"
        className="invisible col-start-1 row-start-1 border-b-[3px] border-transparent pr-[0.62em] whitespace-pre"
      >
        {display}
      </span>
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="inline-select col-start-1 row-start-1 w-0 min-w-full cursor-pointer appearance-none border-0 border-b-[3px] border-accent bg-transparent p-0 pr-[0.62em] font-[inherit] text-[length:inherit] leading-[inherit] tracking-[inherit] text-text transition-colors hover:border-text focus-visible:border-text disabled:cursor-not-allowed disabled:opacity-60"
      >
        {children}
      </select>
      <svg
        aria-hidden="true"
        viewBox="0 0 10 6"
        className="pointer-events-none absolute right-0 bottom-[0.32em] h-[0.18em] w-[0.36em] text-muted"
      >
        <path d="M0 0H10L5 6Z" fill="currentColor" />
      </svg>
    </span>
  )
}
