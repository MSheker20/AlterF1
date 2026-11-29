import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { ApiError } from '../../api/client'
import { apiErrorText } from '../../i18n/apiErrors'
import { useLocalizedPath } from '../../i18n/useLocalizedPath'

export const DEFAULT_SEASON_ROUTE = '/season/1988?system=1991'

export interface ErrorPanelProps {
  title: string
  detail: string
  showBackLink?: boolean
  onRetry?: () => void
}

export function ErrorPanel({
  title,
  detail,
  showBackLink = false,
  onRetry,
}: ErrorPanelProps) {
  const { t } = useTranslation()
  const { to } = useLocalizedPath()

  return (
    <div
      role="alert"
      className="rounded-lg border border-border border-l-[3px] border-l-err bg-surface p-5"
    >
      <p className="m-0 text-sm font-semibold text-text">{title}</p>
      {detail && <p className="mt-1.5 text-sm text-muted">{detail}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-9 cursor-pointer items-center rounded-md border border-border bg-surface px-3.5 text-xs font-medium text-text transition-colors hover:border-border-strong hover:bg-surface-2 active:translate-y-px"
          >
            {t('page.retry')}
          </button>
        )}
        {showBackLink && (
          <Link
            to={to(DEFAULT_SEASON_ROUTE)}
            className="inline-flex h-9 items-center rounded-md border border-border bg-surface px-3.5 text-xs font-medium text-text no-underline transition-colors hover:border-border-strong hover:bg-surface-2 active:translate-y-px"
          >
            {t('page.backToDefaultSeason')}
          </Link>
        )}
      </div>
    </div>
  )
}

interface QueryErrorStateProps {
  error: unknown
  onRetry: () => void
}

export function QueryErrorState({ error, onRetry }: QueryErrorStateProps) {
  const { t } = useTranslation()
  const { lang } = useLocalizedPath()

  if (error instanceof ApiError) {
    const { title, detail } = apiErrorText(t, lang, error)
    return (
      <ErrorPanel
        title={title}
        detail={detail}
        showBackLink={error.status === 400 || error.status === 404}
        onRetry={onRetry}
      />
    )
  }

  return (
    <ErrorPanel
      title={t('page.genericErrorTitle')}
      detail={error instanceof Error ? error.message : t('page.genericErrorDetail')}
      onRetry={onRetry}
    />
  )
}

export interface StandingsErrorBannerProps {
  error: unknown
  onRetry: () => void
}

export function StandingsErrorBanner({ error, onRetry }: StandingsErrorBannerProps) {
  const { t } = useTranslation()
  const { lang } = useLocalizedPath()
  const apiText = error instanceof ApiError ? apiErrorText(t, lang, error) : null
  const title = apiText ? apiText.title : t('page.genericErrorTitle')
  const detail = apiText
    ? apiText.detail
    : error instanceof Error
      ? error.message
      : t('page.genericErrorDetail')

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border border-l-[3px] border-l-err bg-surface px-4 py-2.5 text-xs"
    >
      <p className="m-0 text-muted">
        <span className="font-semibold text-text">{title}</span>
        {detail ? ` — ${detail}` : null}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex h-9 shrink-0 cursor-pointer items-center rounded-md border border-border bg-surface px-3 text-xs font-medium text-text transition-colors hover:border-border-strong hover:bg-surface-2 active:translate-y-px"
      >
        {t('page.retry')}
      </button>
    </div>
  )
}
