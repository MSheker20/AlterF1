import { useMemo } from 'react'
import { LayoutGroup, motion, MotionConfig } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useStandings } from '../../api/standings'
import type { SeasonSummary, StandingRow, StandingsResponse } from '../../api/types'
import { useLocalizedPath } from '../../i18n/useLocalizedPath'
import { formatNameList, formatPoints, getSurname } from '../../lib/format'
import { createDefaultScenario, defaultSystemForYear, scenarioToParams } from '../../lib/scenario'
import { teamColor } from '../../lib/teamColors'
import { ErrorPanel } from '../season/ErrorPanel'
import { YearSelect } from '../tower/YearSelect'

const VISIBLE_ROWS = 6

interface RemoveDriverProps {
  seasons: readonly SeasonSummary[]
  year: number
  /** Removed drivers, in the order they were removed. */
  excluded: readonly string[]
  onYearChange: (year: number) => void
  onExcludedChange: (driverIds: string[]) => void
}

/**
 * The home page's main feature: remove drivers from a season and see who wins the title under
 * that season's own rules. Its own chunk, so the motion library never delays the hero text.
 */
export function RemoveDriver({ seasons, year, excluded, onYearChange, onExcludedChange }: RemoveDriverProps) {
  const { t, i18n } = useTranslation()
  const { to } = useLocalizedPath()
  const scenario = useMemo(
    () => ({ ...createDefaultScenario(defaultSystemForYear(year)), exclude: [...excluded] }),
    [year, excluded],
  )
  const query = useStandings(year, scenario)
  const data = query.data
  const rows: StandingRow[] = data?.standings.slice(0, VISIBLE_ROWS) ?? []

  const nameOf = (driverId: string) =>
    data?.entrants.find((e) => e.driverId === driverId)?.driverName ?? driverId
  const others = (data?.entrants ?? [])
    .filter((e) => !excluded.includes(e.driverId) && !rows.some((r) => r.driverId === e.driverId))
    .sort((a, b) => a.driverName.localeCompare(b.driverName, i18n.resolvedLanguage))

  const remove = (driverId: string) => onExcludedChange([...excluded, driverId])
  const restore = (driverId: string) => onExcludedChange(excluded.filter((id) => id !== driverId))

  return (
    <MotionConfig reducedMotion="user">
      <article
        aria-labelledby="remove-driver-heading"
        className="hero-enter-late border border-border bg-surface/95 shadow-[0_40px_80px_-40px_rgba(0,0,0,0.8)] backdrop-blur-sm"
      >
        <header className="flex items-center justify-between gap-4 border-b border-border px-5 py-3">
          <div className="flex flex-col gap-2">
            <h2 id="remove-driver-heading" className="m-0 text-base font-semibold tracking-tight text-text">
              {t('home.removeLabel')}
            </h2>
            <span className="eyebrow">{t('home.ownRules', { year })}</span>
          </div>
          <YearSelect seasons={seasons} selectedYear={year} onChange={onYearChange} />
        </header>

        {query.isError ? (
          <div className="p-5">
            <ErrorPanel title={t('home.featuredError')} detail="" onRetry={() => void query.refetch()} />
          </div>
        ) : (
          <>
            {/* Named from the response: while a request runs, the old result keeps its own names. */}
            <Result
              data={data}
              year={year}
              names={data?.scenario.excludedDrivers.map((id) => getSurname(nameOf(id))) ?? []}
            />

            <div
              role="group"
              aria-label={t('home.removedAria')}
              className="flex min-h-[60px] flex-wrap items-center gap-2 border-t border-border px-5 py-2"
            >
              {excluded.length === 0 ? (
                <span className="text-sm text-muted">{t('home.nobodyRemoved')}</span>
              ) : (
                excluded.map((id) => (
                  <button
                    key={id}
                    type="button"
                    aria-label={t('home.restoreDriver', { name: nameOf(id) })}
                    onClick={() => restore(id)}
                    className="inline-flex h-11 cursor-pointer items-center gap-2 border border-accent/40 bg-accent/10 px-3 text-sm text-text transition-colors hover:border-accent active:translate-y-px"
                  >
                    <span className="line-through decoration-accent">{getSurname(nameOf(id))}</span>
                    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5 text-muted">
                      <path d="M6 3L2.5 6.5L6 10M3 6.5h6.5a3.5 3.5 0 010 7H6" stroke="currentColor" strokeWidth="1.5" />
                    </svg>
                  </button>
                ))
              )}
              {excluded.length > 1 && (
                <button
                  type="button"
                  onClick={() => onExcludedChange([])}
                  className="h-11 cursor-pointer px-2 text-sm text-muted underline underline-offset-4 hover:text-text"
                >
                  {t('home.restoreAll')}
                </button>
              )}
            </div>

            <LayoutGroup>
              <ol
                aria-label={t('home.standingsAria', { year })}
                aria-busy={!data || query.isPlaceholderData}
                className="m-0 list-none border-t border-border p-0"
              >
                {!data
                  ? Array.from({ length: VISIBLE_ROWS }, (_, i) => (
                      <li key={i} className="h-12 border-b border-border-soft last:border-0 motion-safe:animate-pulse" />
                    ))
                  : rows.map((row) => (
                      <motion.li
                        key={`${year}-${row.driverId}`}
                        layout="position"
                        transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                        className="grid h-12 grid-cols-[32px_1fr_auto_44px] items-center gap-3 border-b border-border-soft pr-2 pl-5 last:border-0"
                      >
                        <span className={`num text-sm ${row.position === 1 ? 'text-accent-text' : 'text-muted'}`}>
                          P{row.position}
                        </span>
                        <span className="flex min-w-0 items-center gap-3">
                          <span
                            aria-hidden="true"
                            className="h-5 w-[3px] shrink-0"
                            style={{ backgroundColor: teamColor(row.constructorId) }}
                          />
                          <span className="truncate text-sm font-medium text-text">{row.driverName}</span>
                        </span>
                        <span className="num text-sm font-semibold text-text">{formatPoints(row.points)}</span>
                        <button
                          type="button"
                          aria-label={t('home.removeDriver', { name: row.driverName })}
                          title={t('home.removeDriver', { name: row.driverName })}
                          onClick={() => remove(row.driverId)}
                          className="inline-flex h-11 w-11 cursor-pointer items-center justify-center text-muted transition-colors hover:bg-accent/10 hover:text-accent-text active:translate-y-px"
                        >
                          <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5">
                            <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.6" />
                          </svg>
                        </button>
                      </motion.li>
                    ))}
              </ol>
            </LayoutGroup>

            <div className="border-t border-border px-5 py-3">
              <select
                aria-label={t('home.otherDriver')}
                value=""
                disabled={others.length === 0}
                onChange={(event) => remove(event.target.value)}
                className="h-11 w-full cursor-pointer border border-border bg-surface-2 px-3 text-sm text-text transition-colors hover:border-border-strong disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="" disabled>
                  {t('home.otherDriverPlaceholder')}
                </option>
                {others.map((e) => (
                  <option key={e.driverId} value={e.driverId}>
                    {e.driverName}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}

        <Link
          to={to(`/season/${year}?${scenarioToParams(scenario).toString()}`)}
          className="group flex min-h-12 items-center justify-between border-t border-border px-5 py-3.5 text-sm font-medium text-text no-underline transition-colors hover:bg-surface-2"
        >
          {t('home.openScenario', { year })}
          <span
            aria-hidden="true"
            className="text-muted transition-transform group-hover:translate-x-1 group-hover:text-accent-text"
          >
            →
          </span>
        </Link>
      </article>
    </MotionConfig>
  )
}

/** Who wins now, next to the real champion when the title moved; announced as one sentence. */
function Result({
  data,
  year,
  names,
}: {
  data: StandingsResponse | undefined
  year: number
  names: string[]
}) {
  const { t, i18n } = useTranslation()
  if (!data) {
    return <div aria-busy="true" className="h-[92px] motion-safe:animate-pulse" />
  }
  const { champion, realChampion } = data
  const winner = champion?.driverName
  const list = formatNameList(names, i18n.resolvedLanguage)
  const removedAny = names.length > 0
  const changed = removedAny && realChampion !== null && data.championChanged

  let sentence = t('home.noChampion')
  if (winner !== undefined) {
    const values = { names: list, year, winner, real: realChampion?.driverName ?? '' }
    if (!removedAny) {
      sentence = t(realChampion ? 'home.resultReal' : 'home.leaderNow', values)
    } else if (changed) {
      sentence = t('home.resultChanged', values)
    } else {
      sentence = t(realChampion ? 'home.resultSame' : 'home.resultLeader', values)
    }
  }

  return (
    <div className={`relative px-5 py-4 ${changed ? 'bg-accent/[0.06]' : ''}`}>
      {changed && <span className="absolute inset-y-0 left-0 w-[3px] bg-accent" />}
      <p aria-live="polite" className="sr-only">
        {sentence}
      </p>
      <div aria-hidden="true">
        <span className={`eyebrow block ${changed ? 'text-accent-text' : ''}`}>
          {removedAny
            ? t('home.withoutLabel', { names: list })
            : t(realChampion ? 'home.realChampionLabel' : 'home.leaderLabel')}
        </span>
        <span className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="text-3xl font-bold tracking-[-0.03em] text-text">{winner ?? t('home.noChampion')}</span>
          {changed && (
            <span className="text-sm text-muted line-through decoration-border-strong decoration-2">
              {realChampion.driverName}
            </span>
          )}
        </span>
      </div>
    </div>
  )
}
