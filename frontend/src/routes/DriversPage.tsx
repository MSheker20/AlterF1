import { useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useDrivers } from '../api/drivers'
import type { DriverListItem } from '../api/types'
import { SimplePage } from '../components/layout/SiteChrome'
import { ErrorPanel } from '../components/season/ErrorPanel'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useLocalizedPath } from '../i18n/useLocalizedPath'
import {
  alpha2ToFlag,
  formatCountryName,
  formatYearSpan,
  getInitialLetter,
  getLastNameInitial,
  normalizeSearchText,
} from '../lib/format'

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
const EMPTY_DRIVERS: DriverListItem[] = []

function driverGroupLetter(driver: DriverListItem): string {
  const lastName = driver.lastName?.trim()
  return lastName ? getInitialLetter(lastName) : getLastNameInitial(driver.name)
}

interface NationalityOption {
  id: string
  label: string
  flag: string
}

export function DriversPage() {
  const { t } = useTranslation()
  const { lang, to } = useLocalizedPath()
  useDocumentTitle(t('driversIndex.title'))

  const driversQuery = useDrivers()
  const searchId = useId()
  const nationalityId = useId()

  const [query, setQuery] = useState('')
  const [selectedNationality, setSelectedNationality] = useState('')
  const [selectedLetter, setSelectedLetter] = useState('')

  const drivers = driversQuery.data ?? EMPTY_DRIVERS

  const countryNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const driver of drivers) {
      if (driver.nationalityCountryId && !map.has(driver.nationalityCountryId)) {
        map.set(
          driver.nationalityCountryId,
          formatCountryName(driver.nationalityCountryId, driver.nationalityAlpha2, lang),
        )
      }
    }
    return map
  }, [drivers, lang])

  const nationalityOptions = useMemo<NationalityOption[]>(() => {
    const seen = new Map<string, NationalityOption>()
    for (const driver of drivers) {
      const id = driver.nationalityCountryId
      if (!id || seen.has(id)) {
        continue
      }
      seen.set(id, {
        id,
        label: countryNameById.get(id) ?? id,
        flag: alpha2ToFlag(driver.nationalityAlpha2),
      })
    }
    return Array.from(seen.values()).sort((a, b) => a.label.localeCompare(b.label, lang))
  }, [countryNameById, drivers, lang])

  const availableLetters = useMemo(() => {
    const letters = new Set<string>()
    for (const driver of drivers) {
      letters.add(driverGroupLetter(driver))
    }
    return letters
  }, [drivers])

  const filteredDrivers = useMemo(() => {
    const normQuery = normalizeSearchText(query)
    return drivers.filter((driver) => {
      if (selectedNationality && driver.nationalityCountryId !== selectedNationality) {
        return false
      }
      if (selectedLetter && driverGroupLetter(driver) !== selectedLetter) {
        return false
      }
      if (normQuery.length > 0) {
        const country = driver.nationalityCountryId
          ? (countryNameById.get(driver.nationalityCountryId) ?? '')
          : ''
        const haystack = [driver.name, driver.lastName ?? '', driver.abbreviation ?? '', country]
          .map(normalizeSearchText)
          .join(' ')
        if (!haystack.includes(normQuery)) {
          return false
        }
      }
      return true
    })
  }, [countryNameById, drivers, query, selectedLetter, selectedNationality])

  const groupedDrivers = useMemo(() => {
    const groups = new Map<string, DriverListItem[]>()
    for (const driver of filteredDrivers) {
      const letter = driverGroupLetter(driver)
      const list = groups.get(letter)
      if (list) {
        list.push(driver)
      } else {
        groups.set(letter, [driver])
      }
    }
    for (const list of groups.values()) {
      list.sort(
        (a, b) =>
          (a.lastName ?? '').localeCompare(b.lastName ?? '', lang) ||
          a.name.localeCompare(b.name, lang),
      )
    }
    return Array.from(groups.entries()).sort(([a], [b]) => {
      if (a === '#') return 1
      if (b === '#') return -1
      return a.localeCompare(b, 'en')
    })
  }, [filteredDrivers, lang])

  const hasFilters =
    query.trim().length > 0 || selectedNationality.length > 0 || selectedLetter.length > 0

  function clearFilters() {
    setQuery('')
    setSelectedNationality('')
    setSelectedLetter('')
  }

  return (
    <SimplePage>
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
        <header className="flex flex-col gap-2">
          <h1 className="m-0 text-[clamp(2rem,5vw,3.5rem)] leading-[1.02] font-bold tracking-[-0.04em] text-text">
            {t('driversIndex.title')}
          </h1>
          <p className="m-0 text-sm leading-relaxed text-muted sm:text-base">{t('driversIndex.subtitle')}</p>
        </header>

        <section className="space-y-3 rounded-lg border border-border bg-surface p-3.5 sm:p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
            <div>
              <label htmlFor={searchId} className="sr-only">
                {t('driversIndex.searchLabel')}
              </label>
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('driversIndex.searchPlaceholder')}
                className="h-9 w-full rounded-lg border border-border bg-bg px-3 text-sm text-text placeholder:text-muted/75 transition-colors hover:border-border-strong focus:border-border-strong"
              />
            </div>

            <div>
              <label htmlFor={nationalityId} className="sr-only">
                {t('driversIndex.nationalityLabel')}
              </label>
              <select
                id={nationalityId}
                aria-label={t('driversIndex.nationalityLabel')}
                value={selectedNationality}
                onChange={(event) => setSelectedNationality(event.target.value)}
                className="h-9 w-full cursor-pointer rounded-lg border border-border bg-bg px-3 text-sm text-text transition-colors hover:border-border-strong"
              >
                <option value="" className="bg-surface text-text">
                  {t('driversIndex.allNationalities')}
                </option>
                {nationalityOptions.map((option) => (
                  <option key={option.id} value={option.id} className="bg-surface text-text">
                    {option.flag ? `${option.flag} ${option.label}` : option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div
            role="group"
            aria-label={t('driversIndex.letterNavAria')}
            className="flex flex-wrap items-center gap-1"
          >
            <button
              type="button"
              aria-pressed={selectedLetter === ''}
              onClick={() => setSelectedLetter('')}
              className={`num h-7 cursor-pointer rounded-md border px-2 text-xs font-medium transition-colors active:translate-y-px ${
                selectedLetter === ''
                  ? 'border-accent bg-accent/10 text-accent-text'
                  : 'border-border bg-bg text-muted hover:border-border-strong hover:text-text'
              }`}
            >
              {t('driversIndex.allLetters')}
            </button>
            {ALPHABET.map((letter) => {
              const hasEntries = availableLetters.has(letter)
              const isSelected = selectedLetter === letter
              return (
                <button
                  key={letter}
                  type="button"
                  disabled={!hasEntries}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedLetter(isSelected ? '' : letter)}
                  className={`num inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border text-xs font-medium transition-colors active:translate-y-px disabled:cursor-not-allowed disabled:opacity-30 ${
                    isSelected
                      ? 'border-accent bg-accent/10 text-accent-text'
                      : 'border-border bg-bg text-muted hover:border-border-strong hover:text-text'
                  }`}
                >
                  {letter}
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span className="num">
              {driversQuery.data
                ? t('driversIndex.countLine', {
                    shown: filteredDrivers.length,
                    total: drivers.length,
                  })
                : ''}
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-9 cursor-pointer items-center rounded-md border border-border bg-surface px-3.5 text-xs font-medium text-text transition-colors hover:border-border-strong hover:bg-surface-2 active:translate-y-px"
              >
                {t('driversIndex.clearFilters')}
              </button>
            )}
          </div>
        </section>

        {driversQuery.isError ? (
          <ErrorPanel
            title={t('driversIndex.loadError')}
            detail=""
            onRetry={() => void driversQuery.refetch()}
          />
        ) : driversQuery.isPending ? (
          <DriversSkeleton />
        ) : filteredDrivers.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface px-4 py-10 text-center text-sm text-muted">
            <p className="m-0">{t('driversIndex.empty')}</p>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-3 inline-flex h-9 cursor-pointer items-center rounded-md border border-border bg-surface px-3.5 text-xs font-medium text-text transition-colors hover:border-border-strong hover:bg-surface-2 active:translate-y-px"
              >
                {t('driversIndex.clearFilters')}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {groupedDrivers.map(([letter, group]) => (
              <section key={letter} aria-labelledby={`drivers-group-${letter}`} className="space-y-2.5">
                <h2
                  id={`drivers-group-${letter}`}
                  className="eyebrow border-b border-border pb-2"
                >
                  {letter}
                </h2>
                <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
                  {group.map((driver) => {
                    const flag = alpha2ToFlag(driver.nationalityAlpha2)
                    const years = formatYearSpan(driver.firstYear, driver.lastYear)
                    return (
                      <li key={driver.id}>
                        <Link
                          to={to(`/driver/${driver.id}`)}
                          className="group flex h-full items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3.5 py-2.5 no-underline transition-colors hover:border-border-strong hover:bg-surface-2"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {flag && (
                              <span aria-hidden="true" className="shrink-0 text-base leading-none">
                                {flag}
                              </span>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-sm font-semibold text-text">
                                  {driver.name}
                                </span>
                                {driver.abbreviation && (
                                  <span className="num shrink-0 rounded border border-border bg-bg px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted">
                                    {driver.abbreviation}
                                  </span>
                                )}
                              </div>
                              <span className="num block text-xs text-muted">{years}</span>
                            </div>
                          </div>

                          {driver.championships > 0 && (
                            <span className="num shrink-0 rounded-md border border-gold/45 bg-gold/12 px-2 py-0.5 text-[11px] font-semibold text-gold">
                              {t('driversIndex.titles', { count: driver.championships })}
                            </span>
                          )}
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </main>
    </SimplePage>
  )
}

function DriversSkeleton() {
  return (
    <div aria-busy="true" className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 12 }, (_, idx) => (
        <div
          key={idx}
          className="h-14 rounded-lg border border-border bg-surface motion-safe:animate-pulse"
        />
      ))}
    </div>
  )
}
