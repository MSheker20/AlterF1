import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import type { RaceSummary } from '../../api/types'
import { useLocalizedPath } from '../../i18n/useLocalizedPath'
import { CircuitMap } from '../circuits/CircuitMap'

interface RaceResultsGridProps {
  races: readonly RaceSummary[]
  results: readonly string[]
  variant?: 'table' | 'chips'
  onNavigate?: () => void
}

function raceResultAria(
  t: TFunction,
  round: number,
  code: string,
  result: string,
  skipped: boolean,
): string {
  if (skipped) {
    return t('detail.raceResultSkippedAria', { round, code })
  }
  return t('detail.raceResultAria', {
    round,
    code,
    result: result === '' ? t('detail.didNotTakePart') : result,
  })
}

type ResultTone = 'win' | 'podium' | 'points' | 'other' | 'empty'

function classifyResult(result: string): ResultTone {
  if (result === '') {
    return 'empty'
  }
  if (result === '1') {
    return 'win'
  }
  if (result === '2' || result === '3') {
    return 'podium'
  }
  if (/^\d+$/.test(result)) {
    const position = Number.parseInt(result, 10)
    if (position >= 4 && position <= 10) {
      return 'points'
    }
  }
  return 'other'
}

const TONE_CELL_CLASSES: Record<ResultTone, string> = {
  win: 'bg-gold/16 border-gold/55 text-gold font-semibold',
  podium: 'bg-silver/12 border-silver/40 text-silver font-semibold',
  points: 'bg-surface-2 border-border-strong text-text font-semibold',
  other: 'bg-surface border-border text-muted font-medium',
  empty: 'bg-transparent border-dashed border-border-soft text-muted/40 font-normal',
}

const TONE_GP_CLASSES: Record<ResultTone, string> = {
  win: 'text-gold/85',
  podium: 'text-silver/85',
  points: 'text-muted',
  other: 'text-muted',
  empty: 'text-muted/50',
}

const SKIPPED_CELL_CLASS =
  'bg-bg/40 border-dashed border-border text-muted/60 font-normal opacity-45 line-through'

export function RaceResultsGrid({
  races,
  results,
  variant = 'table',
  onNavigate,
}: RaceResultsGridProps) {
  const { t } = useTranslation()
  const { to } = useLocalizedPath()

  if (races.length === 0) {
    return null
  }

  if (variant === 'chips') {
    return (
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
        {races.map((race, index) => {
          const result = results[index] ?? ''
          const tone = classifyResult(result)
          const cellClass = race.skipped ? SKIPPED_CELL_CLASS : TONE_CELL_CLASSES[tone]
          const gpClass = race.skipped ? 'text-muted/60' : TONE_GP_CLASSES[tone]
          const title = race.skipped
            ? `${race.round}. ${race.code} (${race.date}) — ${t('detail.raceSkippedSuffix')}`
            : `${race.round}. ${race.code} (${race.date})`

          const content = (
            <>
              <span
                aria-hidden="true"
                className={`num inline-flex items-center gap-1 text-[10px] font-medium uppercase leading-none tracking-[0.08em] ${gpClass}`}
              >
                <CircuitMap
                  layoutId={race.circuitLayoutId}
                  size={14}
                  className="h-3.5 w-3.5 opacity-80"
                />
                <span>{race.code}</span>
              </span>
              <span aria-hidden="true" className="num text-[13px] leading-tight">
                {result === '' ? '—' : result}
              </span>
              <span className="sr-only">
                {raceResultAria(t, race.round, race.code, result, race.skipped)}
              </span>
            </>
          )

          if (race.circuitId) {
            return (
              <Link
                key={race.round}
                to={to(`/circuit/${race.circuitId}`)}
                title={title}
                onClick={onNavigate}
                className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-md border px-1 py-1.5 no-underline transition-colors hover:border-border-strong hover:bg-surface-2 ${cellClass}`}
              >
                {content}
              </Link>
            )
          }

          return (
            <div
              key={race.round}
              title={title}
              className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-md border px-1 py-1.5 ${cellClass}`}
            >
              {content}
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div className="overflow-x-auto pb-0.5">
      <table
        aria-label={t('detail.raceTableAria')}
        className="w-max min-w-full border-separate border-spacing-0 text-center"
      >
        <thead>
          <tr>
            {races.map((race) => (
              <th
                key={race.round}
                scope="col"
                title={
                  race.skipped
                    ? `${race.round}. ${race.code} (${race.date}) — ${t('detail.raceSkippedSuffix')}`
                    : `${race.round}. ${race.code} (${race.date})`
                }
                className={`eyebrow min-w-[38px] border-b border-border px-1 py-1.5 ${
                  race.skipped ? 'opacity-45 line-through' : ''
                }`}
              >
                {race.circuitId ? (
                  <Link
                    to={to(`/circuit/${race.circuitId}`)}
                    onClick={onNavigate}
                    className="inline-flex flex-col items-center gap-0.5 text-muted no-underline transition-colors hover:text-text hover:underline"
                  >
                    <CircuitMap
                      layoutId={race.circuitLayoutId}
                      size={16}
                      className="h-4 w-4 opacity-75"
                    />
                    <span>{race.code}</span>
                  </Link>
                ) : (
                  <span className="inline-flex flex-col items-center gap-0.5">
                    <CircuitMap
                      layoutId={race.circuitLayoutId}
                      size={16}
                      className="h-4 w-4 opacity-75"
                    />
                    <span>{race.code}</span>
                  </span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {races.map((race, index) => {
              const result = results[index] ?? ''
              const tone = classifyResult(result)
              const cellClass = race.skipped ? SKIPPED_CELL_CLASS : TONE_CELL_CLASSES[tone]

              return (
                <td key={race.round} className="px-[3px] py-2">
                  <span
                    aria-hidden="true"
                    className={`num inline-flex h-6 w-8 items-center justify-center rounded-md border text-[11px] ${cellClass}`}
                  >
                    {result === '' ? '—' : result}
                  </span>
                  <span className="sr-only">
                    {raceResultAria(t, race.round, race.code, result, race.skipped)}
                  </span>
                </td>
              )
            })}
          </tr>
        </tbody>
      </table>
    </div>
  )
}
