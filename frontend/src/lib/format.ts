import type { TFunction } from 'i18next'
import i18n from '../i18n'

export type DeltaDirection = 'up' | 'down' | 'same'

export interface DeltaInfo {
  text: string
  ariaLabel: string
  direction: DeltaDirection
}

/** Points with at most two decimals and a decimal point, for URLs and inputs ("1.5"). */
export function formatPointsPlain(points: number): string {
  if (!Number.isFinite(points)) {
    return '0'
  }
  const rounded = Math.round((points + Math.sign(points) * Number.EPSILON) * 100) / 100
  const normalized = Object.is(rounded, -0) ? 0 : rounded
  return normalized
    .toFixed(2)
    .replace(/\.00$/, '')
    .replace(/(\.\d)0$/, '$1')
}

/** Points for display: a decimal comma in Turkish ("1,5"). */
export function formatPoints(points: number): string {
  const plain = formatPointsPlain(points)
  return i18n.resolvedLanguage === 'tr' ? plain.replace('.', ',') : plain
}

/** Formats a decimal number (e.g. circuit length in km) with locale decimal separator. */
export function formatDecimal(value: number, maxDecimals = 3): string {
  if (!Number.isFinite(value)) {
    return '0'
  }
  const factor = 10 ** maxDecimals
  const rounded = Math.round((value + Math.sign(value) * Number.EPSILON) * factor) / factor
  const normalized = Object.is(rounded, -0) ? 0 : rounded
  const plain = normalized.toFixed(maxDecimals).replace(/\.?0+$/, '')
  return i18n.resolvedLanguage === 'tr' ? plain.replace('.', ',') : plain
}

/** Converts an ISO 3166-1 alpha-2 code ("BR", "GB") into a regional indicator flag emoji. */
export function alpha2ToFlag(alpha2: string | null | undefined): string {
  if (!alpha2) {
    return ''
  }
  const code = alpha2.trim().toUpperCase()
  if (!/^[A-Z]{2}$/.test(code)) {
    return ''
  }
  return String.fromCodePoint(
    0x1f1e6 + (code.charCodeAt(0) - 65),
    0x1f1e6 + (code.charCodeAt(1) - 65),
  )
}

/** Localized country display name from alpha2 code, falling back to title-cased countryId. */
export function formatCountryName(
  countryId: string | null | undefined,
  alpha2: string | null | undefined,
  lang: 'en' | 'tr',
): string {
  if (alpha2 && /^[a-zA-Z]{2}$/.test(alpha2.trim()) && typeof Intl !== 'undefined') {
    try {
      const displayNames = new Intl.DisplayNames([lang], { type: 'region' })
      const resolved = displayNames.of(alpha2.trim().toUpperCase())
      if (resolved && resolved.toUpperCase() !== alpha2.trim().toUpperCase()) {
        return resolved
      }
    } catch {
      // Fallback to countryId below.
    }
  }
  if (!countryId) {
    return ''
  }
  return countryId
    .split('-')
    .filter((part) => part.length > 0)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

/** Formats an ISO calendar date (YYYY-MM-DD) for display in EN or TR. */
export function formatIsoDate(isoDate: string | null | undefined, lang: 'en' | 'tr'): string {
  if (!isoDate) {
    return ''
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim())
  if (!match) {
    return isoDate
  }
  const year = Number.parseInt(match[1], 10)
  const month = Number.parseInt(match[2], 10)
  const day = Number.parseInt(match[3], 10)
  const date = new Date(Date.UTC(year, month - 1, day))
  if (Number.isNaN(date.getTime())) {
    return isoDate
  }
  return new Intl.DateTimeFormat(lang === 'tr' ? 'tr-TR' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

/** Normalizes text for accent- and case-insensitive search/filtering (folding Turkish ı/İ to i). */
export function normalizeSearchText(value: string): string {
  return value
    .replace(/[\u0130\u0131]/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/** First ASCII letter (A-Z) of a string after search normalization, for alphabetical grouping. */
export function getInitialLetter(value: string): string {
  const normalized = normalizeSearchText(value).toUpperCase()
  const match = /[A-Z]/.exec(normalized)
  return match ? match[0] : '#'
}

/** First ASCII letter (A-Z) of a driver's last name, for alphabetical grouping/filtering. */
export function getLastNameInitial(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  const lastToken = parts.length > 0 ? parts[parts.length - 1] : ''
  return getInitialLetter(lastToken)
}

/** Formats a year span ("1984–1994" or "2024"). */
export function formatYearSpan(firstYear: number, lastYear: number): string {
  return firstYear === lastYear ? String(firstYear) : `${firstYear}–${lastYear}`
}

/** Formats an ascending list of years into compact ranges ("1950–1954, 1956"). */
export function formatYearRanges(years: readonly number[]): string {
  if (years.length === 0) {
    return ''
  }
  const sorted = Array.from(new Set(years)).sort((a, b) => a - b)
  const parts: string[] = []
  let start = sorted[0]
  let prev = sorted[0]
  for (let i = 1; i < sorted.length; i += 1) {
    const year = sorted[i]
    if (year === prev + 1) {
      prev = year
    } else {
      parts.push(start === prev ? String(start) : `${start}–${prev}`)
      start = year
      prev = year
    }
  }
  parts.push(start === prev ? String(start) : `${start}–${prev}`)
  return parts.join(', ')
}

export function deltaLabel(t: TFunction, positionChange: number | null): DeltaInfo {
  if (positionChange === null || positionChange === 0) {
    return {
      text: '—',
      ariaLabel: t('delta.unchanged'),
      direction: 'same',
    }
  }

  if (positionChange > 0) {
    return {
      text: `▲${positionChange}`,
      ariaLabel: t('delta.gained', { count: positionChange }),
      direction: 'up',
    }
  }

  const lost = Math.abs(positionChange)
  return {
    text: `▼${lost}`,
    ariaLabel: t('delta.lost', { count: lost }),
    direction: 'down',
  }
}

export function getSurname(fullName: string): string {
  const parts = fullName.trim().split(/\s+/)
  return parts.length > 1 ? parts.slice(1).join(' ') : fullName.trim()
}

export function fallbackDriverCode(driverCode: string, driverName: string): string {
  const trimmed = driverCode.trim()
  if (trimmed.length > 0) {
    return trimmed.toUpperCase()
  }
  return getSurname(driverName).replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'DRV'
}

/** Joins names for a sentence: "Prost and Senna", "Prost, Senna ve Berger". */
export function formatNameList(names: readonly string[], lang: string | undefined): string {
  return new Intl.ListFormat(lang === 'tr' ? 'tr' : 'en', { type: 'conjunction' }).format(names)
}
