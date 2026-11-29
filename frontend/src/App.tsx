import { lazy, Suspense, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Outlet, Route, Routes, useLocation } from 'react-router'
import { ErrorBoundary } from './components/ErrorBoundary'
import { SimplePage } from './components/layout/SiteChrome'
import type { Language } from './i18n'
import { useLocalizedPath } from './i18n/useLocalizedPath'

// Each page is its own chunk: the home page does not download the tower's animation library
// (motion) and only the Progression tab downloads Recharts.
const HomePage = lazy(() => import('./routes/HomePage').then((m) => ({ default: m.HomePage })))
const AboutPage = lazy(() => import('./routes/AboutPage').then((m) => ({ default: m.AboutPage })))
const DriversPage = lazy(() =>
  import('./routes/DriversPage').then((m) => ({ default: m.DriversPage })),
)
const DriverProfilePage = lazy(() =>
  import('./routes/DriverProfilePage').then((m) => ({ default: m.DriverProfilePage })),
)
const CircuitsPage = lazy(() =>
  import('./routes/CircuitsPage').then((m) => ({ default: m.CircuitsPage })),
)
const CircuitPage = lazy(() =>
  import('./routes/CircuitPage').then((m) => ({ default: m.CircuitPage })),
)
const SeasonLayout = lazy(() =>
  import('./components/season/SeasonLayout').then((m) => ({ default: m.SeasonLayout })),
)
const ConstructorsLayout = lazy(() =>
  import('./routes/ConstructorsPage').then((m) => ({ default: m.ConstructorsLayout })),
)
const TowerTab = lazy(() => import('./routes/SeasonPage').then((m) => ({ default: m.TowerTab })))
const CompareTab = lazy(() => import('./routes/CompareTab').then((m) => ({ default: m.CompareTab })))
const ProgressionTab = lazy(() =>
  import('./routes/ProgressionTab').then((m) => ({ default: m.ProgressionTab })),
)

function TabFallback() {
  return <div aria-busy="true" className="min-h-[440px]" />
}

function PageFallback() {
  return <div aria-busy="true" className="min-h-dvh bg-bg" />
}

function NotFoundPage() {
  const { t } = useTranslation()
  const { to } = useLocalizedPath()
  return (
    <SimplePage>
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
        <h1 className="m-0 text-[clamp(2rem,5vw,3.5rem)] leading-[1.02] font-bold tracking-[-0.04em] text-text">
          {t('page.notFoundTitle')}
        </h1>
        <p className="mt-3 mb-0 max-w-md text-sm leading-relaxed text-muted sm:text-base">
          {t('page.notFoundDetail')}
        </p>
        <div className="mt-6">
          <Link
            to={to('/')}
            className="inline-flex h-9 items-center rounded-md border border-border bg-surface px-4 text-xs font-medium text-text no-underline transition-colors hover:border-border-strong hover:bg-surface-2 active:translate-y-px"
          >
            {t('page.backHome')}
          </Link>
        </div>
      </main>
    </SimplePage>
  )
}

/** Keeps i18next and <html lang> in step with the URL: English at /…, Turkish at /tr/…. */
function LanguageRoot({ lang }: { lang: Language }) {
  const { i18n } = useTranslation()
  useEffect(() => {
    if (i18n.resolvedLanguage !== lang) {
      void i18n.changeLanguage(lang)
    }
    document.documentElement.lang = lang
  }, [i18n, lang])
  const { pathname } = useLocation()
  // A lazy page whose chunk fails to load (e.g. after a deploy) shows a reload prompt, not a blank page.
  return (
    <ErrorBoundary key={pathname}>
      <Suspense fallback={<PageFallback />}>
        <Outlet />
      </Suspense>
    </ErrorBoundary>
  )
}

function pageRoutes() {
  return (
    <>
      <Route index element={<HomePage />} />
      <Route path="about" element={<AboutPage />} />
      <Route path="drivers" element={<DriversPage />} />
      <Route path="driver/:id" element={<DriverProfilePage />} />
      <Route path="circuits" element={<CircuitsPage />} />
      <Route path="circuit/:id" element={<CircuitPage />} />
      <Route path="season/:year/constructors" element={<ConstructorsLayout />}>
        <Route
          index
          element={
            <Suspense fallback={<TabFallback />}>
              <TowerTab />
            </Suspense>
          }
        />
        <Route
          path="compare"
          element={
            <Suspense fallback={<TabFallback />}>
              <CompareTab />
            </Suspense>
          }
        />
        <Route
          path="progression"
          element={
            <ErrorBoundary>
              <Suspense fallback={<TabFallback />}>
                <ProgressionTab />
              </Suspense>
            </ErrorBoundary>
          }
        />
      </Route>
      <Route path="season/:year" element={<SeasonLayout />}>
        <Route
          index
          element={
            <Suspense fallback={<TabFallback />}>
              <TowerTab />
            </Suspense>
          }
        />
        <Route
          path="compare"
          element={
            <Suspense fallback={<TabFallback />}>
              <CompareTab />
            </Suspense>
          }
        />
        <Route
          path="progression"
          element={
            <ErrorBoundary>
              <Suspense fallback={<TabFallback />}>
                <ProgressionTab />
              </Suspense>
            </ErrorBoundary>
          }
        />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </>
  )
}

export function App() {
  return (
    <Routes>
      <Route path="tr" caseSensitive element={<LanguageRoot lang="tr" />}>
        {pageRoutes()}
      </Route>
      <Route path="/" element={<LanguageRoot lang="en" />}>
        {pageRoutes()}
      </Route>
    </Routes>
  )
}

export default App
