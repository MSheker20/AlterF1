import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import type { EntrantSummary, RaceSummary, StandingRow } from '../../api/types'
import { systemContext, systemLabel } from '../../i18n/system'
import { useLocalizedPath } from '../../i18n/useLocalizedPath'
import { isDriverStanding, selectTeamDrivers } from '../../lib/championship'
import type { StandingEntry } from '../../lib/championship'
import { deltaLabel, fallbackDriverCode, formatPoints } from '../../lib/format'
import { teamColor } from '../../lib/teamColors'
import { RaceResultsGrid } from './RaceResultsGrid'

interface TowerRowProps<T extends StandingEntry = StandingRow> {
  row: T
  races: readonly RaceSummary[]
  entrants?: readonly EntrantSummary[]
  hasMultipleEnginesForChassis?: boolean
  season: number
  systemId: string
  isDesktop: boolean
  isExpanded: boolean
  isSelected: boolean
  flashDirection: 'up' | 'down' | null
  hideDelta?: boolean
  onSelect: (row: T, triggerEl: HTMLButtonElement) => void
}

const ROW_EASE = [0.2, 0.8, 0.2, 1] as const
const ROW_TRANSITION = {
  layout: { duration: 0.6, ease: ROW_EASE },
}

export function TowerRow<T extends StandingEntry = StandingRow>({
  row,
  races,
  entrants = [],
  hasMultipleEnginesForChassis = false,
  season,
  systemId,
  isDesktop,
  isExpanded,
  isSelected,
  flashDirection,
  hideDelta = false,
  onSelect,
}: TowerRowProps<T>) {
  const { t } = useTranslation()
  const { to } = useLocalizedPath()
  const isDriver = isDriverStanding(row)
  const color = teamColor(row.constructorId)
  const delta = deltaLabel(t, row.positionChange)
  const displayName = isDriver ? row.driverName : row.teamName
  const code = isDriver ? fallbackDriverCode(row.driverCode, row.driverName) : null
  const teamDrivers = !isDriver
    ? selectTeamDrivers(row, entrants, hasMultipleEnginesForChassis)
    : []

  const deltaColorClass =
    delta.direction === 'up'
      ? 'font-semibold text-ok'
      : delta.direction === 'down'
        ? 'font-semibold text-down'
        : 'font-medium text-muted'

  const flashClass =
    flashDirection === 'up'
      ? 'tower-flash-up'
      : flashDirection === 'down'
        ? 'tower-flash-down'
        : ''

  const gridColsClass = hideDelta
    ? 'grid-cols-[28px_3px_minmax(0,1fr)_56px]'
    : 'grid-cols-[28px_3px_minmax(0,1fr)_56px_44px]'

  return (
    <motion.li
      layout="position"
      transition={ROW_TRANSITION}
      className="border-b border-border-soft bg-surface last:border-b-0"
    >
      <button
        type="button"
        title={displayName}
        aria-expanded={isDesktop ? isExpanded : undefined}
        onClick={(event) => onSelect(row, event.currentTarget)}
        className={`grid h-11 w-full cursor-pointer ${gridColsClass} items-center gap-x-2.5 px-3.5 text-left transition-colors hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-offset-[-2px] ${
          isExpanded || isSelected ? 'bg-surface-2' : ''
        } ${flashClass}`}
      >
        <span
          className={`num text-right text-sm font-semibold ${
            row.position === 1 ? 'text-gold' : 'text-text'
          }`}
        >
          {row.position}
        </span>

        <span
          aria-hidden="true"
          className="block h-5 w-[3px]"
          style={{ backgroundColor: color }}
        />

        {isDriver ? (
          <span className="flex min-w-0 flex-col justify-center gap-0.5">
            <span className="num truncate text-sm font-semibold uppercase leading-none tracking-[0.06em] text-text">
              <span>{code}</span>
              <span className="sr-only"> ({row.driverName})</span>
            </span>
            <span className="truncate text-[11px] leading-none text-muted">
              {row.constructorName}
            </span>
          </span>
        ) : (
          <span className="truncate text-sm font-semibold leading-tight text-text">
            {row.teamName}
          </span>
        )}

        <span className="num text-right text-sm font-semibold text-text">
          {formatPoints(row.points)}
        </span>

        {!hideDelta && (
          <span className={`num text-right text-xs ${deltaColorClass}`}>
            <span aria-hidden="true">{delta.text}</span>
            <span className="sr-only">{delta.ariaLabel}</span>
          </span>
        )}
      </button>

      {isDesktop && isExpanded && (
        <div className="border-t border-border-soft bg-bg px-3.5 py-3">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="h-4 w-[3px] shrink-0"
                style={{ backgroundColor: color }}
              />
              {isDriver ? (
                <Link
                  to={to(`/driver/${row.driverId}`)}
                  className="truncate text-sm font-semibold text-text underline decoration-border-strong underline-offset-4 transition-colors hover:text-accent-text hover:decoration-accent"
                >
                  {displayName}
                </Link>
              ) : (
                <span className="truncate text-sm font-semibold text-text">{displayName}</span>
              )}
              {isDriver && <span className="text-xs text-muted">{row.constructorName}</span>}
            </div>

            <dl className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
              {!hideDelta && (
                <div className="flex items-baseline gap-1">
                  <dt>{t('detail.realLabel', { season })}:</dt>
                  <dd className="num font-semibold text-text">
                    {row.realPoints !== null ? formatPoints(row.realPoints) : '—'}{' '}
                    <span className="font-normal text-muted">
                      (
                      {row.realPosition !== null
                        ? t('detail.positionBadge', { position: row.realPosition })
                        : t('detail.unclassified')}
                      )
                    </span>
                  </dd>
                </div>
              )}
              <div className="flex items-baseline gap-1">
                <dt>
                  {t('detail.systemLabel', {
                    context: systemContext(systemId),
                    system: systemLabel(t, systemId),
                  })}
                  :
                </dt>
                <dd className="num font-semibold text-text">
                  {formatPoints(row.points)}{' '}
                  <span className="font-normal text-muted">
                    ({t('detail.positionBadge', { position: row.position })})
                  </span>
                </dd>
              </div>
              <div className="flex items-baseline gap-1">
                <dt>{t('detail.winsLabel')}:</dt>
                <dd className="num font-semibold text-text">{row.wins}</dd>
              </div>
              <div className="flex items-baseline gap-1">
                <dt>{t('detail.podiumsLabel')}:</dt>
                <dd className="num font-semibold text-text">{row.podiums}</dd>
              </div>
            </dl>
          </div>

          {!isDriver && teamDrivers.length > 0 && (
            <div className="mb-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span className="font-medium text-muted">{t('detail.teamDriversLabel')}:</span>
              {teamDrivers.map((driver, idx) => (
                <span key={driver.driverId} className="inline-flex items-center gap-1">
                  <Link
                    to={to(`/driver/${driver.driverId}`)}
                    className="font-medium text-text underline decoration-border-strong underline-offset-4 transition-colors hover:text-accent-text hover:decoration-accent"
                  >
                    {driver.driverName}
                  </Link>
                  {idx < teamDrivers.length - 1 && (
                    <span aria-hidden="true" className="text-muted">
                      ·
                    </span>
                  )}
                </span>
              ))}
            </div>
          )}

          <RaceResultsGrid races={races} results={row.results} variant="table" />
        </div>
      )}
    </motion.li>
  )
}
