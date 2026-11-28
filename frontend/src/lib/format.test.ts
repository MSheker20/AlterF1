import { afterEach, describe, expect, it } from 'vitest'
import i18n from '../i18n'
import { normalizeScoringSystemId, systemLabel } from '../i18n/system'
import {
  alpha2ToFlag,
  deltaLabel,
  formatDecimal,
  formatPoints,
  formatYearRanges,
  getInitialLetter,
  getLastNameInitial,
  normalizeSearchText,
} from './format'

describe('formatPoints', () => {
  it('formats whole numbers without decimals', () => {
    expect(formatPoints(0)).toBe('0')
    expect(formatPoints(-0)).toBe('0')
    expect(formatPoints(30)).toBe('30')
    expect(formatPoints(112.0)).toBe('112')
  })

  it('formats fractional points with up to two decimals and no trailing zeros', () => {
    expect(formatPoints(4.5)).toBe('4.5')
    expect(formatPoints(4.50)).toBe('4.5')
    expect(formatPoints(8.14)).toBe('8.14')
    expect(formatPoints(8.142857)).toBe('8.14')
    expect(formatPoints(8.146)).toBe('8.15')
    expect(formatPoints(0.5)).toBe('0.5')
  })

  it('handles non-finite numbers safely', () => {
    expect(formatPoints(Number.NaN)).toBe('0')
    expect(formatPoints(Number.POSITIVE_INFINITY)).toBe('0')
  })
})

describe('deltaLabel', () => {
  it('formats positive position gains', () => {
    expect(deltaLabel(i18n.t, 1)).toEqual({
      text: '▲1',
      ariaLabel: 'gained 1 place',
      direction: 'up',
    })
    expect(deltaLabel(i18n.t, 3)).toEqual({
      text: '▲3',
      ariaLabel: 'gained 3 places',
      direction: 'up',
    })
  })

  it('formats negative position losses', () => {
    expect(deltaLabel(i18n.t, -1)).toEqual({
      text: '▼1',
      ariaLabel: 'lost 1 place',
      direction: 'down',
    })
    expect(deltaLabel(i18n.t, -4)).toEqual({
      text: '▼4',
      ariaLabel: 'lost 4 places',
      direction: 'down',
    })
  })

  it('formats unchanged and null values', () => {
    expect(deltaLabel(i18n.t, 0)).toEqual({
      text: '—',
      ariaLabel: 'position unchanged',
      direction: 'same',
    })
    expect(deltaLabel(i18n.t, null)).toEqual({
      text: '—',
      ariaLabel: 'position unchanged',
      direction: 'same',
    })
  })
})

describe('Dilim 7 formatting helpers', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en')
  })

  it('builds flag emoji from alpha2 codes', () => {
    expect(alpha2ToFlag('BR')).toBe('🇧🇷')
    expect(alpha2ToFlag('gb')).toBe('🇬🇧')
    expect(alpha2ToFlag(null)).toBe('')
    expect(alpha2ToFlag('USA')).toBe('')
  })

  it('formats decimal lengths with locale decimal separator', async () => {
    expect(formatDecimal(5.807, 3)).toBe('5.807')
    expect(formatDecimal(5.4, 3)).toBe('5.4')
    await i18n.changeLanguage('tr')
    expect(formatDecimal(5.807, 3)).toBe('5,807')
  })

  it('extracts normalized last-name initials', () => {
    expect(getLastNameInitial('Ayrton Senna')).toBe('S')
    expect(getLastNameInitial('Juan Manuel Fangio')).toBe('F')
    expect(getLastNameInitial('Nico Hülkenberg')).toBe('H')
  })

  it('folds Turkish dotless ı and dotted İ to i in normalizeSearchText', () => {
    expect(normalizeSearchText('Birleşik Krallık')).toBe('birlesik krallik')
    expect(normalizeSearchText('Birleşik Krallık').includes(normalizeSearchText('krallik'))).toBe(
      true,
    )
    expect(normalizeSearchText('İstanbul')).toBe('istanbul')
    expect(normalizeSearchText('IŞIK')).toBe('isik')
    expect(normalizeSearchText('Nico Hülkenberg')).toBe('nico hulkenberg')
  })

  it('extracts first letter directly from lastName strings after search normalization', () => {
    expect(getInitialLetter('de Angelis')).toBe('D')
    expect(getInitialLetter('Hülkenberg')).toBe('H')
    expect(getInitialLetter('İbrahim')).toBe('I')
    expect(getInitialLetter('Işık')).toBe('I')
    expect(getInitialLetter('')).toBe('#')
  })

  it('normalizes backend scoring system enum names to route ids', () => {
    expect(normalizeScoringSystemId('S1950')).toBe('1950')
    expect(normalizeScoringSystemId('S2010')).toBe('2010')
    expect(normalizeScoringSystemId('1991')).toBe('1991')
    expect(systemLabel(i18n.t, 'S1961')).toBe('1961')
  })

  it('formats year lists into compact ranges', () => {
    expect(formatYearRanges([])).toBe('')
    expect(formatYearRanges([1956])).toBe('1956')
    expect(formatYearRanges([1950, 1951, 1952, 1953, 1954, 1956])).toBe('1950–1954, 1956')
    expect(formatYearRanges([1957, 1950, 1952, 1953, 1953, 1956])).toBe('1950, 1952–1953, 1956–1957')
  })
})
