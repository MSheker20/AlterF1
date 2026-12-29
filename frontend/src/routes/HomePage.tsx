import { lazy, Suspense, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useHighlights } from '../api/highlights'
import { useSeasons } from '../api/standings'
import type { Highlight, SeasonSummary } from '../api/types'
import { SimplePage } from '../components/layout/SiteChrome'
import { ErrorPanel } from '../components/season/ErrorPanel'
import { useLocalizedPath } from '../i18n/useLocalizedPath'
import { formatPoints, getSurname } from '../lib/format'
import { teamColor } from '../lib/teamColors'

// The card pulls in the motion library; loading it apart keeps the hero text on first paint.
const RemoveDriver = lazy(() =>
  import('../components/home/RemoveDriver').then((m) => ({ default: m.RemoveDriver })),
)

/**
 * One-tap starting points; the result itself is always computed by the API. Webber and Kubica were
 * not champions, yet without them the title goes to someone else.
 */
const EXAMPLES: readonly { year: number; driverId: string; surname: string }[] = [
  { year: 2021, driverId: 'max-verstappen', surname: 'Verstappen' },
  { year: 2012, driverId: 'mark-webber', surname: 'Webber' },
  { year: 2008, driverId: 'robert-kubica', surname: 'Kubica' },
]

interface Removal {
  year: number
  excluded: string[]
}

/** Opens on the newest decided season with its champion already out, so the idea shows at once. */
function withoutChampion(seasons: readonly SeasonSummary[], year: number): Removal {
  const champion = seasons.find((s) => s.year === year)?.champion
  return { year, excluded: champion ? [champion.driverId] : [] }
}

/** Home page: remove a driver from a season (main feature), then the seasons the rules change. */
export function HomePage() {
  const { t } = useTranslation()
  const highlightsQuery = useHighlights()
  const seasonsQuery = useSeasons()

  const highlights = highlightsQuery.data ?? []
  const seasons = seasonsQuery.data ?? []
  const latestYear = seasons.reduce((max, s) => Math.max(max, s.year), 0) || null
  const latestDecided = seasons.reduce((max, s) => (s.champion ? Math.max(max, s.year) : max), 0)

  const [chosen, setChosen] = useState<Removal | null>(null)
  const startYear = latestDecided || latestYear
  const removal = chosen ?? (startYear !== null ? withoutChampion(seasons, startYear) : null)

  return (
    <SimplePage>
      <main className="flex-1">
        <section className="bg-grid relative border-b border-border">
          <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-14 lg:py-20">
            <div className="hero-enter flex flex-col gap-7">
              {latestYear !== null && (
                <p className="eyebrow m-0">
                  {t('home.eyebrow', { latest: latestYear, count: seasons.length })}
                </p>
              )}
              <h1 className="m-0 text-[clamp(2.4rem,6.4vw,5rem)] leading-[0.98] font-bold tracking-[-0.045em] text-balance text-text">
                {t('home.title')} <span className="text-accent">{t('home.titleAccent')}</span>
              </h1>
              <p className="m-0 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
                {t('home.intro')}
              </p>
              <div className="flex flex-col gap-3">
                <span id="examples-label" className="eyebrow">
                  {t('home.examplesLabel')}
                </span>
                <div role="group" aria-labelledby="examples-label" className="flex flex-wrap gap-2">
                  {EXAMPLES.map(({ year, driverId, surname }) => {
                    const active =
                      removal?.year === year &&
                      removal.excluded.length === 1 &&
                      removal.excluded[0] === driverId
                    return (
                      <button
                        key={year}
                        type="button"
                        aria-pressed={active}
                        disabled={removal === null}
                        onClick={() => setChosen({ year, excluded: [driverId] })}
                        className={`h-11 cursor-pointer border px-4 text-sm font-medium text-text transition-colors active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 ${
                          active
                            ? 'border-accent bg-accent/10'
                            : 'border-border bg-surface hover:border-border-strong'
                        }`}
                      >
                        {t('home.exampleLink', { year, surname })}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            {seasonsQuery.isError ? (
              <ErrorPanel
                title={t('home.seasonsError')}
                detail=""
                onRetry={() => void seasonsQuery.refetch()}
              />
            ) : removal ? (
              <Suspense fallback={<CardSkeleton />}>
                <RemoveDriver
                  seasons={seasons}
                  year={removal.year}
                  excluded={removal.excluded}
                  onYearChange={(year) => setChosen(withoutChampion(seasons, year))}
                  onExcludedChange={(excluded) => setChosen({ year: removal.year, excluded })}
                />
              </Suspense>
            ) : (
              <CardSkeleton />
            )}
          </div>
        </section>

        {highlightsQuery.isError && (
          <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6">
            <ErrorPanel
              title={t('home.loadError')}
              detail=""
              onRetry={() => void highlightsQuery.refetch()}
            />
          </div>
        )}
        {highlights.length > 0 && latestYear !== null && (
          <SeasonStrip highlights={highlights} latestYear={latestYear} />
        )}
      </main>
    </SimplePage>
  )
}

function CardSkeleton() {
  return <div aria-busy="true" className="h-[600px] border border-border bg-surface motion-safe:animate-pulse" />
}

function SeasonStrip({ highlights, latestYear }: { highlights: readonly Highlight[]; latestYear: number }) {
  const { t } = useTranslation()
  const byYear = useMemo(() => new Map(highlights.map((h) => [h.season, h])), [highlights])
  const [selectedYear, setSelectedYear] = useState(() => Math.max(...highlights.map((h) => h.season)))
  const selected = byYear.get(selectedYear) ?? highlights[highlights.length - 1]
  const changedYears = useMemo(() => highlights.map((h) => h.season).sort((a, b) => a - b), [highlights])
  const index = changedYears.indexOf(selected.season)
  const years = Array.from({ length: latestYear - 1950 + 1 }, (_, i) => 1950 + i)
  const decades = years.filter((y) => y % 10 === 0)
  const scrollerRef = useRef<HTMLDivElement | null>(null)

  // On narrow screens the strip scrolls; start at the recent end, where the selected season is.
  useLayoutEffect(() => {
    const el = scrollerRef.current
    if (el) {
      el.scrollLeft = el.scrollWidth
    }
  }, [])

  return (
    <section aria-labelledby="strip-heading" className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-3">
          <h2 id="strip-heading" className="m-0 text-3xl font-bold tracking-[-0.03em] text-text sm:text-4xl">
            {t('home.cardsHeading')}
          </h2>
          <p className="m-0 max-w-xl text-sm text-muted">
            {t('home.timelineHint')}
          </p>
        </div>
        {/* Large previous/next targets: the strip marks are narrow, so these are the touch and keyboard path. */}
        <div className="flex items-center gap-3">
          <span className="num text-sm text-muted">
            <span className="text-accent-text">{highlights.length}</span> / {years.length}
          </span>
          <div className="flex border border-border">
            <StepButton
              label={t('home.prevSeason')}
              disabled={index <= 0}
              onClick={() => setSelectedYear(changedYears[index - 1])}
            >
              ←
            </StepButton>
            <StepButton
              label={t('home.nextSeason')}
              disabled={index >= changedYears.length - 1}
              onClick={() => setSelectedYear(changedYears[index + 1])}
            >
              →
            </StepButton>
          </div>
        </div>
      </div>

      <div ref={scrollerRef} className="-mx-4 mt-8 overflow-x-auto px-4 pt-2 pb-2 sm:mx-0 sm:px-0">
        <div className="min-w-[760px]">
          <div
            role="group"
            aria-label={t('home.timelineAria', { latest: latestYear })}
            className="flex h-24 items-end gap-[3px]"
          >
            {years.map((year) => {
              if (!byYear.has(year)) {
                return <span key={year} aria-hidden="true" className="h-4 flex-1 bg-border" />
              }
              const isSelected = year === selected.season
              return (
                <button
                  key={year}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={String(year)}
                  title={String(year)}
                  onClick={() => setSelectedYear(year)}
                  className="group relative flex h-full flex-1 cursor-pointer items-end p-0"
                >
                  <span
                    className={`block w-full transition-[height,background-color] duration-200 ${
                      isSelected ? 'h-full bg-text' : 'h-3/4 bg-accent group-hover:h-[90%]'
                    }`}
                  />
                </button>
              )
            })}
          </div>
          <div aria-hidden="true" className="relative mt-3 h-4">
            {decades.map((d) => (
              <span
                key={d}
                className="num absolute text-[11px] text-muted"
                style={{ left: `${Math.min(((d - 1950) / years.length) * 100, 96)}%` }}
              >
                {d}
              </span>
            ))}
          </div>
        </div>
      </div>

      <SelectedSeason highlight={selected} />
    </section>
  )
}

function StepButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-11 w-11 cursor-pointer items-center justify-center text-muted transition-colors not-last:border-r not-last:border-border hover:bg-surface-2 hover:text-text active:translate-y-px disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
    >
      <span aria-hidden="true">{children}</span>
    </button>
  )
}

function SelectedSeason({ highlight }: { highlight: Highlight }) {
  const { t } = useTranslation()
  const { to } = useLocalizedPath()
  const { season, realChampion, realSystem, alternatives } = highlight

  return (
    <div className="mt-8 grid border border-border bg-surface lg:grid-cols-[280px_1fr]">
      <div className="flex flex-col justify-between gap-6 border-b border-border p-6 lg:border-r lg:border-b-0">
        <span className="num text-6xl font-semibold tracking-[-0.05em] text-text">{season}</span>
        <div>
          <span className="eyebrow block">{t('home.selectedReal', { system: realSystem })}</span>
          <span className="mt-2 flex items-baseline justify-between gap-3">
            <span className="text-xl font-semibold tracking-tight text-text">
              {getSurname(realChampion.driverName)}
            </span>
            <span className="num text-sm text-muted">{formatPoints(realChampion.points)}</span>
          </span>
        </div>
      </div>
      <ul className="m-0 list-none p-0">
        {alternatives.map((alt) => (
          <li key={alt.system} className="border-b border-border last:border-0">
            <Link
              to={to(`/season/${season}?system=${alt.system}`)}
              className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1.5 px-6 py-5 no-underline transition-colors hover:bg-surface-2 sm:grid-cols-[120px_1fr_auto_auto]"
            >
              {/* The link is named by this sentence; the visual parts are hidden from screen readers. */}
              <span className="sr-only">
                {t('home.alternativeAria', {
                  year: season,
                  system: alt.system,
                  winner: alt.champion.driverName,
                  real: realChampion.driverName,
                })}
              </span>
              <span aria-hidden="true" className="eyebrow">
                {t('home.championUnder', { system: alt.system })}
              </span>
              <span aria-hidden="true" className="col-start-1 flex items-center gap-3 sm:col-start-auto">
                <span
                  className="h-6 w-[3px] shrink-0"
                  style={{ backgroundColor: teamColor(alt.championConstructorId) }}
                />
                <span className="text-lg font-semibold tracking-tight text-text">
                  {getSurname(alt.champion.driverName)}
                </span>
                <span className="num text-sm text-accent-text">{formatPoints(alt.champion.points)}</span>
              </span>
              <span aria-hidden="true" className="num hidden text-xs text-muted sm:block">
                {t('home.realFinishLong', {
                  surname: getSurname(realChampion.driverName),
                  position: alt.realChampionPosition,
                })}
              </span>
              <span
                aria-hidden="true"
                className="row-span-2 row-start-1 col-start-2 self-center text-muted transition-transform group-hover:translate-x-1 group-hover:text-accent-text sm:col-start-auto sm:row-span-1 sm:row-start-auto"
              >
                →
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
