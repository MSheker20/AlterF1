import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { useCircuitDetail } from '../api/circuits'
import { ApiError } from '../api/client'
import type { CircuitDetailResponse } from '../api/types'
import { CircuitMap } from '../components/circuits/CircuitMap'
import { SimplePage } from '../components/layout/SiteChrome'
import { ErrorPanel } from '../components/season/ErrorPanel'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { circuitDirectionLabel, circuitTypeLabel } from '../i18n/circuits'
import { useLocalizedPath } from '../i18n/useLocalizedPath'
import { alpha2ToFlag, formatCountryName, formatDecimal, formatYearRanges } from '../lib/format'
import { teamColor } from '../lib/teamColors'

export function CircuitPage() {
  const { t } = useTranslation()
  const { lang, to } = useLocalizedPath()
  const { id } = useParams<{ id: string }>()
  const circuitQuery = useCircuitDetail(id)

  const circuit = circuitQuery.data
  useDocumentTitle(circuit ? circuit.name : t('circuitsIndex.title'))

  const isNotFound =
    circuitQuery.isError &&
    circuitQuery.error instanceof ApiError &&
    circuitQuery.error.status === 404

  return (
    <SimplePage>
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
        <div>
          <Link
            to={to('/circuits')}
            className="group inline-flex items-center gap-1.5 text-xs font-medium text-muted no-underline transition-colors hover:text-text"
          >
            <span aria-hidden="true" className="transition-transform group-hover:-translate-x-1">←</span>
            <span>{t('circuitDetail.backToList')}</span>
          </Link>
        </div>

        {isNotFound ? (
          <section className="flex max-w-lg flex-col gap-4">
            <h1 className="m-0 text-3xl font-bold tracking-[-0.03em] text-text sm:text-4xl">
              {t('circuitDetail.notFoundTitle')}
            </h1>
            <p className="m-0 text-sm leading-relaxed text-muted sm:text-base">
              {t('circuitDetail.notFoundDetail', { id: id ?? '' })}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to={to('/circuits')}
                className="inline-flex h-9 items-center rounded-md border border-border bg-surface px-4 text-xs font-medium text-text no-underline transition-colors hover:border-border-strong hover:bg-surface-2 active:translate-y-px"
              >
                {t('circuitDetail.backToList')}
              </Link>
              <Link
                to={to('/')}
                className="inline-flex h-9 items-center rounded-md border border-border bg-surface px-4 text-xs font-medium text-muted no-underline transition-colors hover:border-border-strong hover:bg-surface-2 hover:text-text active:translate-y-px"
              >
                {t('page.backHome')}
              </Link>
            </div>
          </section>
        ) : circuitQuery.isError ? (
          <ErrorPanel
            title={t('circuitDetail.loadError')}
            detail={circuitQuery.error instanceof Error ? circuitQuery.error.message : ''}
            onRetry={() => void circuitQuery.refetch()}
          />
        ) : circuitQuery.isPending || !circuit ? (
          <CircuitDetailSkeleton />
        ) : (
          <CircuitDetailContent circuit={circuit} lang={lang} />
        )}
      </main>
    </SimplePage>
  )
}

function CircuitDetailContent({
  circuit,
  lang,
}: {
  circuit: CircuitDetailResponse
  lang: 'en' | 'tr'
}) {
  const { t } = useTranslation()
  const { to } = useLocalizedPath()

  const flag = alpha2ToFlag(circuit.countryAlpha2)
  const country =
    circuit.countryAlpha2
      ? formatCountryName(circuit.countryId, circuit.countryAlpha2, lang)
      : circuit.countryName || formatCountryName(circuit.countryId, null, lang)
  const placeLine = [circuit.placeName, country].filter(Boolean).join(', ')

  const factTiles = [
    {
      label: t('circuitDetail.factType'),
      value: circuitTypeLabel(t, circuit.type),
    },
    {
      label: t('circuitDetail.factDirection'),
      value: circuitDirectionLabel(t, circuit.direction),
    },
    {
      label: t('circuitDetail.factLength'),
      value:
        circuit.length !== null
          ? t('circuitDetail.lengthKm', { length: formatDecimal(circuit.length, 3) })
          : '—',
    },
    {
      label: t('circuitDetail.factTurns'),
      value: circuit.turns !== null ? String(circuit.turns) : '—',
    },
    {
      label: t('circuitDetail.factRacesHeld'),
      value: String(circuit.totalRacesHeld),
    },
  ]

  return (
    <>
      <header className="flex flex-col gap-5 rounded-lg border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            {flag && (
              <span aria-hidden="true" className="text-2xl leading-none">
                {flag}
              </span>
            )}
            <h1 className="m-0 text-[clamp(2rem,5vw,3.5rem)] leading-[1.02] font-bold tracking-[-0.04em] text-text">
              {circuit.name}
            </h1>
          </div>
          {circuit.fullName && circuit.fullName !== circuit.name && (
            <p className="m-0 text-sm text-muted">{circuit.fullName}</p>
          )}
          {placeLine && <p className="m-0 text-xs font-medium text-muted">{placeLine}</p>}

          {circuit.previousNames && (
            <dl className="m-0 border-t border-border pt-3 text-xs">
              <div className="flex flex-wrap items-baseline gap-1.5">
                <dt className="eyebrow">
                  {t('circuitDetail.factPreviousNames')}:
                </dt>
                <dd className="m-0 text-text">{circuit.previousNames}</dd>
              </div>
            </dl>
          )}
        </div>

        <CircuitMap
          layoutId={circuit.currentLayoutId}
          size={144}
          className="h-28 w-28 self-center text-accent sm:h-36 sm:w-36"
          title={t('circuitDetail.layoutMapAria', { name: circuit.name })}
        />
      </header>

      <section aria-labelledby="facts-heading" className="flex flex-col gap-3">
        <h2 id="facts-heading" className="eyebrow m-0">
          {t('circuitDetail.factsHeading')}
        </h2>
        <dl className="m-0 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {factTiles.map((tile) => (
            <div
              key={tile.label}
              className="rounded-lg border border-border bg-surface px-3.5 py-3"
            >
              <dt className="eyebrow">
                {tile.label}
              </dt>
              <dd className="num m-0 mt-1.5 text-base font-semibold text-text sm:text-lg">
                {tile.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {circuit.layouts.length > 0 && (
        <section aria-labelledby="layouts-heading" className="flex flex-col gap-3">
          <h2 id="layouts-heading" className="eyebrow m-0">
            {t('circuitDetail.layoutsHeading')}
          </h2>
          <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {circuit.layouts.map((layout) => {
              const isCurrent =
                circuit.layouts.length > 1 && circuit.currentLayoutId === layout.id
              const yearsText = formatYearRanges(layout.years)
              return (
                <li
                  key={layout.id}
                  className="flex items-center gap-4 rounded-lg border border-border bg-surface p-4"
                >
                  <CircuitMap
                    layoutId={layout.id}
                    size={68}
                    className={`h-16 w-16 sm:h-[68px] sm:w-[68px] ${
                      circuit.currentLayoutId === layout.id ? 'text-accent' : 'text-text/80'
                    }`}
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="num text-sm font-semibold text-text">
                        {yearsText || '—'}
                      </span>
                      {isCurrent && (
                        <span className="rounded border border-accent/40 bg-accent/10 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-accent-text">
                          {t('circuitDetail.layoutCurrent')}
                        </span>
                      )}
                    </div>
                    <dl className="num m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      {layout.length !== null && (
                        <div>
                          <dt className="sr-only">{t('circuitDetail.factLength')}</dt>
                          <dd className="m-0 font-medium text-text">
                            {t('circuitDetail.lengthKm', {
                              length: formatDecimal(layout.length, 3),
                            })}
                          </dd>
                        </div>
                      )}
                      {layout.turns !== null && (
                        <div>
                          <dt className="sr-only">{t('circuitDetail.factTurns')}</dt>
                          <dd className="m-0">
                            {t('circuitDetail.layoutTurns', { count: layout.turns })}
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt className="sr-only">{t('circuitDetail.factRacesHeld')}</dt>
                        <dd className="m-0">
                          {t('circuitDetail.layoutRaces', { count: layout.raceCount })}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <section
          aria-labelledby="top-drivers-heading"
          className="rounded-lg border border-border bg-surface p-4"
        >
          <h2
            id="top-drivers-heading"
            className="eyebrow mt-0 mb-3"
          >
            {t('circuitDetail.topDriversHeading')}
          </h2>
          {circuit.topDrivers.length === 0 ? (
            <p className="m-0 text-xs text-muted">{t('circuitDetail.noTopEntries')}</p>
          ) : (
            <ol className="m-0 list-none p-0">
              {circuit.topDrivers.map((entry, idx) => (
                <li
                  key={entry.driverId}
                  className="flex items-center justify-between gap-3 border-b border-border-soft px-2 py-2.5 text-sm transition-colors last:border-b-0 hover:bg-surface-2"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`num w-4 text-right text-xs font-semibold ${
                        idx === 0 ? 'text-gold' : 'text-muted'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <Link
                      to={to(`/driver/${entry.driverId}`)}
                      className="truncate font-semibold text-text underline decoration-border-strong underline-offset-4 transition-colors hover:text-accent-text hover:decoration-accent"
                    >
                      {entry.driverName}
                    </Link>
                  </span>
                  <span className="num shrink-0 text-xs font-semibold text-muted">
                    {t('circuitDetail.wins', { count: entry.wins })}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section
          aria-labelledby="top-constructors-heading"
          className="rounded-lg border border-border bg-surface p-4"
        >
          <h2
            id="top-constructors-heading"
            className="eyebrow mt-0 mb-3"
          >
            {t('circuitDetail.topConstructorsHeading')}
          </h2>
          {circuit.topConstructors.length === 0 ? (
            <p className="m-0 text-xs text-muted">{t('circuitDetail.noTopEntries')}</p>
          ) : (
            <ol className="m-0 list-none p-0">
              {circuit.topConstructors.map((entry, idx) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-3 border-b border-border-soft px-2 py-2.5 text-sm transition-colors last:border-b-0 hover:bg-surface-2"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`num w-4 text-right text-xs font-semibold ${
                        idx === 0 ? 'text-gold' : 'text-muted'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span
                      aria-hidden="true"
                      className="h-4 w-[3px] shrink-0"
                      style={{ backgroundColor: teamColor(entry.id) }}
                    />
                    <span className="truncate font-semibold text-text">{entry.name}</span>
                  </span>
                  <span className="num shrink-0 text-xs font-semibold text-muted">
                    {t('circuitDetail.wins', { count: entry.wins })}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section aria-labelledby="races-heading" className="flex flex-col gap-3">
        <h2
          id="races-heading"
          className="m-0 text-2xl font-bold tracking-[-0.03em] text-text sm:text-3xl"
        >
          {t('circuitDetail.racesHeading')}
        </h2>

        {circuit.races.length === 0 ? (
          <p className="m-0 text-sm text-muted">{t('circuitDetail.racesEmpty')}</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border bg-surface">
            <table
              aria-labelledby="races-heading"
              className="w-full min-w-[520px] border-collapse text-left text-sm"
            >
              <thead className="border-b border-border bg-surface">
                <tr>
                  <th scope="col" className="eyebrow w-20 px-4 py-3">
                    {t('circuitDetail.colYear')}
                  </th>
                  <th scope="col" className="eyebrow w-16 px-3 py-3">
                    {t('circuitDetail.colRound')}
                  </th>
                  <th scope="col" className="eyebrow px-4 py-3">
                    {t('circuitDetail.colGrandPrix')}
                  </th>
                  <th scope="col" className="eyebrow px-4 py-3">
                    {t('circuitDetail.colWinner')}
                  </th>
                  <th scope="col" className="eyebrow px-4 py-3">
                    {t('circuitDetail.colConstructor')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {circuit.races.map((race) => (
                  <tr
                    key={`${race.year}-${race.round}`}
                    className="border-b border-border-soft transition-colors last:border-b-0 hover:bg-surface-2"
                  >
                    <th scope="row" className="num px-4 py-2.5 font-semibold">
                      <Link
                        to={to(`/season/${race.year}`)}
                        className="text-text underline decoration-border-strong underline-offset-4 transition-colors hover:text-accent-text hover:decoration-accent"
                      >
                        {race.year}
                      </Link>
                    </th>
                    <td className="num px-3 py-2.5 text-xs font-medium text-muted">
                      {t('circuitDetail.roundBadge', { round: race.round })}
                    </td>
                    <td className="px-4 py-2.5 text-text">
                      <span className="inline-flex items-center gap-2">
                        {circuit.layouts.length > 1 && (
                          <CircuitMap
                            layoutId={race.layoutId}
                            size={18}
                            className="h-[18px] w-[18px] text-muted"
                          />
                        )}
                        <span>{race.grandPrixName}</span>
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      {(() => {
                        const winners = race.winner
                          ? [race.winner, ...(race.coWinners ?? [])]
                          : (race.coWinners ?? [])
                        if (winners.length === 0) {
                          return <span className="text-muted">—</span>
                        }
                        return (
                          <span>
                            {winners.map((driver, idx) => (
                              <Fragment key={`${driver.driverId}-${idx}`}>
                                {idx > 0 && <span className="text-muted"> / </span>}
                                <Link
                                  to={to(`/driver/${driver.driverId}`)}
                                  className="font-semibold text-text underline decoration-border-strong underline-offset-4 transition-colors hover:text-accent-text hover:decoration-accent"
                                >
                                  {driver.driverName}
                                </Link>
                              </Fragment>
                            ))}
                          </span>
                        )
                      })()}
                    </td>
                    <td className="px-4 py-2.5 text-muted">
                      {race.winnerConstructor ? (
                        <span className="inline-flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="h-3.5 w-[3px] shrink-0"
                            style={{ backgroundColor: teamColor(race.winnerConstructor.id) }}
                          />
                          <span className="text-text">{race.winnerConstructor.name}</span>
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}

function CircuitDetailSkeleton() {
  return (
    <div aria-busy="true" className="space-y-6">
      <div className="h-28 rounded-lg border border-border bg-surface motion-safe:animate-pulse" />
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, idx) => (
          <div
            key={idx}
            className="h-20 rounded-lg border border-border bg-surface motion-safe:animate-pulse"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="h-56 rounded-lg border border-border bg-surface motion-safe:animate-pulse" />
        <div className="h-56 rounded-lg border border-border bg-surface motion-safe:animate-pulse" />
      </div>
    </div>
  )
}
