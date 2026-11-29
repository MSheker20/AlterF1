import { useTranslation } from 'react-i18next'
import type { RulesSummary } from '../../api/types'
import { systemContext, systemLabel } from '../../i18n/system'
import type { HeadlineChampion } from '../../lib/championship'
import { formatPoints } from '../../lib/format'
import { formatRulesDescription } from '../../lib/scenario'

interface ChampionHeadlineProps {
  season: number
  champion: HeadlineChampion | null
  realChampion: HeadlineChampion | null
  championChanged: boolean
  rules: RulesSummary
  selectedSystemId: string
  activeScenarioCount: number
  alternative?: boolean
  bestCarOnly?: boolean
}

export function ChampionHeadline({
  season,
  champion,
  realChampion,
  championChanged,
  rules,
  selectedSystemId,
  activeScenarioCount,
  alternative = false,
  bestCarOnly = false,
}: ChampionHeadlineProps) {
  const { t } = useTranslation()
  const isChanged = !alternative && championChanged && champion !== null && realChampion !== null

  const kicker = isChanged
    ? t('headline.changedKicker')
    : t('headline.sameKicker', {
        season,
        system: systemLabel(t, selectedSystemId),
        context: systemContext(selectedSystemId),
      })

  let message: string
  if (isChanged) {
    message = t('headline.championChanges', {
      champion: champion.displayName,
      championPoints: formatPoints(champion.points),
      realChampion: realChampion.displayName,
      realChampionPoints: formatPoints(realChampion.points),
    })
  } else if (alternative && champion !== null) {
    message = t('headline.alternativeChampion', {
      champion: champion.displayName,
      points: formatPoints(champion.points),
    })
  } else if (champion !== null) {
    message = t('headline.sameChampion', {
      champion: champion.displayName,
      points: formatPoints(champion.points),
    })
  } else {
    message = t('headline.noChampion')
  }


  return (
    <div className="flex flex-col items-start gap-3">
      {/* Announces the result in one sentence when it changes; the cells below stay readable too. */}
      <p aria-live="polite" className="sr-only">
        <span>{kicker}. </span>
        <span>{message}</span>
      </p>
      <div className={`grid w-full border border-border bg-surface ${isChanged ? 'sm:grid-cols-2' : ''}`}>
        {isChanged && (
          <div className="border-b border-border px-5 py-4 sm:border-r sm:border-b-0">
            <span className="eyebrow block">{t('headline.realLabel')}</span>
            <span className="mt-2.5 flex items-baseline justify-between gap-3">
              <span className="text-2xl font-semibold tracking-tight text-muted line-through decoration-border-strong decoration-2">
                {realChampion.displayName}
              </span>
              <span className="num text-sm text-muted">{formatPoints(realChampion.points)}</span>
            </span>
          </div>
        )}
        <div className={`relative px-5 py-4 ${isChanged ? 'bg-accent/[0.06]' : ''}`}>
          {isChanged && <span className="absolute inset-y-0 left-0 w-[3px] bg-accent" />}
          <span className={`eyebrow block ${isChanged ? 'text-accent-text' : ''}`}>
            {isChanged
              ? t('headline.thisLabel')
              : alternative
                ? t('headline.alternativeLabel')
                : t('headline.unchangedLabel')}
          </span>
          <span className="mt-2.5 flex items-baseline justify-between gap-3">
            <span className="text-2xl font-semibold tracking-tight text-text">
              {champion?.displayName ?? t('headline.noChampion')}
            </span>
            {champion && (
              <span className={`num text-sm ${isChanged ? 'text-accent-text' : 'text-muted'}`}>
                {formatPoints(champion.points)}
              </span>
            )}
          </span>
        </div>
      </div>
      {alternative && (
        <p className="m-0 inline-flex items-center border border-accent/40 bg-accent/10 px-2.5 py-1 text-[11px] font-semibold text-accent-text">
          {t('headline.alternativeBadge')}
        </p>
      )}
      {activeScenarioCount > 0 && (
        <p className="m-0 text-xs text-muted">
          {t('headline.activeScenarioChanges', { count: activeScenarioCount })}
        </p>
      )}
      <p className="m-0 font-mono text-[11px] tracking-wide text-muted">
        {formatRulesDescription(t, selectedSystemId, rules, { bestCarOnly })}
      </p>
    </div>
  )
}
