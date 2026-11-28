import type { TFunction } from 'i18next'

/**
 * Normalizes a backend scoring system identifier ("S1950".."S2010" or "1950".."2010")
 * into the route/query system id expected by SeasonPage ("1950".."2010").
 */
export function normalizeScoringSystemId(systemId: string): string {
  const match = /^S(\d{4})$/.exec(systemId)
  return match ? match[1] : systemId
}

/** Display name of a points system id: "1991", or the translated "Custom". */
export function systemLabel(t: TFunction, systemId: string): string {
  const normalized = normalizeScoringSystemId(systemId)
  return normalized === 'custom' ? t('common.custom') : normalized
}

/** i18next context for keys that have a "_custom" variant. */
export function systemContext(systemId: string): 'custom' | undefined {
  return normalizeScoringSystemId(systemId) === 'custom' ? 'custom' : undefined
}
