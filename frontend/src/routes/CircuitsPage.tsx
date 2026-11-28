import { useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useCircuits } from '../api/circuits'
import type { CircuitListItem, CircuitType } from '../api/types'
import { CircuitMap } from '../components/circuits/CircuitMap'
import { SimplePage } from '../components/layout/SiteChrome'
import { ErrorPanel } from '../components/season/ErrorPanel'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { circuitTypeLabel } from '../i18n/circuits'
import { useLocalizedPath } from '../i18n/useLocalizedPath'
import {
  alpha2ToFlag,
  formatCountryName,
  formatYearSpan,
  normalizeSearchText,
} from '../lib/format'

const CIRCUIT_TYPES: readonly CircuitType[] = ['RACE', 'ROAD', 'STREET']
const EMPTY_CIRCUITS: CircuitListItem[] = []

interface CountryOption {
  id: string
  label: string
  flag: string
}

export function CircuitsPage() {
  const { t } = useTranslation()
  const { lang, to } = useLocalizedPath()
  useDocumentTitle(t('circuitsIndex.title'))

  const circuitsQuery = useCircuits()
  const searchId = useId()
  const countryId = useId()

  const [query, setQuery] = useState('')
  const [selectedCountry, setSelectedCountry] = useState('')
  const [selectedType, setSelectedType] = useState<string>('')

  const circuits = circuitsQuery.data ?? EMPTY_CIRCUITS

  const countryNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const circuit of circuits) {
      if (circuit.countryId && !map.has(circuit.countryId)) {
        map.set(circuit.countryId, formatCountryName(circuit.countryId, circuit.countryAlpha2, lang))
      }
    }
    return map
  }, [circuits, lang])

  const countryOptions = useMemo<CountryOption[]>(() => {
    const seen = new Map<string, CountryOption>()
    for (const circuit of circuits) {
      const id = circuit.countryId
      if (!id || seen.has(id)) {
        continue
      }
      seen.set(id, {
        id,
        label: countryNameById.get(id) ?? id,
        flag: alpha2ToFlag(circuit.countryAlpha2),
      })
    }
    return Array.from(seen.values()).sort((a, b) => a.label.localeCompare(b.label, lang))
  }, [circuits, countryNameById, lang])

  const filteredCircuits = useMemo(() => {
    const normQuery = normalizeSearchText(query)
    return circuits.filter((circuit) => {
      if (selectedCountry && circuit.countryId !== selectedCountry) {
        return false
      }
      if (selectedType && circuit.type !== selectedType) {
        return false
      }
      if (normQuery.length > 0) {
        const country = circuit.countryId ? (countryNameById.get(circuit.countryId) ?? '') : ''
        const haystack = [circuit.name, circuit.placeName ?? '', country]
          .map(normalizeSearchText)
          .join(' ')
        if (!haystack.includes(normQuery)) {
          return false
        }
      }
      return true
    })
  }, [circuits, countryNameById, query, selectedCountry, selectedType])

  const hasFilters =
    query.trim().length > 0 || selectedCountry.length > 0 || selectedType.length > 0

  function clearFilters() {
    setQuery('')
    setSelectedCountry('')
    setSelectedType('')
  }

  return (
    <SimplePage>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10">
        <header className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">
            {t('circuitsIndex.title')}
          </h1>
          <p className="text-sm text-muted">{t('circuitsIndex.subtitle')}</p>
        </header>

        <section className="space-y-3 rounded-lg border border-border bg-surface p-3.5 sm:p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
            <div>
              <label htmlFor={searchId} className="sr-only">
                {t('circuitsIndex.searchLabel')}
              </label>
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('circuitsIndex.searchPlaceholder')}
                className="h-9 w-full rounded-lg border border-border bg-bg px-3 text-sm text-text placeholder:text-muted/75 transition-colors hover:border-[#363d48] focus:border-[#4b5563]"
              />
            </div>

            <div>
              <label htmlFor={countryId} className="sr-only">
                {t('circuitsIndex.countryLabel')}
              </label>
              <select
                id={countryId}
                aria-label={t('circuitsIndex.countryLabel')}
                value={selectedCountry}
                onChange={(event) => setSelectedCountry(event.target.value)}
                className="h-9 w-full cursor-pointer rounded-lg border border-border bg-bg px-3 text-sm text-text transition-colors hover:border-[#363d48]"
              >
                <option value="" className="bg-surface text-text">
                  {t('circuitsIndex.allCountries')}
                </option>
                {countryOptions.map((option) => (
                  <option key={option.id} value={option.id} className="bg-surface text-text">
                    {option.flag ? `${option.flag} ${option.label}` : option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label={t('circuitsIndex.typeLabel')}
              className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-bg p-1"
            >
              <button
                type="button"
                aria-pressed={selectedType === ''}
                onClick={() => setSelectedType('')}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  selectedType === ''
                    ? 'bg-surface-2 text-text ring-1 ring-inset ring-[#363d48]'
                    : 'text-muted hover:text-text'
                }`}
              >
                {t('circuitsIndex.allTypes')}
              </button>
              {CIRCUIT_TYPES.map((type) => {
                const isSelected = selectedType === type
                return (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedType(isSelected ? '' : type)}
                    className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'bg-surface-2 text-text ring-1 ring-inset ring-[#363d48]'
                        : 'text-muted hover:text-text'
                    }`}
                  >
                    {circuitTypeLabel(t, type)}
                  </button>
                )
              })}
            </div>

            <div className="flex items-center gap-3 text-xs text-muted">
              <span className="tabular-nums">
                {circuitsQuery.data
                  ? t('circuitsIndex.countLine', {
                      shown: filteredCircuits.length,
                      total: circuits.length,
                    })
                  : ''}
              </span>
              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="cursor-pointer rounded-md border border-border px-2.5 py-1 text-xs font-semibold text-text transition-colors hover:bg-surface-2"
                >
                  {t('circuitsIndex.clearFilters')}
                </button>
              )}
            </div>
          </div>
        </section>

        {circuitsQuery.isError ? (
          <ErrorPanel
            title={t('circuitsIndex.loadError')}
            detail=""
            onRetry={() => void circuitsQuery.refetch()}
          />
        ) : circuitsQuery.isPending ? (
          <CircuitsSkeleton />
        ) : filteredCircuits.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface px-4 py-10 text-center text-sm text-muted">
            <p className="m-0">{t('circuitsIndex.empty')}</p>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-3 cursor-pointer rounded-md border border-border bg-surface-2 px-3.5 py-1.5 text-xs font-semibold text-text transition-colors hover:border-[#3a4250]"
              >
                {t('circuitsIndex.clearFilters')}
              </button>
            )}
          </div>
        ) : (
          <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCircuits.map((circuit) => {
              const flag = alpha2ToFlag(circuit.countryAlpha2)
              const country = circuit.countryId ? (countryNameById.get(circuit.countryId) ?? '') : ''
              const placeLine = [circuit.placeName, country].filter(Boolean).join(', ')
              const years = formatYearSpan(circuit.firstYear, circuit.lastYear)
              return (
                <li key={circuit.id}>
                  <Link
                    to={to(`/circuit/${circuit.id}`)}
                    className="group flex h-full flex-col justify-between gap-3 rounded-lg border border-border bg-surface p-4 no-underline transition-colors hover:border-[#3a4250] hover:bg-surface-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          {flag && (
                            <span aria-hidden="true" className="shrink-0 text-base leading-none">
                              {flag}
                            </span>
                          )}
                          <span className="truncate text-sm font-bold text-text">
                            {circuit.name}
                          </span>
                        </div>
                        {placeLine && (
                          <p className="m-0 truncate text-xs text-muted">{placeLine}</p>
                        )}
                        {circuit.type && (
                          <span className="inline-block rounded border border-border bg-bg px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
                            {circuitTypeLabel(t, circuit.type)}
                          </span>
                        )}
                      </div>
                      <CircuitMap
                        layoutId={circuit.layoutId}
                        size={44}
                        className="h-11 w-11 text-muted/75 transition-colors group-hover:text-text"
                      />
                    </div>

                    <div className="flex items-center justify-between border-t border-border/70 pt-2.5 text-xs tabular-nums text-muted">
                      <span>{years}</span>
                      <span className="font-semibold text-text">
                        {t('circuitsIndex.races', { count: circuit.totalRacesHeld })}
                      </span>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </main>
    </SimplePage>
  )
}

function CircuitsSkeleton() {
  return (
    <div aria-busy="true" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 9 }, (_, idx) => (
        <div
          key={idx}
          className="h-28 rounded-lg border border-border bg-surface motion-safe:animate-pulse"
        />
      ))}
    </div>
  )
}
