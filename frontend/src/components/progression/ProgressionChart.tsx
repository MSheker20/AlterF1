import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { TooltipContentProps } from 'recharts'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { systemContext, systemLabel } from '../../i18n/system'
import type {
  NormalizedProgressionData,
  NormalizedProgressionEntry,
} from '../../lib/championship'
import { formatPoints } from '../../lib/format'
import {
  DEFAULT_VISIBLE_LIMIT,
  buildChartRows,
  computeEntryLineStyles,
  defaultVisibleEntries,
} from '../../lib/progression'
import type { DriverLineStyle, ProgressionChartRow } from '../../lib/progression'
import { teamColor } from '../../lib/teamColors'

const DEFAULT_LINE_STYLE: DriverLineStyle = { color: '#8b929c', dashArray: undefined }
const DEFAULT_DOT_STYLE = { r: 2.5, strokeWidth: 0, fill: DEFAULT_LINE_STYLE.color }
const DEFAULT_ACTIVE_DOT_STYLE = {
  r: 5,
  stroke: '#08090b',
  strokeWidth: 1.5,
  fill: DEFAULT_LINE_STYLE.color,
}

interface ProgressionChartProps {
  data: NormalizedProgressionData
  realChampionId: string | null
  isDesktop: boolean
  scenarioKey: string
}

export function ProgressionChart({
  data,
  realChampionId,
  isDesktop,
  scenarioKey,
}: ProgressionChartProps) {
  const { t } = useTranslation()
  const isConstructors = data.mode === 'constructors'
  const prefersReducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')

  const resetScope = `${data.mode}:${data.season}:${data.system}:${scenarioKey}`
  const [prevScope, setPrevScope] = useState(resetScope)
  const [selectedIds, setSelectedIds] = useState<string[] | null>(null)
  if (resetScope !== prevScope) {
    setPrevScope(resetScope)
    setSelectedIds(null)
  }

  const activeVisibleIds = useMemo(() => {
    if (selectedIds === null) {
      return defaultVisibleEntries(data.entries, realChampionId)
    }
    const validIds = new Set(data.entries.map((entry) => entry.id))
    return selectedIds.filter((id) => validIds.has(id))
  }, [data.entries, realChampionId, selectedIds])

  const visibleSet = useMemo(() => new Set(activeVisibleIds), [activeVisibleIds])
  const chartRows = useMemo(
    () => buildChartRows(data.races, data.entries),
    [data.races, data.entries],
  )
  const lineStyles = useMemo(
    () => computeEntryLineStyles(data.entries, visibleSet),
    [data.entries, visibleSet],
  )

  const entryById = useMemo(() => {
    const map = new Map<string, NormalizedProgressionEntry>()
    for (const entry of data.entries) {
      map.set(entry.id, entry)
    }
    return map
  }, [data.entries])

  const raceCodeByRound = useMemo(() => {
    const map = new Map<number, string>()
    for (const race of data.races) {
      map.set(race.round, race.code)
    }
    return map
  }, [data.races])

  const yAxisDomain = useMemo<[number, number]>(() => {
    let max = 0
    for (const entry of data.entries) {
      for (const pts of entry.points) {
        if (Number.isFinite(pts) && pts > max) {
          max = pts
        }
      }
    }
    return [0, max > 0 ? max : 1]
  }, [data.entries])

  const lineDotStyles = useMemo(() => {
    const map = new Map<
      string,
      {
        dot: { r: number; strokeWidth: number; fill: string }
        activeDot: { r: number; stroke: string; strokeWidth: number; fill: string }
      }
    >()
    for (const entry of data.entries) {
      const color = teamColor(entry.constructorId)
      map.set(entry.id, {
        dot: { r: 2.5, strokeWidth: 0, fill: color },
        activeDot: { r: 5, stroke: '#08090b', strokeWidth: 1.5, fill: color },
      })
    }
    return map
  }, [data.entries])

  const visibleEntries = useMemo(
    () => data.entries.filter((entry) => visibleSet.has(entry.id)),
    [data.entries, visibleSet],
  )

  const clinchIndex = useMemo(
    () =>
      data.clinch !== null
        ? data.races.findIndex((race) => race.round === data.clinch?.round)
        : -1,
    [data.clinch, data.races],
  )

  const clinchSentence = useMemo(() => {
    if (data.races.length === 0) {
      return null
    }
    if (data.clinch === null) {
      return t('progression.finalRaceSentence')
    }
    const clincher = entryById.get(data.clinch.entryId)
    const surname = clincher ? clincher.shortName : data.clinch.entryId
    const racesRemaining =
      clinchIndex >= 0 ? Math.max(0, data.races.length - 1 - clinchIndex) : 0
    return racesRemaining > 0
      ? t('progression.clinchedSentence', {
          surname,
          round: data.clinch.round,
          code: data.clinch.code,
          count: racesRemaining,
        })
      : t('progression.clinchedAtRound', {
          surname,
          round: data.clinch.round,
          code: data.clinch.code,
        })
  }, [clinchIndex, data.clinch, data.races, entryById, t])

  if (data.races.length === 0 || data.entries.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-surface px-4 py-8 text-center text-sm text-muted">
        {t('progression.empty')}
      </div>
    )
  }

  function handleToggleEntry(entryId: string) {
    setSelectedIds((prev) => {
      const current = prev ?? defaultVisibleEntries(data.entries, realChampionId)
      if (current.includes(entryId)) {
        return current.filter((id) => id !== entryId)
      }
      return [...current, entryId]
    })
  }

  function handleSelectTop5() {
    setSelectedIds(data.entries.slice(0, DEFAULT_VISIBLE_LIMIT).map((entry) => entry.id))
  }

  function handleClear() {
    setSelectedIds([])
  }

  const rotateTicks = !isDesktop && data.races.length > 8
  const clinchLabelPosition =
    clinchIndex >= 0 && clinchIndex >= data.races.length - 2
      ? 'insideTopLeft'
      : 'insideTopRight'

  return (
    <section aria-label={t('progression.sectionAriaLabel')} className="flex flex-col gap-4">
      {clinchSentence !== null && (
        <p className="m-0 text-sm font-medium text-text tabular-nums">{clinchSentence}</p>
      )}

      <div className="rounded-lg border border-border bg-surface p-3 sm:p-4">
        {visibleEntries.length === 0 && (
          <p className="mb-2 text-center text-xs text-muted">
            {isConstructors
              ? t('progression.noConstructorsSelected')
              : t('progression.noDriversSelected')}
          </p>
        )}

        <div aria-hidden="true" className="h-[360px] w-full lg:h-[440px]">
          <LineChart
            responsive
            accessibilityLayer={false}
            data={chartRows}
            style={{ width: '100%', height: '100%' }}
            margin={{
              top: 18,
              right: 16,
              left: 0,
              bottom: rotateTicks ? 24 : 8,
            }}
          >
            <CartesianGrid stroke="#22262c" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="round"
              type="category"
              tickFormatter={(value: number | string) =>
                raceCodeByRound.get(Number(value)) ?? String(value)
              }
              stroke="#8b929c"
              angle={rotateTicks ? -45 : 0}
              tick={{
                fill: '#8b929c',
                fontSize: rotateTicks ? 10 : 11,
                fontFamily: 'var(--font-mono)',
                textAnchor: rotateTicks ? 'end' : 'middle',
              }}
              tickLine={false}
              axisLine={{ stroke: '#22262c' }}
              minTickGap={rotateTicks ? 2 : 8}
              height={rotateTicks ? 48 : 30}
            />
            <YAxis
              domain={yAxisDomain}
              stroke="#8b929c"
              tick={{ fill: '#8b929c', fontSize: 11, fontFamily: 'var(--font-mono)' }}
              tickLine={false}
              axisLine={false}
              width={44}
              tickFormatter={(value: number | string) => formatPoints(Number(value))}
            />
            <Tooltip
              isAnimationActive={!prefersReducedMotion}
              cursor={{ stroke: '#343a43', strokeWidth: 1, strokeDasharray: '3 3' }}
              content={(tooltipProps) => (
                <ProgressionTooltip
                  tooltipProps={tooltipProps}
                  entryById={entryById}
                  lineStyles={lineStyles}
                  raceCodeByRound={raceCodeByRound}
                />
              )}
            />

            {data.clinch !== null && (
              <ReferenceLine
                x={data.clinch.round}
                stroke="#ff2e2e"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{
                  value: t('progression.decidedLabel'),
                  position: clinchLabelPosition,
                  fill: '#ff5a50',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 600,
                }}
              />
            )}

            {visibleEntries.map((entry) => {
              const style = lineStyles.get(entry.id) ?? DEFAULT_LINE_STYLE
              const dotStyle = lineDotStyles.get(entry.id)

              return (
                <Line
                  key={entry.id}
                  type="linear"
                  dataKey={entry.id}
                  name={entry.code ?? entry.name}
                  stroke={style.color}
                  strokeWidth={2}
                  strokeDasharray={style.dashArray}
                  dot={dotStyle?.dot ?? DEFAULT_DOT_STYLE}
                  activeDot={dotStyle?.activeDot ?? DEFAULT_ACTIVE_DOT_STYLE}
                  isAnimationActive={!prefersReducedMotion}
                  connectNulls={false}
                />
              )
            })}
          </LineChart>
        </div>

        <table className="sr-only">
          <caption>
            {t('progression.srTableCaption', {
              context: systemContext(data.system),
              season: data.season,
              system: systemLabel(t, data.system),
            })}
          </caption>
          <thead>
            <tr>
              <th scope="col">
                {isConstructors
                  ? t('progression.srConstructorColumn')
                  : t('progression.srDriverColumn')}
              </th>
              {data.races.map((race) => (
                <th key={race.round} scope="col">
                  {t('progression.tooltipRound', { round: race.round, code: race.code })}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleEntries.map((entry) => (
              <tr key={entry.id}>
                <th scope="row">{entry.name}</th>
                {data.races.map((race, raceIndex) => (
                  <td key={race.round}>{formatPoints(entry.points[raceIndex] ?? 0)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-2.5 rounded-lg border border-border bg-surface p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="eyebrow">
              {isConstructors
                ? t('progression.constructorsLabel')
                : t('progression.driversLabel')}
            </span>
            <span className="num text-xs text-muted">
              {t('progression.shownCount', { count: visibleEntries.length })}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleSelectTop5}
              className="inline-flex h-9 cursor-pointer items-center rounded-md border border-border bg-surface px-3 text-xs font-medium text-text transition-colors hover:border-border-strong hover:bg-surface-2 active:translate-y-px"
            >
              {t('progression.top5Button')}
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={visibleEntries.length === 0}
              className="inline-flex h-9 cursor-pointer items-center rounded-md border border-border bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-border-strong hover:bg-surface-2 hover:text-text active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45"
            >
              {t('progression.clearButton')}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {data.entries.map((entry) => {
            const isVisible = visibleSet.has(entry.id)
            const style = lineStyles.get(entry.id) ?? {
              color: '#8b929c',
              dashArray: undefined,
            }
            const finalPoints =
              entry.points.length > 0 ? entry.points[entry.points.length - 1] : 0

            return (
              <button
                key={entry.id}
                type="button"
                aria-pressed={isVisible}
                title={entry.name}
                onClick={() => handleToggleEntry(entry.id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors active:translate-y-px ${
                  isVisible
                    ? 'border-border-strong bg-surface-2 text-text'
                    : // Off: dim only the line sample, so the text keeps AA contrast.
                      'border-border border-dashed bg-bg text-muted hover:border-border-strong hover:text-text'
                }`}
              >
                <svg
                  aria-hidden="true"
                  width="16"
                  height="6"
                  viewBox="0 0 16 6"
                  className={`shrink-0 ${isVisible ? '' : 'opacity-35'}`}
                >
                  <line
                    x1="0"
                    y1="3"
                    x2="16"
                    y2="3"
                    stroke={style.color}
                    strokeWidth="2.5"
                    strokeDasharray={style.dashArray}
                  />
                </svg>
                {entry.code !== null ? (
                  <>
                    <span className="num font-semibold uppercase tracking-[0.06em]">{entry.code}</span>
                    <span className="sr-only"> ({entry.name})</span>
                  </>
                ) : (
                  <span className="font-medium">{entry.name}</span>
                )}
                <span className="num text-muted">{formatPoints(finalPoints)}</span>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}

interface ProgressionTooltipProps {
  tooltipProps: TooltipContentProps
  entryById: ReadonlyMap<string, NormalizedProgressionEntry>
  lineStyles: ReadonlyMap<string, DriverLineStyle>
  raceCodeByRound: ReadonlyMap<number, string>
}

function ProgressionTooltip({
  tooltipProps,
  entryById,
  lineStyles,
  raceCodeByRound,
}: ProgressionTooltipProps) {
  const { t } = useTranslation()
  const { active, payload, label } = tooltipProps
  if (!active || !payload || payload.length === 0) {
    return null
  }

  const row = payload[0]?.payload as ProgressionChartRow | undefined
  const roundFromLabel =
    typeof label === 'number'
      ? label
      : typeof label === 'string' && label !== '' && Number.isFinite(Number(label))
        ? Number(label)
        : null
  const round = typeof row?.round === 'number' ? row.round : roundFromLabel
  const raceCode =
    (round !== null ? raceCodeByRound.get(round) : undefined) ??
    (typeof row?.race === 'string' ? row.race : String(label ?? ''))

  const items = payload
    .filter(
      (entry) =>
        !entry.hide && typeof entry.value === 'number' && Number.isFinite(entry.value),
    )
    .map((entry) => {
      const entryId = typeof entry.dataKey === 'string' ? entry.dataKey : ''
      const item = entryById.get(entryId)
      const style = lineStyles.get(entryId)
      const isDriverCode = item ? item.code !== null : false
      const displayLabel = item ? (item.code ?? item.name) : String(entry.name ?? entryId)
      return {
        entryId,
        displayLabel,
        isDriverCode,
        value: entry.value as number,
        position: item?.position ?? Number.POSITIVE_INFINITY,
        color: style?.color ?? entry.color ?? '#eceef1',
        dashArray: style?.dashArray,
      }
    })
    .sort((a, b) => {
      if (b.value !== a.value) {
        return b.value - a.value
      }
      return a.position - b.position
    })

  if (items.length === 0) {
    return null
  }

  return (
    <div className="min-w-[152px] rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-xl">
      <p className="eyebrow mt-0 mb-1.5 border-b border-border pb-1.5">
        {round !== null ? t('progression.tooltipRound', { round, code: raceCode }) : raceCode}
      </p>
      <ul className="m-0 list-none space-y-1 p-0">
        {items.map((item) => (
          <li
            key={item.entryId || item.displayLabel}
            className="flex items-center justify-between gap-4"
          >
            <span className="inline-flex items-center gap-1.5">
              <svg
                aria-hidden="true"
                width="12"
                height="6"
                viewBox="0 0 12 6"
                className="shrink-0"
              >
                <line
                  x1="0"
                  y1="3"
                  x2="12"
                  y2="3"
                  stroke={item.color}
                  strokeWidth="2.5"
                  strokeDasharray={item.dashArray}
                />
              </svg>
              <span
                className={
                  item.isDriverCode
                    ? 'num font-semibold uppercase tracking-[0.06em] text-text'
                    : 'font-medium text-text'
                }
              >
                {item.displayLabel}
              </span>
            </span>
            <span className="num font-semibold text-text">{formatPoints(item.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
