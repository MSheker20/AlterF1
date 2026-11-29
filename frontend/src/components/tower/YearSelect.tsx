import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import type { SeasonSummary } from '../../api/types'

interface YearSelectProps {
  seasons: readonly SeasonSummary[]
  selectedYear: number | null
  onChange: (year: number) => void
  disabled?: boolean
  /** "primary" is the large accent call-to-action used on the home page. */
  variant?: 'default' | 'primary'
}

export function YearSelect({
  seasons,
  selectedYear,
  onChange,
  disabled = false,
  variant = 'default',
}: YearSelectProps) {
  const { t } = useTranslation()
  const selectId = useId()

  const orderedYears = [...seasons].reverse().map((s) => s.year)
  const years =
    selectedYear === null || orderedYears.includes(selectedYear)
      ? orderedYears
      : [selectedYear, ...orderedYears]

  return (
    <div className="relative inline-flex items-center">
      <label htmlFor={selectId} className="sr-only">
        {t('controls.seasonLabel')}
      </label>
      <select
        id={selectId}
        aria-label={t('controls.seasonLabel')}
        value={selectedYear !== null ? String(selectedYear) : ''}
        disabled={disabled}
        onChange={(event) => {
          const next = Number.parseInt(event.target.value, 10)
          if (Number.isInteger(next) && next !== selectedYear) {
            onChange(next)
          }
        }}
        className={`cursor-pointer appearance-none border font-semibold tabular-nums transition-[background-color,border-color,transform] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 ${
          variant === 'primary'
            ? 'h-12 border-accent bg-accent pl-5 pr-11 text-[15px] text-bg hover:bg-accent-text'
            : 'h-9 border-border bg-surface pl-3 pr-8 text-sm text-text hover:border-border-strong'
        }`}
      >
        {selectedYear === null && (
          <option value="" disabled className="bg-surface text-muted">
            {t('controls.chooseSeasonPlaceholder')}
          </option>
        )}
        {years.map((year) => (
          <option key={year} value={String(year)} className="bg-surface text-text">
            {year}
          </option>
        ))}
      </select>
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        fill="none"
        className={`pointer-events-none absolute h-3.5 w-3.5 ${
          variant === 'primary' ? 'right-4 text-bg' : 'right-2.5 text-muted'
        }`}
      >
        <path
          d="M4 6.25L8 10.25L12 6.25"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}
