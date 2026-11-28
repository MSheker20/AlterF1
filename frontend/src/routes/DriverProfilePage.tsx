import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { ApiError } from '../api/client'
import { useDriverProfile } from '../api/drivers'
import type { DriverProfileResponse } from '../api/types'
import { SimplePage } from '../components/layout/SiteChrome'
import { ErrorPanel } from '../components/season/ErrorPanel'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { normalizeScoringSystemId, systemLabel } from '../i18n/system'
import { useLocalizedPath } from '../i18n/useLocalizedPath'
import { alpha2ToFlag, formatCountryName, formatIsoDate, formatPoints } from '../lib/format'
import { teamColor } from '../lib/teamColors'

export function DriverProfilePage() {
  const { t } = useTranslation()
  const { lang, to } = useLocalizedPath()
  const { id } = useParams<{ id: string }>()
  const profileQuery = useDriverProfile(id)

  const driver = profileQuery.data
  useDocumentTitle(driver ? driver.name : t('driversIndex.title'))

  const isNotFound =
    profileQuery.isError &&
    profileQuery.error instanceof ApiError &&
    profileQuery.error.status === 404

  return (
    <SimplePage>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
        <div>
          <Link
            to={to('/drivers')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted no-underline transition-colors hover:text-text"
          >
            <span aria-hidden="true">←</span>
            <span>{t('driverProfile.backToList')}</span>
          </Link>
        </div>

        {isNotFound ? (
          <section className="max-w-lg space-y-4">
            <h1 className="text-2xl font-bold tracking-tight text-text">
              {t('driverProfile.notFoundTitle')}
            </h1>
            <p className="m-0 text-sm text-muted">
              {t('driverProfile.notFoundDetail', { id: id ?? '' })}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to={to('/drivers')}
                className="inline-flex items-center rounded-md border border-border bg-surface-2 px-4 py-2 text-xs font-semibold text-text no-underline transition-colors hover:border-[#3a4250]"
              >
                {t('driverProfile.backToList')}
              </Link>
              <Link
                to={to('/')}
                className="inline-flex items-center rounded-md border border-border px-4 py-2 text-xs font-semibold text-muted no-underline transition-colors hover:bg-surface-2 hover:text-text"
              >
                {t('page.backHome')}
              </Link>
            </div>
          </section>
        ) : profileQuery.isError ? (
          <ErrorPanel
            title={t('driverProfile.loadError')}
            detail={profileQuery.error instanceof Error ? profileQuery.error.message : ''}
            onRetry={() => void profileQuery.refetch()}
          />
        ) : profileQuery.isPending || !driver ? (
          <DriverProfileSkeleton />
        ) : (
          <DriverProfileContent driver={driver} lang={lang} />
        )}
      </main>
    </SimplePage>
  )
}

function DriverProfileContent({
  driver,
  lang,
}: {
  driver: DriverProfileResponse
  lang: 'en' | 'tr'
}) {
  const { t } = useTranslation()
  const { to } = useLocalizedPath()

  const flag = alpha2ToFlag(driver.nationalityAlpha2)
  // Intl first: the API's country name is English only.
  const nationality = driver.nationalityAlpha2
    ? formatCountryName(driver.nationalityCountryId, driver.nationalityAlpha2, lang)
    : driver.nationalityName || formatCountryName(driver.nationalityCountryId, null, lang)

  const realTitleYearSet = useMemo(
    () => new Set(driver.realChampionshipYears),
    [driver.realChampionshipYears],
  )

  const realCount = driver.career.championships
  const bestCount = useMemo(
    () => driver.championshipsBySystem.reduce((max, row) => Math.max(max, row.count), 0),
    [driver.championshipsBySystem],
  )
  const bestSystemsText = useMemo(() => {
    if (bestCount <= 0) {
      return ''
    }
    return driver.championshipsBySystem
      .filter((row) => row.count === bestCount)
      .map((row) => systemLabel(t, row.system))
      .join(', ')
  }, [bestCount, driver.championshipsBySystem, t])

  const anySystemHasTitles = bestCount > 0 || realCount > 0
  const hasAnyAltTitle = driver.championshipsBySystem.some((row) =>
    row.years.some((year) => !realTitleYearSet.has(year)),
  )

  const statTiles = [
    {
      label: t('driverProfile.statChampionships'),
      value: String(driver.career.championships),
      highlight: driver.career.championships > 0,
    },
    { label: t('driverProfile.statStarts'), value: String(driver.career.raceStarts), highlight: false },
    { label: t('driverProfile.statWins'), value: String(driver.career.wins), highlight: false },
    { label: t('driverProfile.statPodiums'), value: String(driver.career.podiums), highlight: false },
    { label: t('driverProfile.statPoles'), value: String(driver.career.poles), highlight: false },
    {
      label: t('driverProfile.statFastestLaps'),
      value: String(driver.career.fastestLaps),
      highlight: false,
    },
    {
      label: t('driverProfile.statPoints'),
      value: formatPoints(driver.career.points),
      highlight: false,
    },
  ]

  return (
    <>
      <header className="space-y-4 rounded-lg border border-border bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              {flag && (
                <span aria-hidden="true" className="text-2xl leading-none">
                  {flag}
                </span>
              )}
              <h1 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">
                {driver.name}
              </h1>
              {driver.abbreviation && (
                <span className="rounded border border-border bg-bg px-1.5 py-0.5 text-xs font-extrabold uppercase tracking-wider text-muted">
                  {driver.abbreviation}
                </span>
              )}
            </div>
            {driver.fullName && driver.fullName !== driver.name && (
              <p className="m-0 text-sm text-muted">{driver.fullName}</p>
            )}
            {nationality && <p className="m-0 text-xs font-medium text-muted">{nationality}</p>}
          </div>

          {driver.permanentNumber && (
            <div className="inline-flex items-center rounded-lg border border-accent/40 bg-accent/10 px-3 py-1.5 text-xl font-extrabold tabular-nums tracking-tight text-accent-text">
              {t('driverProfile.permanentNumber', { number: driver.permanentNumber })}
            </div>
          )}
        </div>

        {(driver.dateOfBirth || driver.dateOfDeath || driver.placeOfBirth) && (
          <dl className="m-0 flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-3.5 text-xs">
            {driver.dateOfBirth && (
              <div className="flex items-baseline gap-1.5">
                <dt className="font-semibold uppercase tracking-wider text-muted">
                  {t('driverProfile.born')}
                </dt>
                <dd className="m-0 text-text tabular-nums">
                  {formatIsoDate(driver.dateOfBirth, lang)}
                </dd>
              </div>
            )}
            {driver.dateOfDeath && (
              <div className="flex items-baseline gap-1.5">
                <dt className="font-semibold uppercase tracking-wider text-muted">
                  {t('driverProfile.died')}
                </dt>
                <dd className="m-0 text-text tabular-nums">
                  {formatIsoDate(driver.dateOfDeath, lang)}
                </dd>
              </div>
            )}
            {driver.placeOfBirth && (
              <div className="flex items-baseline gap-1.5">
                <dt className="font-semibold uppercase tracking-wider text-muted">
                  {t('driverProfile.birthPlace')}
                </dt>
                <dd className="m-0 text-text">{driver.placeOfBirth}</dd>
              </div>
            )}
          </dl>
        )}
      </header>

      <section aria-labelledby="career-heading" className="space-y-3">
        <h2
          id="career-heading"
          className="text-xs font-bold uppercase tracking-wider text-muted"
        >
          {t('driverProfile.careerHeading')}
        </h2>
        <dl className="m-0 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {statTiles.map((tile) => (
            <div
              key={tile.label}
              className="rounded-lg border border-border bg-surface px-3.5 py-3"
            >
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                {tile.label}
              </dt>
              <dd
                className={`m-0 mt-1 text-xl font-bold tabular-nums ${
                  tile.highlight ? 'text-gold' : 'text-text'
                }`}
              >
                {tile.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="systems-heading" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="systems-heading"
            className="text-base font-bold tracking-tight text-text sm:text-lg"
          >
            {t('driverProfile.systemsHeading')}
          </h2>
          <p className="m-0 text-xs font-semibold tabular-nums text-muted">
            {bestCount > 0
              ? t('driverProfile.systemsSummary', {
                  real: realCount,
                  best: bestCount,
                  systems: bestSystemsText,
                })
              : t('driverProfile.systemsSummaryNone', { real: realCount })}
          </p>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border bg-bg">
          <table
            aria-labelledby="systems-heading"
            className="w-full min-w-[460px] border-collapse text-left text-sm"
          >
            <thead className="bg-surface text-xs uppercase tracking-wider text-muted">
              <tr>
                <th scope="col" className="w-36 px-4 py-2.5 font-semibold">
                  {t('driverProfile.colSystem')}
                </th>
                <th scope="col" className="w-28 px-4 py-2.5 text-right font-semibold">
                  {t('driverProfile.colTitles')}
                </th>
                <th scope="col" className="px-4 py-2.5 font-semibold">
                  {t('driverProfile.colYears')}
                </th>
              </tr>
            </thead>
            <tbody>
              {driver.championshipsBySystem.map((row) => {
                const normalizedId = normalizeScoringSystemId(row.system)
                const label = systemLabel(t, normalizedId)
                const delta = row.count - realCount
                return (
                  <tr key={row.system} className="border-t border-border/80">
                    <th scope="row" className="px-4 py-3 font-semibold tabular-nums text-text">
                      {t('driverProfile.systemRulesLabel', { system: label })}
                    </th>
                    <td className="px-4 py-3 text-right tabular-nums">
                      <span
                        className={`text-base font-bold ${
                          row.count > 0 ? 'text-gold' : 'text-muted'
                        }`}
                      >
                        {row.count}
                      </span>
                      {delta !== 0 && (
                        <span
                          className={`ml-1.5 text-xs font-bold ${
                            delta > 0 ? 'text-ok' : 'text-err'
                          }`}
                        >
                          {delta > 0 ? `+${delta}` : String(delta)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {row.years.length === 0 ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {row.years.map((year) => {
                            const isRealTitle = realTitleYearSet.has(year)
                            return (
                              <Link
                                key={year}
                                to={to(`/season/${year}?system=${normalizedId}`)}
                                aria-label={`${t('driverProfile.yearLinkAria', { year, system: label })} (${
                                  isRealTitle
                                    ? t('driverProfile.realTitleSrOnly')
                                    : t('driverProfile.altTitleSrOnly')
                                })`}
                                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs tabular-nums no-underline transition-colors ${
                                  isRealTitle
                                    ? 'border-gold/55 bg-gold/15 font-bold text-gold hover:bg-gold/25'
                                    : 'border-accent/45 bg-accent/12 font-semibold text-accent-text hover:bg-accent/20'
                                }`}
                              >
                                {year}
                              </Link>
                            )
                          })}
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {anySystemHasTitles && (
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
            {driver.realChampionshipYears.length > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 rounded-sm border border-gold/60 bg-gold/25"
                />
                <span>{t('driverProfile.legendReal')}</span>
              </span>
            )}
            {hasAnyAltTitle && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 rounded-sm border border-accent/60 bg-accent/20"
                />
                <span>{t('driverProfile.legendAlternative')}</span>
              </span>
            )}
          </div>
        )}
      </section>

      <section aria-labelledby="seasons-heading" className="space-y-3">
        <h2
          id="seasons-heading"
          className="text-base font-bold tracking-tight text-text sm:text-lg"
        >
          {t('driverProfile.seasonsHeading')}
        </h2>

        {driver.seasons.length === 0 ? (
          <p className="m-0 text-sm text-muted">{t('driverProfile.seasonsEmpty')}</p>
        ) : (
          <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {driver.seasons.map((season) => {
              const isRealTitle = realTitleYearSet.has(season.year)
              return (
                <li
                  key={season.year}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3.5 py-2.5"
                >
                  <Link
                    to={to(`/season/${season.year}`)}
                    className={`shrink-0 text-sm font-bold tabular-nums no-underline transition-colors hover:underline ${
                      isRealTitle ? 'text-gold' : 'text-text'
                    }`}
                  >
                    {season.year}
                  </Link>
                  <div className="flex min-w-0 flex-wrap justify-end gap-1.5">
                    {season.constructors.map((constructor) => (
                      <span
                        key={constructor.id}
                        className="inline-flex items-center gap-1.5 rounded bg-bg px-2 py-0.5 text-xs font-medium text-text"
                      >
                        <span
                          aria-hidden="true"
                          className="h-3 w-1 shrink-0 rounded-[1px]"
                          style={{ backgroundColor: teamColor(constructor.id) }}
                        />
                        <span className="truncate">{constructor.name}</span>
                      </span>
                    ))}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </>
  )
}

function DriverProfileSkeleton() {
  return (
    <div aria-busy="true" className="space-y-6">
      <div className="h-32 rounded-lg border border-border bg-surface motion-safe:animate-pulse" />
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
        {Array.from({ length: 7 }, (_, idx) => (
          <div
            key={idx}
            className="h-20 rounded-lg border border-border bg-surface motion-safe:animate-pulse"
          />
        ))}
      </div>
      <div className="h-56 rounded-lg border border-border bg-surface motion-safe:animate-pulse" />
    </div>
  )
}
