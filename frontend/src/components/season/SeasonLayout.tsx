import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { MotionConfig } from 'motion/react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { ApiError } from '../../api/client'
import { useConstructorStandings } from '../../api/constructors'
import { useSeasons, useStandings, useSystems } from '../../api/standings'
import type { ChampionshipMode, SystemId } from '../../api/types'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import type { Language } from '../../i18n'
import { badRequestMessage } from '../../i18n/apiErrors'
import { useLocalizedPath } from '../../i18n/useLocalizedPath'
import {
  normalizeConstructorStandings,
  normalizeDriverStandings,
} from '../../lib/championship'
import type { NormalizedSeasonStandings } from '../../lib/championship'
import {
  countActive,
  countActivePayload,
  createDefaultCustomConfig,
  createDefaultScenario,
  customFromRules,
  defaultSystemForYear,
  isKnownSystemId,
  parseScenario,
  scenarioForYearChange,
  scenarioToParams,
} from '../../lib/scenario'
import type { Scenario } from '../../lib/scenario'
import {
  AboutLink,
  BrandLink,
  CircuitsLink,
  DriversLink,
  HeaderSearch,
  LanguageSwitch,
  SiteFooter,
} from '../layout/SiteChrome'
import { ActiveScenarioChips } from '../scenario/ActiveScenarioChips'
import { ScenarioPanel } from '../scenario/ScenarioPanel'
import type { ScenarioInlineErrors } from '../scenario/ScenarioPanel'
import { ChampionHeadline } from '../tower/ChampionHeadline'
import { SystemPicker } from '../tower/SystemPicker'
import { YearSelect } from '../tower/YearSelect'
import { ErrorPanel } from './ErrorPanel'
import { SeasonLayoutContext } from './seasonLayoutContext'
import type { SeasonLayoutContextValue } from './seasonLayoutContext'

function parseYearParam(rawYear: string | undefined): number | null {
  if (!rawYear || !/^\d{4}$/.test(rawYear)) {
    return null
  }
  const year = Number.parseInt(rawYear, 10)
  return Number.isInteger(year) && year > 0 ? year : null
}

function getTabSuffix(pathname: string): '' | '/compare' | '/progression' {
  const normalized = pathname.replace(/\/+$/, '')
  if (normalized.endsWith('/compare')) {
    return '/compare'
  }
  if (normalized.endsWith('/progression')) {
    return '/progression'
  }
  return ''
}

function tabLinkClass(isActive: boolean): string {
  return `relative -mb-px inline-flex items-center border-b-2 px-3.5 py-2 text-xs font-semibold tracking-wide no-underline transition-colors sm:text-[13px] ${
    isActive
      ? 'border-accent text-text'
      : 'border-transparent text-muted hover:border-[#3a4250] hover:text-text'
  }`
}

function championshipLinkClass(isActive: boolean): string {
  return `inline-flex h-[30px] items-center rounded-[6px] px-3 text-xs font-semibold no-underline transition-colors sm:text-[13px] ${
    isActive
      ? 'bg-surface-2 text-text ring-1 ring-inset ring-[#363d48]'
      : 'text-muted hover:text-text'
  }`
}

function mapInlineScenarioError(
  error: unknown,
  panelOpen: boolean,
  isCustomSystem: boolean,
  t: TFunction,
  lang: Language,
): { inlineErrors: ScenarioInlineErrors; handledInPanel: boolean } {
  if (!panelOpen || !(error instanceof ApiError) || error.status !== 400) {
    return { inlineErrors: {}, handledInPanel: false }
  }

  const detail = badRequestMessage(t, lang, error)

  switch (error.field) {
    case 'custom':
      return {
        inlineErrors: isCustomSystem ? { customPoints: detail } : { general: detail },
        handledInPanel: true,
      }
    case 'customFl':
      return {
        inlineErrors: isCustomSystem ? { customFl: detail } : { general: detail },
        handledInPanel: true,
      }
    case 'customSprint':
      return {
        inlineErrors: isCustomSystem ? { customSprint: detail } : { general: detail },
        handledInPanel: true,
      }
    case 'customBest':
      return {
        inlineErrors: isCustomSystem ? { customBest: detail } : { general: detail },
        handledInPanel: true,
      }
    case 'exclude':
      return { inlineErrors: { drivers: detail }, handledInPanel: true }
    case 'skip':
      return { inlineErrors: { races: detail }, handledInPanel: true }
    case 'sprint':
    case 'fl':
      return { inlineErrors: { bonuses: detail }, handledInPanel: true }
    case 'preset':
      return { inlineErrors: { preset: detail }, handledInPanel: true }
    default:
      return { inlineErrors: { general: detail }, handledInPanel: true }
  }
}

interface SeasonLayoutProps {
  mode?: ChampionshipMode
  children?: ReactNode
}

export function SeasonLayout({ mode = 'drivers', children }: SeasonLayoutProps) {
  const { t } = useTranslation()
  const { lang, to } = useLocalizedPath()
  const { year: rawYear } = useParams<{ year: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const isDesktop = useMediaQuery('(min-width: 1024px)')

  const parsedYear = parseYearParam(rawYear)
  const scenario = useMemo(
    () => parseScenario(searchParams, defaultSystemForYear(parsedYear)),
    [searchParams, parsedYear],
  )
  const activeScenarioCount = useMemo(() => countActive(scenario), [scenario])

  const seasonsQuery = useSeasons()
  const systemsQuery = useSystems()
  const driverStandingsQuery = useStandings(mode === 'drivers' ? parsedYear : null, scenario)
  const constructorStandingsQuery = useConstructorStandings(
    mode === 'constructors' ? parsedYear : null,
    scenario,
  )

  const activeQuery = mode === 'constructors' ? constructorStandingsQuery : driverStandingsQuery
  const { refetch: refetchActiveQuery } = activeQuery

  const normalizedData = useMemo<NormalizedSeasonStandings | null>(() => {
    if (mode === 'constructors') {
      return constructorStandingsQuery.data
        ? normalizeConstructorStandings(constructorStandingsQuery.data)
        : null
    }
    return driverStandingsQuery.data ? normalizeDriverStandings(driverStandingsQuery.data) : null
  }, [mode, constructorStandingsQuery.data, driverStandingsQuery.data])

  const [scenarioOpen, setScenarioOpen] = useState(false)
  const scenarioButtonRef = useRef<HTMLButtonElement | null>(null)
  const headerRef = useRef<HTMLElement | null>(null)

  // The header wraps (search box, nav) at some widths; the scenario panel starts below it.
  useLayoutEffect(() => {
    const header = headerRef.current
    if (!header) {
      return
    }
    const root = document.documentElement
    const update = () => root.style.setProperty('--season-header-h', `${header.offsetHeight}px`)
    update()
    if (typeof ResizeObserver === 'undefined') {
      return
    }
    const observer = new ResizeObserver(update)
    observer.observe(header)
    return () => observer.disconnect()
  }, [])

  // Keep last successful standings for the same season & mode visible during 400 errors.
  const [lastStandings, setLastStandings] = useState<NormalizedSeasonStandings | null>(null)
  if (
    normalizedData &&
    normalizedData.season === parsedYear &&
    normalizedData.mode === mode &&
    normalizedData !== lastStandings
  ) {
    setLastStandings(normalizedData)
  } else if (
    lastStandings !== null &&
    (lastStandings.season !== parsedYear || lastStandings.mode !== mode)
  ) {
    setLastStandings(null)
  }

  // A new season closes the scenario panel (state adjusted during render, no effect).
  const [shownYear, setShownYear] = useState(parsedYear)
  if (parsedYear !== shownYear) {
    setShownYear(parsedYear)
    setScenarioOpen(false)
  }

  const { inlineErrors, handledInPanel } = useMemo(
    () =>
      mapInlineScenarioError(
        activeQuery.isError ? activeQuery.error : null,
        scenarioOpen,
        scenario.system === 'custom',
        t,
        lang,
      ),
    [activeQuery.isError, activeQuery.error, scenarioOpen, scenario.system, t, lang],
  )

  const showStandingsPageError = activeQuery.isError && !handledInPanel
  const displayStandings = activeQuery.isError
    ? handledInPanel
      ? lastStandings
      : null
    : normalizedData

  const updateScenario = useCallback(
    (updater: (prev: Scenario) => Scenario) => {
      setSearchParams(
        (prevParams) => {
          const prevScenario = parseScenario(prevParams, defaultSystemForYear(parsedYear))
          return scenarioToParams(updater(prevScenario))
        },
        { replace: true },
      )
    },
    [parsedYear, setSearchParams],
  )

  const handleSystemChange = useCallback(
    (nextSystem: SystemId) => {
      if (nextSystem === 'custom') {
        const currentStandings = displayStandings
        updateScenario((prev) => ({
          ...prev,
          system: 'custom',
          custom:
            prev.custom ??
            (currentStandings
              ? customFromRules(currentStandings.rules)
              : createDefaultCustomConfig()),
        }))
        setScenarioOpen(true)
        return
      }

      updateScenario((prev) => ({
        ...prev,
        system: nextSystem,
        custom: null,
      }))
    },
    [updateScenario, displayStandings],
  )

  const handleYearChange = useCallback(
    (nextYear: number) => {
      setScenarioOpen(false)
      const rawSystem = searchParams.get('system')?.trim()
      const hasExplicitSystem = isKnownSystemId(rawSystem)
      const nextScenario = scenarioForYearChange(scenario, hasExplicitSystem, nextYear)
      const tabSuffix = getTabSuffix(location.pathname)
      const basePath =
        mode === 'constructors' ? `/season/${nextYear}/constructors` : `/season/${nextYear}`
      navigate(to(`${basePath}${tabSuffix}?${scenarioToParams(nextScenario).toString()}`))
    },
    [location.pathname, mode, navigate, scenario, searchParams, to],
  )

  const handleResetScenario = useCallback(() => {
    updateScenario(() => createDefaultScenario(defaultSystemForYear(parsedYear)))
  }, [parsedYear, updateScenario])

  const handleCloseScenario = useCallback(() => {
    setScenarioOpen(false)
  }, [])

  const refetchStandings = useCallback(() => {
    void refetchActiveQuery()
  }, [refetchActiveQuery])

  const seasons = seasonsQuery.data ?? []
  const systems = systemsQuery.data ?? []
  const realChampionId = displayStandings?.realChampion?.id ?? null
  const tabSuffix = getTabSuffix(location.pathname)
  const basePath =
    parsedYear !== null
      ? mode === 'constructors'
        ? `/season/${parsedYear}/constructors`
        : `/season/${parsedYear}`
      : ''

  const contextValue = useMemo<SeasonLayoutContextValue | null>(() => {
    if (parsedYear === null) {
      return null
    }
    return {
      mode,
      year: parsedYear,
      scenario,
      isDesktop,
      scenarioOpen,
      displayStandings,
      standingsIsError: activeQuery.isError,
      standingsError: activeQuery.error,
      showStandingsPageError,
      refetchStandings,
      realChampionId,
      updateScenario,
      selectSystem: handleSystemChange,
    }
  }, [
    mode,
    parsedYear,
    scenario,
    isDesktop,
    scenarioOpen,
    displayStandings,
    activeQuery.isError,
    activeQuery.error,
    showStandingsPageError,
    refetchStandings,
    realChampionId,
    updateScenario,
    handleSystemChange,
  ])

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-dvh flex-col bg-bg text-text">
        <header
          ref={headerRef}
          className="sticky top-0 z-30 border-b border-border bg-bg/95 backdrop-blur-sm"
        >
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <BrandLink />
              <nav aria-label={t('nav.primaryAria')} className="flex items-center gap-3.5 sm:gap-4">
                <DriversLink />
                <CircuitsLink />
                <AboutLink />
              </nav>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <HeaderSearch className="w-full sm:w-48" />
              <YearSelect
                seasons={seasons}
                selectedYear={parsedYear}
                onChange={handleYearChange}
              />
              <SystemPicker
                systems={systems}
                selectedSystem={scenario.system}
                realSystem={displayStandings?.realSystem ?? null}
                onChange={handleSystemChange}
                disabled={parsedYear === null}
              />
              <button
                ref={scenarioButtonRef}
                type="button"
                disabled={parsedYear === null}
                aria-expanded={scenarioOpen}
                aria-haspopup="dialog"
                aria-label={
                  activeScenarioCount === 0
                    ? t('scenario.buttonLabel')
                    : t('scenario.buttonAriaWithCount', { count: activeScenarioCount })
                }
                onClick={() => setScenarioOpen((prev) => !prev)}
                className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:text-[13px] ${
                  scenarioOpen || activeScenarioCount > 0
                    ? 'border-[#3a4250] bg-surface-2 text-text'
                    : 'border-border bg-surface text-text hover:border-[#363d48]'
                }`}
              >
                <span>{t('scenario.buttonLabel')}</span>
                {activeScenarioCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none tabular-nums text-white"
                  >
                    {activeScenarioCount}
                  </span>
                )}
              </button>
              <LanguageSwitch />
            </div>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6">
          {parsedYear === null || contextValue === null ? (
            <section className="max-w-lg space-y-4">
              <h1 className="text-2xl font-bold tracking-tight text-text">
                {t('page.invalidSeasonTitle')}
              </h1>
              <ErrorPanel
                title={t('page.invalidSeasonTitle')}
                detail={t('page.invalidSeasonDetail', { rawYear: rawYear ?? '' })}
                showBackLink
              />
            </section>
          ) : (
            <>
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h1 className="text-xl font-bold tracking-tight tabular-nums text-text sm:text-2xl">
                    {mode === 'constructors'
                      ? t('page.constructorsHeading', { year: parsedYear })
                      : t('page.seasonHeading', { year: parsedYear })}
                  </h1>

                  <nav
                    aria-label={t('championship.navAriaLabel')}
                    className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-surface p-[3px]"
                  >
                    <Link
                      to={{
                        pathname: to(`/season/${parsedYear}${tabSuffix}`),
                        search: location.search,
                      }}
                      aria-current={mode === 'drivers' ? 'page' : undefined}
                      className={championshipLinkClass(mode === 'drivers')}
                    >
                      {t('championship.drivers')}
                    </Link>
                    <Link
                      to={{
                        pathname: to(`/season/${parsedYear}/constructors${tabSuffix}`),
                        search: location.search,
                      }}
                      aria-current={mode === 'constructors' ? 'page' : undefined}
                      className={championshipLinkClass(mode === 'constructors')}
                    >
                      {t('championship.constructors')}
                    </Link>
                  </nav>
                </div>

                {displayStandings ? (
                  <ChampionHeadline
                    season={displayStandings.season}
                    champion={displayStandings.champion}
                    realChampion={displayStandings.realChampion}
                    championChanged={displayStandings.championChanged}
                    // A season without sprints should not mention a sprint table in its rules line.
                    rules={
                      displayStandings.races.some((race) => race.sprint)
                        ? displayStandings.rules
                        : { ...displayStandings.rules, sprintPoints: [] }
                    }
                    selectedSystemId={displayStandings.system}
                    activeScenarioCount={countActivePayload(
                      displayStandings.scenario,
                      displayStandings.system,
                    )}
                    alternative={displayStandings.alternative}
                    bestCarOnly={displayStandings.bestCarOnly}
                  />
                ) : activeQuery.isError ? null : (
                  <HeadlineSkeleton />
                )}

                <ActiveScenarioChips
                  scenario={scenario}
                  entrants={displayStandings?.entrants ?? []}
                  races={displayStandings?.races ?? []}
                  season={parsedYear}
                  onChangeScenario={updateScenario}
                />

                <nav
                  aria-label={t('tabs.navAriaLabel')}
                  className="flex items-center gap-1 border-b border-border pt-1"
                >
                  <NavLink
                    to={{ pathname: to(basePath), search: location.search }}
                    end
                    className={({ isActive }) => tabLinkClass(isActive)}
                  >
                    {t('tabs.tower')}
                  </NavLink>
                  <NavLink
                    to={{ pathname: to(`${basePath}/compare`), search: location.search }}
                    end
                    className={({ isActive }) => tabLinkClass(isActive)}
                  >
                    {t('tabs.compare')}
                  </NavLink>
                  <NavLink
                    to={{ pathname: to(`${basePath}/progression`), search: location.search }}
                    end
                    className={({ isActive }) => tabLinkClass(isActive)}
                  >
                    {t('tabs.progression')}
                  </NavLink>
                </nav>
              </div>

              <SeasonLayoutContext.Provider value={contextValue}>
                {children ?? <Outlet />}
              </SeasonLayoutContext.Provider>

              <ScenarioPanel
                key={parsedYear}
                open={scenarioOpen}
                isDesktop={isDesktop}
                season={parsedYear}
                scenario={scenario}
                entrants={displayStandings?.entrants ?? []}
                races={displayStandings?.races ?? []}
                rules={displayStandings?.rules ?? null}
                restoreFocusRef={scenarioButtonRef}
                inlineErrors={inlineErrors}
                onChangeScenario={updateScenario}
                onReset={handleResetScenario}
                onClose={handleCloseScenario}
              />
            </>
          )}
        </main>

        <SiteFooter className="mt-8" />
      </div>
    </MotionConfig>
  )
}

function HeadlineSkeleton() {
  return (
    <div aria-busy="true" className="space-y-2">
      <div className="h-[62px] rounded-md border border-border bg-surface motion-safe:animate-pulse" />
      <div className="h-3.5 w-48 rounded bg-surface motion-safe:animate-pulse" />
    </div>
  )
}
