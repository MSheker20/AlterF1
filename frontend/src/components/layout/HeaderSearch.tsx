import { useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useCircuits } from '../../api/circuits'
import { useDrivers } from '../../api/drivers'
import { useLocalizedPath } from '../../i18n/useLocalizedPath'
import {
  alpha2ToFlag,
  formatCountryName,
  formatYearSpan,
  normalizeSearchText,
} from '../../lib/format'

interface SearchResultItem {
  key: string
  kind: 'driver' | 'circuit'
  name: string
  subtitle: string
  flag: string
  path: string
  score: number
}

const MAX_DRIVERS = 6
const MAX_CIRCUITS = 6

function matchScore(target: string, query: string): number {
  if (!target) {
    return 0
  }
  if (target === query) {
    return 4
  }
  if (target.startsWith(query)) {
    return 3
  }
  if (target.split(/[\s-]+/).some((part) => part.startsWith(query))) {
    return 2
  }
  if (target.includes(query)) {
    return 1
  }
  return 0
}

/**
 * Header combobox searching both drivers and circuits client-side.
 * Fetches /drivers and /circuits once, lazily on first focus or input.
 */
export function HeaderSearch({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  const { lang, to } = useLocalizedPath()
  const navigate = useNavigate()

  const inputId = useId()
  const listboxId = useId()
  const containerRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const [activated, setActivated] = useState(false)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)

  const driversQuery = useDrivers({ enabled: activated })
  const circuitsQuery = useCircuits({ enabled: activated })

  const normalizedQuery = normalizeSearchText(query)

  const results = useMemo<SearchResultItem[]>(() => {
    if (normalizedQuery.length === 0) {
      return []
    }

    const driverMatches: SearchResultItem[] = []
    for (const driver of driversQuery.data ?? []) {
      const country = formatCountryName(driver.nationalityCountryId, driver.nationalityAlpha2, lang)
      const bestScore = Math.max(
        matchScore(normalizeSearchText(driver.name), normalizedQuery),
        matchScore(normalizeSearchText(driver.abbreviation ?? ''), normalizedQuery),
        matchScore(normalizeSearchText(country), normalizedQuery),
      )
      if (bestScore > 0) {
        const years = formatYearSpan(driver.firstYear, driver.lastYear)
        driverMatches.push({
          key: `driver:${driver.id}`,
          kind: 'driver',
          name: driver.name,
          subtitle: driver.abbreviation ? `${driver.abbreviation} · ${years}` : years,
          flag: alpha2ToFlag(driver.nationalityAlpha2),
          path: `/driver/${driver.id}`,
          // Among equal matches, champions and recent drivers first (Lewis before Duncan Hamilton).
          score: bestScore * 100_000 + driver.championships * 10_000 + (driver.lastYear ?? 0),
        })
      }
    }
    driverMatches.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, lang))

    const circuitMatches: SearchResultItem[] = []
    for (const circuit of circuitsQuery.data ?? []) {
      const country = formatCountryName(circuit.countryId, circuit.countryAlpha2, lang)
      const bestScore = Math.max(
        matchScore(normalizeSearchText(circuit.name), normalizedQuery),
        matchScore(normalizeSearchText(circuit.placeName ?? ''), normalizedQuery),
        matchScore(normalizeSearchText(country), normalizedQuery),
      )
      if (bestScore > 0) {
        const placeParts = [circuit.placeName, country].filter(Boolean)
        circuitMatches.push({
          key: `circuit:${circuit.id}`,
          kind: 'circuit',
          name: circuit.name,
          subtitle: placeParts.join(', '),
          flag: alpha2ToFlag(circuit.countryAlpha2),
          path: `/circuit/${circuit.id}`,
          score: bestScore,
        })
      }
    }
    circuitMatches.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, lang))

    return [...driverMatches.slice(0, MAX_DRIVERS), ...circuitMatches.slice(0, MAX_CIRCUITS)]
  }, [circuitsQuery.data, driversQuery.data, lang, normalizedQuery])

  const isLoading = activated && (driversQuery.isPending || circuitsQuery.isPending)
  const isError = activated && driversQuery.isError && circuitsQuery.isError
  const isPopupOpen = open && normalizedQuery.length > 0
  const isListboxRendered = isPopupOpen && !isLoading && !isError && results.length > 0
  const effectiveActiveIndex =
    isListboxRendered && activeIndex >= 0 && activeIndex < results.length ? activeIndex : -1
  const activeOptionId =
    effectiveActiveIndex >= 0 ? `${listboxId}-option-${effectiveActiveIndex}` : undefined

  function selectResult(item: SearchResultItem) {
    setOpen(false)
    setActiveIndex(-1)
    setQuery('')
    navigate(to(item.path))
    inputRef.current?.blur()
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    switch (event.key) {
      case 'ArrowDown': {
        if (normalizedQuery.length === 0) {
          return
        }
        event.preventDefault()
        if (!open) {
          setOpen(true)
          setActiveIndex(!isLoading && !isError && results.length > 0 ? 0 : -1)
        } else if (isListboxRendered) {
          setActiveIndex((prev) => (prev < results.length - 1 ? prev + 1 : 0))
        }
        break
      }
      case 'ArrowUp': {
        if (normalizedQuery.length === 0) {
          return
        }
        event.preventDefault()
        if (!open) {
          setOpen(true)
          setActiveIndex(!isLoading && !isError && results.length > 0 ? results.length - 1 : -1)
        } else if (isListboxRendered) {
          setActiveIndex((prev) => (prev > 0 ? prev - 1 : results.length - 1))
        }
        break
      }
      case 'Enter': {
        if (isListboxRendered) {
          event.preventDefault()
          const target = results[effectiveActiveIndex >= 0 ? effectiveActiveIndex : 0]
          selectResult(target)
        }
        break
      }
      case 'Escape': {
        if (isPopupOpen) {
          event.preventDefault()
          setOpen(false)
          setActiveIndex(-1)
        } else if (query.length > 0) {
          event.preventDefault()
          setQuery('')
          setActiveIndex(-1)
        }
        break
      }
    }
  }

  return (
    <div
      ref={containerRef}
      onBlur={(event) => {
        if (!containerRef.current?.contains(event.relatedTarget as Node | null)) {
          setOpen(false)
          setActiveIndex(-1)
        }
      }}
      className={`relative ${className}`}
    >
      <label htmlFor={inputId} className="sr-only">
        {t('search.label')}
      </label>
      <div className="relative flex items-center">
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted"
        >
          <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10.5 10.5L13.5 13.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isPopupOpen}
          aria-controls={isListboxRendered ? listboxId : undefined}
          aria-activedescendant={isListboxRendered ? activeOptionId : undefined}
          autoComplete="off"
          value={query}
          placeholder={t('search.placeholder')}
          onFocus={() => {
            setActivated(true)
            if (normalizedQuery.length > 0) {
              setOpen(true)
            }
          }}
          onChange={(event) => {
            setActivated(true)
            setQuery(event.target.value)
            setOpen(true)
            setActiveIndex(-1)
          }}
          onKeyDown={handleKeyDown}
          className="h-9 w-full rounded-lg border border-border bg-surface pl-8 pr-3 text-xs text-text placeholder:text-muted/80 transition-colors hover:border-border-strong focus:border-border-strong"
        />
      </div>

      {isPopupOpen && (
        <div className="absolute right-0 left-0 z-50 mt-1.5 min-w-[260px] overflow-hidden rounded-lg border border-border bg-surface shadow-2xl sm:left-auto sm:w-80">
          {isLoading ? (
            <p role="status" className="m-0 px-3 py-3 text-xs text-muted">
              {t('search.loading')}
            </p>
          ) : isError ? (
            <p role="alert" className="m-0 px-3 py-3 text-xs text-err">
              {t('search.loadError')}
            </p>
          ) : results.length === 0 ? (
            <p role="status" className="m-0 px-3 py-3 text-xs text-muted">
              {t('search.noResults')}
            </p>
          ) : (
            <ul
              id={listboxId}
              role="listbox"
              aria-label={t('search.resultsAria')}
              className="m-0 max-h-80 list-none overflow-y-auto p-1"
            >
              {results.map((item, index) => {
                const isActive = index === effectiveActiveIndex
                return (
                  <li
                    key={item.key}
                    id={`${listboxId}-option-${index}`}
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={(event) => {
                      event.preventDefault()
                      selectResult(item)
                    }}
                    className={`flex cursor-pointer items-center justify-between gap-2.5 rounded-md px-2.5 py-2 text-xs transition-colors ${
                      isActive ? 'bg-surface-2 text-text' : 'text-text hover:bg-surface-2/70'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {item.flag && (
                        <span aria-hidden="true" className="shrink-0 text-sm leading-none">
                          {item.flag}
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-text">{item.name}</span>
                        {item.subtitle && (
                          <span className="block truncate text-[11px] tabular-nums text-muted">
                            {item.subtitle}
                          </span>
                        )}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                        item.kind === 'driver'
                          ? 'border-border bg-bg text-muted'
                          : 'border-accent/35 bg-accent/10 text-accent-text'
                      }`}
                    >
                      {item.kind === 'driver' ? t('search.kindDriver') : t('search.kindCircuit')}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
