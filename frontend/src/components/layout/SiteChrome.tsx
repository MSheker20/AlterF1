import type { ReactNode, Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useLocation } from 'react-router'
import { switchLanguagePath } from '../../i18n'
import { useLocalizedPath } from '../../i18n/useLocalizedPath'
import { HealthBadge } from '../HealthBadge'
import { HeaderSearch } from './HeaderSearch'
import { Logo } from './Logo'

export { HeaderSearch }

/** The AlterF1 logo; always leads back to the home page. */
export function BrandLink() {
  const { t } = useTranslation()
  const { to } = useLocalizedPath()
  return (
    <Link
      to={to('/')}
      aria-label={t('brand')}
      className="group inline-flex shrink-0 items-center text-text no-underline"
    >
      <Logo className="h-[26px] w-auto transition-transform duration-200 group-hover:-translate-y-px group-active:translate-y-0" />
    </Link>
  )
}

/** The same page in the other language (EN at /…, TR at /tr/…), keeping the query string. */
export function LanguageSwitch() {
  const { t, i18n } = useTranslation()
  const { lang } = useLocalizedPath()
  const location = useLocation()
  const target = lang === 'tr' ? 'en' : 'tr'
  return (
    <Link
      to={`${switchLanguagePath(location.pathname, target)}${location.search}`}
      hrefLang={target}
      onClick={() => void i18n.changeLanguage(target)}
      lang={target}
      aria-label={t('lang.switchAria')}
      className="inline-flex h-9 shrink-0 items-center border border-border px-3 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted no-underline transition-colors hover:border-border-strong hover:text-text active:translate-y-px"
    >
      {target}
    </Link>
  )
}

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return `relative inline-flex h-14 items-center text-[13px] font-medium no-underline transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-left after:bg-accent after:transition-transform after:duration-200 ${
    isActive ? 'text-text after:scale-x-100' : 'text-muted after:scale-x-0 hover:text-text hover:after:scale-x-100'
  }`
}

function PrimaryNav() {
  const { t } = useTranslation()
  const { to } = useLocalizedPath()
  return (
    <nav aria-label={t('nav.primaryAria')} className="flex items-center gap-5 sm:gap-6">
      <NavLink to={to('/drivers')} className={navLinkClass}>
        {t('nav.drivers')}
      </NavLink>
      <NavLink to={to('/circuits')} className={navLinkClass}>
        {t('nav.circuits')}
      </NavLink>
      <NavLink to={to('/about')} className={navLinkClass}>
        {t('nav.about')}
      </NavLink>
    </nav>
  )
}

/** Site header shared by every page: logo, primary nav, search and language. */
export function SiteHeader({ ref }: { ref?: Ref<HTMLElement> }) {
  return (
    <header ref={ref} className="sticky top-0 z-30 border-b border-border bg-bg/90 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-4 px-4 sm:px-6 md:flex-nowrap lg:gap-x-8">
        <div className="flex h-14 items-center">
          <BrandLink />
        </div>
        <div className="order-3 -mx-4 w-[calc(100%+2rem)] overflow-x-auto border-t border-border-soft px-4 sm:-mx-6 sm:w-[calc(100%+3rem)] sm:px-6 md:order-none md:mx-0 md:w-auto md:border-0 md:px-0">
          <PrimaryNav />
        </div>
        <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2">
          <HeaderSearch className="w-full max-w-64 min-w-0 md:w-52 lg:w-64" />
          <LanguageSwitch />
        </div>
      </div>
    </header>
  )
}

/** Footer with the F1DB attribution required by its CC BY 4.0 licence. */
export function SiteFooter({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  return (
    <footer className={`border-t border-border ${className}`}>
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 sm:px-6">
        <p className="m-0 font-mono text-[11px] tracking-wide text-muted">
          {t('footer.dataPrefix')}
          <a
            href="https://github.com/f1db/f1db"
            target="_blank"
            rel="noopener noreferrer"
            className="text-text underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-accent"
          >
            {t('footer.f1dbName')}
          </a>
          {t('footer.licenseSuffix')}
        </p>
        <HealthBadge />
      </div>
    </footer>
  )
}

/** Header + main + footer for pages outside a season. */
export function SimplePage({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-text">
      <SiteHeader />
      {children}
      <SiteFooter />
    </div>
  )
}
