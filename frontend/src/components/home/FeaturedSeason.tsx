import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, LayoutGroup, motion, MotionConfig } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useStandings } from '../../api/standings'
import type { Highlight, StandingRow } from '../../api/types'
import { useLocalizedPath } from '../../i18n/useLocalizedPath'
import { formatPoints, getSurname } from '../../lib/format'
import { createDefaultScenario, isKnownSystemId } from '../../lib/scenario'
import { teamColor } from '../../lib/teamColors'
import { ErrorPanel } from '../season/ErrorPanel'

const FEATURED_ROWS = 6
const FLIP_INTERVAL_MS = 3200

/**
 * Home hero card (PLAN.md §6, Dilim 8): one season's top six flipping between the real and an
 * alternative points system. Its own chunk, so the motion library never delays the hero text.
 */
export function FeaturedSeason({ highlight, altSystem }: { highlight: Highlight; altSystem: string }) {
  const { t } = useTranslation()
  const { to } = useLocalizedPath()
  const year = highlight.season
  const realSystem = highlight.realSystem
  const realScenario = useMemo(
    () => createDefaultScenario(isKnownSystemId(realSystem) ? realSystem : '2010'),
    [realSystem],
  )
  const altScenario = useMemo(
    () => createDefaultScenario(isKnownSystemId(altSystem) ? altSystem : '2010'),
    [altSystem],
  )
  const realQuery = useStandings(year, realScenario)
  const altQuery = useStandings(year, altScenario)

  const [showAlt, setShowAlt] = useState(false)
  // Starts paused for reduced motion; an explicit Play still runs it.
  const [playing, setPlaying] = useState(
    () => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  )
  // Pointer or focus inside the card holds the flip, so the link target cannot change under a click.
  const [held, setHeld] = useState(false)
  const ready = Boolean(realQuery.data && altQuery.data)

  useEffect(() => {
    if (!playing || held || !ready) {
      return
    }
    const id = window.setInterval(() => setShowAlt((prev) => !prev), FLIP_INTERVAL_MS)
    return () => window.clearInterval(id)
  }, [playing, held, ready])

  const failed = realQuery.isError || altQuery.isError
  const shown = showAlt ? altQuery.data : realQuery.data
  const rows: StandingRow[] = shown?.standings.slice(0, FEATURED_ROWS) ?? []

  const choose = (alt: boolean) => {
    setPlaying(false)
    setShowAlt(alt)
  }

  return (
    <MotionConfig reducedMotion="user">
      <article
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setHeld(false)
          }
        }}
        className="hero-enter-late border border-border bg-surface/95 shadow-[0_40px_80px_-40px_rgba(0,0,0,0.8)] backdrop-blur-sm">
        <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
          <span className="eyebrow">{t('home.featuredLabel')}</span>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? t('home.pause') : t('home.play')}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-border text-muted transition-colors hover:border-border-strong hover:text-text active:translate-y-px"
          >
            <svg aria-hidden="true" viewBox="0 0 12 12" className="h-3 w-3">
              {playing ? (
                <path d="M3 2h2v8H3zM7 2h2v8H7z" fill="currentColor" />
              ) : (
                <path d="M3 2l7 4-7 4z" fill="currentColor" />
              )}
            </svg>
          </button>
        </header>

        <div className="flex flex-wrap items-end justify-between gap-4 px-5 pt-5">
          <span className="num text-5xl font-semibold tracking-[-0.04em] text-text sm:text-6xl">{year}</span>
          <div role="group" aria-label={t('controls.scoringSystemLabel')} className="flex border border-border p-[3px]">
            <SystemToggle
              active={!showAlt}
              onClick={() => choose(false)}
              label={t('home.showReal', { system: realSystem })}
            >
              {realSystem}
              <span aria-hidden="true" className="ml-2 inline-block h-1.5 w-1.5 bg-muted" />
            </SystemToggle>
            <SystemToggle
              active={showAlt}
              onClick={() => choose(true)}
              label={t('home.showAlt', { system: altSystem })}
            >
              {altSystem}
              <span aria-hidden="true" className="ml-2 inline-block h-1.5 w-1.5 bg-accent" />
            </SystemToggle>
          </div>
        </div>
        <p className="eyebrow m-0 min-h-10 px-5 pt-4 pb-2">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={showAlt ? 'alt' : 'real'}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className={`inline-block ${showAlt ? 'text-accent-text' : ''}`}
            >
              {showAlt
                ? t('home.featuredAlt', { system: altSystem })
                : t('home.featuredReal', { system: realSystem })}
            </motion.span>
          </AnimatePresence>
        </p>

        <LayoutGroup>
          <ol className="m-0 list-none border-t border-border p-0">
            {failed ? (
              <li className="p-5">
                <ErrorPanel
                  title={t('home.featuredError')}
                  detail=""
                  onRetry={() => {
                    void realQuery.refetch()
                    void altQuery.refetch()
                  }}
                />
              </li>
            ) : rows.length === 0
              ? Array.from({ length: FEATURED_ROWS }, (_, i) => (
                  <li
                    key={i}
                    className="h-12 border-b border-border-soft last:border-0 motion-safe:animate-pulse"
                  />
                ))
              : rows.map((row) => (
                  <motion.li
                    key={row.driverId}
                    layout="position"
                    transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                    className={`grid h-12 grid-cols-[40px_1fr_auto] items-center gap-3 border-b border-border-soft px-5 last:border-0 ${
                      row.position === 1 && showAlt ? 'bg-accent/[0.07]' : ''
                    }`}
                  >
                    <span className={`num text-sm ${row.position === 1 ? 'text-accent-text' : 'text-muted'}`}>
                      P{row.position}
                    </span>
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="h-5 w-[3px] shrink-0"
                        style={{ backgroundColor: teamColor(row.constructorId) }}
                      />
                      <span className="num text-sm font-semibold tracking-wide text-text">{row.driverCode}</span>
                      <span className="truncate text-xs text-muted">{getSurname(row.driverName)}</span>
                    </span>
                    <span className="num text-sm font-semibold text-text">{formatPoints(row.points)}</span>
                  </motion.li>
                ))}
          </ol>
        </LayoutGroup>

        <Link
          to={to(`/season/${year}?system=${showAlt ? altSystem : realSystem}`)}
          className="group flex min-h-12 items-center justify-between border-t border-border px-5 py-3.5 text-sm font-medium text-text no-underline transition-colors hover:bg-surface-2"
        >
          {t('home.openSeason', { year })}
          <span
            aria-hidden="true"
            className="text-muted transition-transform group-hover:translate-x-1 group-hover:text-accent-text"
          >
            →
          </span>
        </Link>
      </article>
    </MotionConfig>
  )
}

function SystemToggle({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean
  onClick: () => void
  label: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      onClick={onClick}
      className={`num inline-flex h-9 cursor-pointer items-center px-3 text-[13px] transition-colors active:translate-y-px ${
        active ? 'bg-surface-3 text-text' : 'text-muted hover:text-text'
      }`}
    >
      {children}
    </button>
  )
}
