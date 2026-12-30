import { useMemo } from 'react'
import { LayoutGroup, motion, MotionConfig } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useCompare } from '../../api/compare'
import { useStandings, useSystems } from '../../api/standings'
import type { BuiltinSystemId, SeasonSummary, StandingRow, StandingsResponse } from '../../api/types'
import { useLocalizedPath } from '../../i18n/useLocalizedPath'
import { formatNameList, formatPoints, getSurname } from '../../lib/format'
import {
  BUILTIN_SYSTEM_IDS,
  createDefaultScenario,
  customFromRules,
  defaultSystemForYear,
  scenarioToParams,
} from '../../lib/scenario'
import type { Scenario } from '../../lib/scenario'
import { teamColor } from '../../lib/teamColors'
import { ErrorPanel } from '../season/ErrorPanel'

const VISIBLE_ROWS = 6

/** What the home page recalculates: a season, the rules it is scored under and who is left out. */
export interface Calculation {
  year: number
  system: BuiltinSystemId
  /** Removed drivers, in the order they were removed. */
  excluded: string[]
}

interface SeasonCalculatorProps {
  seasons: readonly SeasonSummary[]
  value: Calculation
  onChange: (next: Calculation) => void
}

/**
 * The home page's main feature: change the rules, remove drivers, and see who wins the title.
 * Its own chunk, so the motion library never delays the hero text.
 */
export function SeasonCalculator({ seasons, value, onChange }: SeasonCalculatorProps) {
  const { t } = useTranslation()
  const { to } = useLocalizedPath()
  const { year, system, excluded } = value
  const scenario = useMemo<Scenario>(
    () => ({ ...createDefaultScenario(system), exclude: [...excluded] }),
    [system, excluded],
  )
  const query = useStandings(year, scenario)
  const data = query.data

  // Another season starts as it really was: its own rules, everyone in.
  const changeYear = (next: number) =>
    onChange({ year: next, system: defaultSystemForYear(next), excluded: [] })

  const seasonHref = (s: Scenario) => to(`/season/${year}?${scenarioToParams(s).toString()}`)
  const customScenario: Scenario | null = data
    ? { ...scenario, system: 'custom', custom: customFromRules(data.rules) }
    : null

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-label={t('home.calculatorAria')}
        className="hero-enter-late border border-border-strong bg-surface"
      >
        <div className="grid border-b border-border lg:grid-cols-[2fr_3fr]">
          <YearStepper seasons={seasons} year={year} onChange={changeYear} />
          <Result data={data} year={year} failed={query.isError} />
        </div>

        <div className="grid lg:grid-cols-[2fr_3fr]">
          <div className="flex min-w-0 flex-col border-b border-border lg:border-r lg:border-b-0">
            <RulesList value={value} scenario={scenario} onChange={onChange} />
            <Link
              to={seasonHref(customScenario ?? scenario)}
              state={{ openScenario: true }}
              className="group flex min-h-14 flex-1 items-center justify-between border-t border-border px-4 text-[15px] font-medium text-text no-underline transition-colors hover:bg-surface-2 sm:px-6"
            >
              {t('home.buildSystem')}
              <Arrow />
            </Link>
          </div>
          <div className="flex min-w-0 flex-col">
            {query.isError ? (
              <div className="p-6">
                <ErrorPanel title={t('home.featuredError')} detail="" onRetry={() => void query.refetch()} />
              </div>
            ) : (
              <DriversList
                data={data}
                busy={!data || query.isPlaceholderData}
                year={year}
                excluded={excluded}
                onChange={(next) => onChange({ ...value, excluded: next })}
              />
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 border-t border-border px-4 py-5 sm:px-6">
          <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-1">
            <span className="font-semibold text-text">{t('home.moreHeading')}</span>
            <span className="text-sm text-muted">{t('home.moreDetail')}</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link
              to={seasonHref(scenario)}
              className="inline-flex h-12 items-center text-[15px] text-text underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-accent"
            >
              {t('home.openStandings', { year })}
            </Link>
            <Link
              to={seasonHref(scenario)}
              state={{ openScenario: true }}
              className="group inline-flex h-[52px] items-center gap-3 bg-accent px-6 font-semibold text-bg no-underline transition-colors hover:bg-accent-text active:translate-y-px"
            >
              <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4">
                <path d="M2 4h7M12 4h2M2 12h3M8 12h6M9 2v4M5 10v4" stroke="currentColor" strokeWidth="1.6" fill="none" />
              </svg>
              {t('home.openScenario')}
              <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">
                →
              </span>
            </Link>
          </div>
        </div>
      </section>
    </MotionConfig>
  )
}

function Arrow() {
  return (
    <span
      aria-hidden="true"
      className="text-muted transition-transform group-hover:translate-x-1 group-hover:text-accent-text"
    >
      →
    </span>
  )
}

function YearStepper({
  seasons,
  year,
  onChange,
}: {
  seasons: readonly SeasonSummary[]
  year: number
  onChange: (year: number) => void
}) {
  const { t } = useTranslation()
  const years = useMemo(() => seasons.map((s) => s.year).sort((a, b) => a - b), [seasons])
  const index = years.indexOf(year)
  const stepClass =
    'inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center border border-border bg-surface-2 text-lg text-text transition-colors hover:border-border-strong active:translate-y-px disabled:cursor-not-allowed disabled:opacity-40'

  return (
    <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-5 sm:px-6 lg:border-r lg:border-b-0">
      <button
        type="button"
        aria-label={t('home.prevYear')}
        disabled={index <= 0}
        onClick={() => onChange(years[index - 1])}
        className={stepClass}
      >
        <span aria-hidden="true">←</span>
      </button>
      {/* The large year is the select: the native control lies over it, invisible but focusable. */}
      <div className="relative flex items-center gap-2.5 has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-text">
        <span aria-hidden="true" className="num text-[56px] leading-none font-semibold tracking-[-0.05em] text-text">
          {year}
        </span>
        <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-4 w-4 text-muted">
          <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.6" />
        </svg>
        <select
          aria-label={t('controls.seasonLabel')}
          value={String(year)}
          onChange={(event) => onChange(Number(event.target.value))}
          className="absolute inset-0 h-full w-full cursor-pointer text-base opacity-0"
        >
          {[...years].reverse().map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        aria-label={t('home.nextYear')}
        disabled={index < 0 || index >= years.length - 1}
        onClick={() => onChange(years[index + 1])}
        className={stepClass}
      >
        <span aria-hidden="true">→</span>
      </button>
    </div>
  )
}

/** Who wins now, and the real champion when the title moved. */
function Result({
  data,
  year,
  failed,
}: {
  data: StandingsResponse | undefined
  year: number
  failed: boolean
}) {
  const { t, i18n } = useTranslation()
  if (!data) {
    return (
      <div aria-busy={!failed} className={`min-h-[108px] ${failed ? '' : 'motion-safe:animate-pulse'}`} />
    )
  }

  // Everything is read from the response: while a request runs, the old result keeps its own label.
  const { champion, realChampion, championChanged } = data
  const changed = championChanged && champion !== null && realChampion !== null
  const names = formatNameList(
    data.scenario.excludedDrivers.map((id) =>
      getSurname(data.entrants.find((e) => e.driverId === id)?.driverName ?? id),
    ),
    i18n.resolvedLanguage,
  )
  const ownRules = data.system === defaultSystemForYear(year)
  // A season still being raced has a leader, not a champion.
  const context = realChampion ? undefined : 'leader'
  let label: string
  if (names && !ownRules) {
    label = t('home.bothLabel', { system: data.system, names, context })
  } else if (names) {
    label = t('home.withoutLabel', { names, context })
  } else if (!ownRules) {
    label = t('home.rulesLabel', { system: data.system, context })
  } else {
    label = t(realChampion ? 'home.realChampionLabel' : 'home.leaderLabel')
  }

  return (
    <div
      role="status"
      aria-label={t('home.resultAria')}
      className={`flex min-h-[108px] flex-wrap items-end justify-between gap-x-8 gap-y-2 px-4 py-5 transition-colors sm:px-6 ${
        changed ? 'bg-accent/[0.08]' : ''
      }`}
    >
      <div className="flex min-w-0 flex-col gap-2">
        <span className={`text-sm ${changed ? 'text-accent-text' : 'text-muted'}`}>{label}</span>
        <span className="text-[clamp(2rem,4vw,3rem)] leading-none font-bold tracking-[-0.035em] text-text">
          {champion?.driverName ?? t('home.noChampion')}
        </span>
      </div>
      {changed && (
        <span className="text-sm text-muted">
          {t('home.inReality')} <s className="decoration-accent">{realChampion.driverName}</s>
        </span>
      )}
    </div>
  )
}

/** The five points systems, each with the champion it gives for the same set of drivers. */
function RulesList({
  value,
  scenario,
  onChange,
}: {
  value: Calculation
  scenario: Scenario
  onChange: (next: Calculation) => void
}) {
  const { t } = useTranslation()
  const systems = useSystems().data
  const compare = useCompare(value.year, scenario).data
  const ownSystem = defaultSystemForYear(value.year)

  return (
    <>
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
        <h2 id="rules-heading" className="m-0 text-xl font-semibold tracking-tight text-text">
          {t('home.rulesHeading')}
        </h2>
        <span aria-hidden="true" className="text-[13px] text-muted">
          {t('home.championColumn')}
        </span>
      </div>
      <div role="group" aria-labelledby="rules-heading">
        {BUILTIN_SYSTEM_IDS.map((id) => {
          const active = id === value.system
          const result = compare?.systems.find((s) => s.id === id)
          const points = systems?.find((s) => s.id === id)?.racePoints
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange({ ...value, system: id })}
              className={`flex h-[66px] w-full cursor-pointer items-center gap-3.5 border-t border-border px-4 text-left transition-colors sm:px-6 ${
                active ? 'bg-surface-3' : 'hover:bg-surface-2'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-4 w-4 shrink-0 rounded-full ${
                  active ? 'border-[5px] border-accent' : 'border-[1.5px] border-muted'
                }`}
              />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-[15px] font-semibold text-text">
                  {t('home.championUnder', { system: id })}{' '}
                  {id === ownSystem && (
                    <span className="ml-0.5 text-[13px] font-normal text-muted">{t('home.ownRules')}</span>
                  )}
                </span>
                <span className="num text-xs text-muted">{points?.map(formatPoints).join('-') ?? '\u00a0'}</span>
              </span>
              <span
                className={`text-right text-[15px] font-semibold ${
                  result?.championChanged ? 'text-accent-text' : 'text-text'
                }`}
              >
                {result?.champion ? getSurname(result.champion.driverName) : ''}
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}

function DriversList({
  data,
  busy,
  year,
  excluded,
  onChange,
}: {
  data: StandingsResponse | undefined
  busy: boolean
  year: number
  excluded: readonly string[]
  onChange: (excluded: string[]) => void
}) {
  const { t, i18n } = useTranslation()
  const rows: StandingRow[] = data?.standings.slice(0, VISIBLE_ROWS) ?? []
  const nameOf = (id: string) => data?.entrants.find((e) => e.driverId === id)?.driverName ?? id
  const others = (data?.entrants ?? [])
    .filter((e) => !excluded.includes(e.driverId) && !rows.some((r) => r.driverId === e.driverId))
    .sort((a, b) => a.driverName.localeCompare(b.driverName, i18n.resolvedLanguage))

  // The old rows stay up while a request runs, so a quick second tap may name a removed driver.
  const remove = (id: string) => {
    if (!excluded.includes(id)) {
      onChange([...excluded, id])
    }
  }

  return (
    <>
      <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6">
        <h2 className="m-0 text-xl font-semibold tracking-tight text-text">{t('home.removeHeading')}</h2>
        {excluded.length > 0 && (
          <div role="group" aria-label={t('home.removedAria')} className="flex flex-wrap items-center gap-2">
            {excluded.map((id) => (
              <button
                key={id}
                type="button"
                aria-label={t('home.restoreDriver', { name: nameOf(id) })}
                onClick={() => onChange(excluded.filter((other) => other !== id))}
                className="inline-flex h-11 cursor-pointer items-center gap-2 border border-accent/60 bg-accent/10 px-3 text-sm text-text transition-colors hover:border-accent active:translate-y-px"
              >
                <s className="decoration-accent">{getSurname(nameOf(id))}</s>
                <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5 text-muted">
                  <path d="M6 3L2.5 6.5L6 10M3 6.5h6.5a3.5 3.5 0 010 7H6" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </button>
            ))}
            {excluded.length > 1 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="h-11 cursor-pointer px-2 text-sm text-muted underline underline-offset-4 hover:text-text"
              >
                {t('home.restoreAll')}
              </button>
            )}
          </div>
        )}
      </div>

      <LayoutGroup>
        <ol aria-label={t('home.standingsAria', { year })} aria-busy={busy} className="m-0 list-none p-0">
          {!data
            ? Array.from({ length: VISIBLE_ROWS }, (_, i) => (
                <li key={i} className="h-[55px] border-t border-border motion-safe:animate-pulse" />
              ))
            : rows.map((row) => (
                <motion.li
                  key={`${year}-${row.driverId}`}
                  layout="position"
                  transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                  className="flex h-[55px] items-center gap-3.5 border-t border-border pr-2 pl-4 sm:pr-3 sm:pl-6"
                >
                  <span className={`num w-5 text-sm ${row.position === 1 ? 'text-accent-text' : 'text-muted'}`}>
                    {row.position}
                  </span>
                  <span
                    aria-hidden="true"
                    className="h-[22px] w-1 shrink-0"
                    style={{ backgroundColor: teamColor(row.constructorId) }}
                  />
                  <span className="min-w-0 flex-1 truncate font-medium text-text">{row.driverName}</span>
                  <span className="num font-semibold text-text">{formatPoints(row.points)}</span>
                  <button
                    type="button"
                    aria-label={t('home.removeDriver', { name: row.driverName })}
                    title={t('home.removeDriver', { name: row.driverName })}
                    onClick={() => remove(row.driverId)}
                    className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center text-muted transition-colors hover:bg-accent/10 hover:text-accent-text active:translate-y-px"
                  >
                    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5">
                      <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.6" />
                    </svg>
                  </button>
                </motion.li>
              ))}
        </ol>
      </LayoutGroup>

      <div className="relative flex min-h-14 flex-1 border-t border-border">
        <select
          aria-label={t('home.otherDriver')}
          value=""
          disabled={others.length === 0}
          onChange={(event) => remove(event.target.value)}
          className="w-full cursor-pointer appearance-none bg-transparent px-4 text-[15px] text-muted transition-colors hover:bg-surface-2 hover:text-text disabled:cursor-not-allowed disabled:opacity-50 sm:px-6"
        >
          <option value="" disabled>
            {t('home.otherDriverPlaceholder')}
          </option>
          {others.map((e) => (
            <option key={e.driverId} value={e.driverId} className="bg-surface text-text">
              {e.driverName}
            </option>
          ))}
        </select>
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          className="pointer-events-none absolute top-1/2 right-6 h-4 w-4 -translate-y-1/2 text-muted"
        >
          <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </div>
    </>
  )
}
