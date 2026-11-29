import { useTranslation } from 'react-i18next'
import { useSystems } from '../api/standings'
import { SimplePage } from '../components/layout/SiteChrome'
import { formatPoints } from '../lib/format'

const SYSTEM_RULE_KEYS = {
  '1950': 'about.system1950',
  '1961': 'about.system1961',
  '1991': 'about.system1991',
  '2003': 'about.system2003',
  '2010': 'about.system2010',
} as const

const SYSTEM_IDS = Object.keys(SYSTEM_RULE_KEYS) as (keyof typeof SYSTEM_RULE_KEYS)[]

const NOTE_SECTIONS = [
  ['about.halfPointsHeading', 'about.halfPointsBody'],
  ['about.doublePointsHeading', 'about.doublePointsBody'],
  ['about.fiftiesHeading', 'about.fiftiesBody'],
  ['about.sprintHeading', 'about.sprintBody'],
  ['about.ineligibleHeading', 'about.ineligibleBody'],
] as const

/** How the points systems are modelled, the notes behind unusual points, and the F1DB attribution. */
export function AboutPage() {
  const { t } = useTranslation()
  const systemsQuery = useSystems()

  return (
    <SimplePage>
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-10 px-4 py-8 sm:px-6 sm:py-12">
        <header className="flex flex-col gap-3">
          <h1 className="m-0 text-[clamp(2rem,5vw,3.5rem)] leading-[1.02] font-bold tracking-[-0.04em] text-text">
            {t('about.title')}
          </h1>
          <p className="m-0 text-sm leading-relaxed text-muted sm:text-base">{t('about.intro')}</p>
        </header>

        <section aria-labelledby="systems-heading" className="flex flex-col gap-3">
          <h2 id="systems-heading" className="m-0 text-2xl font-bold tracking-[-0.03em] text-text sm:text-3xl">
            {t('about.systemsHeading')}
          </h2>
          <p className="m-0 text-sm leading-relaxed text-muted sm:text-base">{t('about.systemsIntro')}</p>
          <div className="overflow-x-auto rounded-lg border border-border bg-surface">
            <table className="w-full min-w-[480px] border-collapse text-left text-sm">
              <thead className="border-b border-border bg-surface">
                <tr>
                  <th scope="col" className="eyebrow px-3.5 py-3">{t('about.colSystem')}</th>
                  <th scope="col" className="eyebrow px-3.5 py-3">{t('about.colPoints')}</th>
                  <th scope="col" className="eyebrow px-3.5 py-3">{t('about.colRules')}</th>
                </tr>
              </thead>
              <tbody>
                {/* Rows are known up front, so the table does not shift the page when data arrives. */}
                {SYSTEM_IDS.map((id) => {
                  const system = systemsQuery.data?.find((s) => s.id === id)
                  return (
                    <tr key={id} className="border-b border-border-soft align-top last:border-b-0">
                      <th scope="row" className="num px-3.5 py-3 font-semibold text-text">
                        {id}
                        <span className="block min-h-4 text-xs font-normal text-muted">
                          {system ? `${system.firstSeason}–${system.lastSeason ?? ''}` : ''}
                        </span>
                      </th>
                      <td className="num px-3.5 py-3 text-text">
                        {system ? system.racePoints.map(formatPoints).join('-') : '…'}
                      </td>
                      <td className="px-3.5 py-3 text-muted">{t(SYSTEM_RULE_KEYS[id])}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="era-heading" className="flex flex-col gap-2">
          <h2 id="era-heading" className="m-0 text-2xl font-bold tracking-[-0.03em] text-text sm:text-3xl">{t('about.eraHeading')}</h2>
          <p className="m-0 text-sm leading-relaxed text-muted sm:text-base">{t('about.eraBody')}</p>
        </section>

        <section aria-labelledby="constructors-heading" className="flex flex-col gap-2">
          <h2 id="constructors-heading" className="m-0 text-2xl font-bold tracking-[-0.03em] text-text sm:text-3xl">
            {t('about.constructorsHeading')}
          </h2>
          <p className="m-0 text-sm leading-relaxed text-muted sm:text-base">{t('about.constructorsBody')}</p>
        </section>

        <section aria-labelledby="profiles-heading" className="flex flex-col gap-2">
          <h2 id="profiles-heading" className="m-0 text-2xl font-bold tracking-[-0.03em] text-text sm:text-3xl">
            {t('about.profilesHeading')}
          </h2>
          <p className="m-0 text-sm leading-relaxed text-muted sm:text-base">{t('about.profilesBody')}</p>
        </section>

        <section aria-labelledby="notes-heading" className="flex flex-col gap-4">
          <h2 id="notes-heading" className="m-0 text-2xl font-bold tracking-[-0.03em] text-text sm:text-3xl">
            {t('about.notesHeading')}
          </h2>
          <dl className="m-0 space-y-4">
            {NOTE_SECTIONS.map(([heading, body]) => (
              <div key={heading} className="border-l-2 border-border pl-4">
                <dt className="text-sm font-semibold text-text">{t(heading)}</dt>
                <dd className="m-0 mt-1 text-sm leading-relaxed text-muted">{t(body)}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="data-heading" className="flex flex-col gap-2">
          <h2 id="data-heading" className="m-0 text-2xl font-bold tracking-[-0.03em] text-text sm:text-3xl">{t('about.dataHeading')}</h2>
          <p className="m-0 text-sm leading-relaxed text-muted sm:text-base">{t('about.dataBody')}</p>
          <a
            href="https://github.com/f1db/f1db"
            target="_blank"
            rel="noopener noreferrer"
            className="w-fit text-sm text-text underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-accent"
          >
            {t('about.dataLink')}
          </a>
        </section>
      </main>
    </SimplePage>
  )
}
