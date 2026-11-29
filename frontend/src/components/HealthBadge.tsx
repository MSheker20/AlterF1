import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { fetchHealth, type Health } from '../api/health'

type HealthState =
  | { kind: 'loading' }
  | { kind: 'ok'; health: Health }
  | { kind: 'error'; message: string }

export function HealthBadge() {
  const { t } = useTranslation()
  const [state, setState] = useState<HealthState>({ kind: 'loading' })

  useEffect(() => {
    const controller = new AbortController()

    fetchHealth(controller.signal)
      .then((health) => {
        if (!controller.signal.aborted) {
          setState({ kind: 'ok', health })
        }
      })
      .catch((err: unknown) => {
        if (
          controller.signal.aborted ||
          (err instanceof Error && err.name === 'AbortError')
        ) {
          return
        }
        const message = err instanceof Error ? err.message : 'Unknown error'
        setState({ kind: 'error', message })
      })

    return () => {
      controller.abort()
    }
  }, [])

  return (
    <div
      role="status"
      aria-live="polite"
      title={state.kind === 'error' ? state.message : undefined}
      className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-1 font-mono text-[11px] tracking-wide text-muted"
    >
      {state.kind === 'loading' && (
        <>
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-muted motion-safe:animate-pulse"
          />
          <span>{t('health.checking')}</span>
        </>
      )}
      {state.kind === 'ok' && (
        <>
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-ok" />
          <span>{t('health.up', { version: state.health.version })}</span>
        </>
      )}
      {state.kind === 'error' && (
        <>
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-err" />
          <span>{t('health.unreachable')}</span>
        </>
      )}
    </div>
  )
}
