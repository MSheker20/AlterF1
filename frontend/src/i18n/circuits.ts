import type { TFunction } from 'i18next'

export function circuitTypeLabel(t: TFunction, type: string | null | undefined): string {
  switch (type) {
    case 'RACE':
      return t('circuitDetail.typeRACE')
    case 'ROAD':
      return t('circuitDetail.typeROAD')
    case 'STREET':
      return t('circuitDetail.typeSTREET')
    default:
      return type ?? '—'
  }
}

export function circuitDirectionLabel(t: TFunction, direction: string | null | undefined): string {
  switch (direction) {
    case 'CLOCKWISE':
      return t('circuitDetail.directionCLOCKWISE')
    case 'ANTI_CLOCKWISE':
      return t('circuitDetail.directionANTI_CLOCKWISE')
    default:
      return direction ?? '—'
  }
}
