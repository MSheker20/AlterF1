import type { ReactNode } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import type { ChampionshipMode, ScoringSystem, SeasonSummary, SystemId } from '../../api/types'
import { systemLabel } from '../../i18n/system'
import { BUILTIN_SYSTEM_IDS, isKnownSystemId } from '../../lib/scenario'
import { InlineSelect } from './InlineSelect'

interface SeasonHeadlineProps {
  mode: ChampionshipMode
  year: number
  seasons: readonly SeasonSummary[]
  systems: readonly ScoringSystem[]
  selectedSystem: string
  realSystem: string | null
  raceCount: number | null
  disabled?: boolean
  onYearChange: (year: number) => void
  onSystemChange: (system: SystemId) => void
  /** Championship switch and scenario button, shown beside the eyebrow line. */
  actions?: ReactNode
}

/**
 * The season page title is its own control (PLAN.md §6, Dilim 8): "The [2008] season, under
 * [1991] rules". The year and the points system are selects set inside the sentence.
 */
export function SeasonHeadline({
  mode,
  year,
  seasons,
  systems,
  selectedSystem,
  realSystem,
  raceCount,
  disabled = false,
  onYearChange,
  onSystemChange,
  actions,
}: SeasonHeadlineProps) {
  const { t } = useTranslation()

  const years = [...seasons].reverse().map((s) => s.year)
  if (!years.includes(year)) {
    years.unshift(year)
  }
  const builtinIds = systems.length > 0 ? systems.map((s) => s.id) : BUILTIN_SYSTEM_IDS
  const systemIds: SystemId[] = [...builtinIds, 'custom']

  const yearSelect = (
    <InlineSelect
      label={t('controls.seasonLabel')}
      value={String(year)}
      display={String(year)}
      disabled={disabled}
      onChange={(value) => {
        const next = Number.parseInt(value, 10)
        if (Number.isInteger(next) && next !== year) {
          onYearChange(next)
        }
      }}
    >
      {years.map((y) => (
        <option key={y} value={String(y)}>
          {y}
        </option>
      ))}
    </InlineSelect>
  )

  const systemSelect = (
    <InlineSelect
      label={t('controls.scoringSystemLabel')}
      value={selectedSystem}
      display={systemLabel(t, selectedSystem)}
      disabled={disabled}
      onChange={(value) => {
        if (value !== selectedSystem && (value === 'custom' || isKnownSystemId(value))) {
          onSystemChange(value as SystemId)
        }
      }}
    >
      {systemIds.map((id) => (
        <option key={id} value={id}>
          {systemLabel(t, id)}
        </option>
      ))}
    </InlineSelect>
  )

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <p className="eyebrow m-0 flex flex-wrap items-center gap-x-3 gap-y-1">
          {raceCount !== null && <span>{t('headline.eyebrow', { count: raceCount })}</span>}
          {realSystem !== null && (
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="h-1.5 w-1.5 bg-accent" />
              {t('headline.realSystemNote', { system: systemLabel(t, realSystem) })}
            </span>
          )}
        </p>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <h1 className="m-0 text-[clamp(2rem,6vw,4.25rem)] leading-[1.02] font-bold tracking-[-0.04em] text-balance text-text">
        <Trans
          i18nKey={mode === 'constructors' ? 'headline.titleConstructors' : 'headline.title'}
          components={{ year: yearSelect, system: systemSelect, br: <br /> }}
        />
      </h1>
    </div>
  )
}
