import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Highlight, SeasonSummary } from '../api/types'
import { HomePage } from './HomePage'

const SEASONS: SeasonSummary[] = [
  { year: 1988, champion: { driverId: 'ayrton-senna', driverName: 'Ayrton Senna' } },
  { year: 2008, champion: { driverId: 'lewis-hamilton', driverName: 'Lewis Hamilton' } },
]

const HIGHLIGHTS: Highlight[] = [
  {
    season: 1988,
    realSystem: '1961',
    realChampion: { driverId: 'ayrton-senna', driverName: 'Ayrton Senna', points: 90 },
    realChampionConstructorId: 'mclaren',
    alternatives: [
      {
        system: '1991',
        champion: { driverId: 'alain-prost', driverName: 'Alain Prost', points: 105 },
        championConstructorId: 'mclaren',
        realChampionPosition: 2,
        realChampionPoints: 94,
      },
    ],
  },
  {
    season: 2008,
    realSystem: '2003',
    realChampion: { driverId: 'lewis-hamilton', driverName: 'Lewis Hamilton', points: 98 },
    realChampionConstructorId: 'mclaren',
    alternatives: [
      {
        system: '1961',
        champion: { driverId: 'felipe-massa', driverName: 'Felipe Massa', points: 70 },
        championConstructorId: 'ferrari',
        realChampionPosition: 2,
        realChampionPoints: 68,
      },
    ],
  },
]

type Row = [driverId: string, driverName: string, driverCode: string, points: number]

const ENTRANTS_2008: Row[] = [
  ['lewis-hamilton', 'Lewis Hamilton', 'HAM', 98],
  ['felipe-massa', 'Felipe Massa', 'MAS', 97],
  ['kimi-raikkonen', 'Kimi Räikkönen', 'RAI', 75],
]

function standings(excluded: string[]) {
  const rows = ENTRANTS_2008.filter(([id]) => !excluded.includes(id))
  const champion = { driverId: rows[0][0], driverName: rows[0][1], points: rows[0][3] }
  return {
    season: 2008,
    system: '2003',
    champion,
    realChampion: { driverId: 'lewis-hamilton', driverName: 'Lewis Hamilton', points: 98 },
    championChanged: champion.driverId !== 'lewis-hamilton',
    scenario: { excludedDrivers: excluded },
    entrants: ENTRANTS_2008.map(([driverId, driverName, driverCode]) => ({
      driverId,
      driverName,
      driverCode,
      constructorId: 'ferrari',
      constructorName: 'Ferrari',
      excluded: excluded.includes(driverId),
    })),
    standings: rows.map(([driverId, driverName, driverCode, points], i) => ({
      position: i + 1,
      realPosition: null,
      positionChange: null,
      driverId,
      driverName,
      driverCode,
      constructorId: 'ferrari',
      constructorName: 'Ferrari',
      points,
      realPoints: null,
      wins: 0,
      podiums: 0,
      results: [],
    })),
  }
}

function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve({ ok: status < 300, status, statusText: 'OK', json: async () => body })
}

function stubApi(highlightsStatus = 200) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url === '/api/v1/highlights') {
        return highlightsStatus === 200
          ? jsonResponse(HIGHLIGHTS)
          : jsonResponse({ title: 'Server error' }, highlightsStatus)
      }
      if (url === '/api/v1/seasons') {
        return jsonResponse(SEASONS)
      }
      const match = /^\/api\/v1\/seasons\/2008\/standings\?system=2003(?:&exclude=(.+))?$/.exec(url)
      if (match) {
        return jsonResponse(standings(match[1] ? decodeURIComponent(match[1]).split(',') : []))
      }
      if (url.includes('/standings')) {
        return jsonResponse({ title: 'Not Found', status: 404 }, 404)
      }
      return jsonResponse({ status: 'UP' })
    }),
  )
}

function renderHome() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<HomePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('HomePage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the changed seasons on the strip, newest selected, and switches on click', async () => {
    stubApi()
    renderHome()

    const strip = await screen.findByRole('group', { name: /Seasons from 1950/ })
    const marks = within(strip).getAllByRole('button')
    expect(marks.map((m) => m.getAttribute('aria-label'))).toEqual(['1988', '2008'])
    expect(within(strip).getByRole('button', { name: '2008' })).toHaveAttribute('aria-pressed', 'true')
    expect(
      screen.getByRole('link', { name: '2008 under 1961 rules: Felipe Massa instead of Lewis Hamilton' }),
    ).toHaveAttribute('href', '/season/2008?system=1961')

    await userEvent.click(within(strip).getByRole('button', { name: '1988' }))

    const prost = screen.getByRole('link', {
      name: '1988 under 1991 rules: Alain Prost instead of Ayrton Senna',
    })
    expect(prost).toHaveAttribute('href', '/season/1988?system=1991')
    expect(within(prost).getByText('Senna finishes P2')).toBeInTheDocument()

    // The large previous/next buttons step through the same seasons.
    expect(screen.getByRole('button', { name: 'Previous changed season' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Next changed season' }))
    expect(within(strip).getByRole('button', { name: '2008' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Next changed season' })).toBeDisabled()
  })

  it('opens with the newest champion removed, under that season’s own rules', async () => {
    stubApi()
    renderHome()

    expect(
      await screen.findByText(
        'Without Hamilton, Felipe Massa is the 2008 champion instead of Lewis Hamilton.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See the full 2008 standings' })).toHaveAttribute(
      'href',
      '/season/2008?system=2003&exclude=lewis-hamilton',
    )
  })

  it('removes and restores drivers from the card', async () => {
    stubApi()
    renderHome()

    await userEvent.click(await screen.findByRole('button', { name: 'Put Lewis Hamilton back' }))
    expect(
      await screen.findByText('Lewis Hamilton is the 2008 champion. Remove a driver to see what changes.'),
    ).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Remove Felipe Massa' }))
    expect(
      await screen.findByText('Without Massa, Lewis Hamilton is still the 2008 champion.'),
    ).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Remove Lewis Hamilton' }))
    expect(
      await screen.findByText(
        'Without Massa and Hamilton, Kimi Räikkönen is the 2008 champion instead of Lewis Hamilton.',
      ),
    ).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Put everyone back' }))
    expect(await screen.findByText('Nobody removed yet')).toBeInTheDocument()
  })

  it('starts another season from its own champion', async () => {
    stubApi()
    renderHome()

    const select = await screen.findByRole('combobox', { name: 'Season' })
    await userEvent.selectOptions(select, '1988')

    expect(screen.getByRole('link', { name: 'See the full 1988 standings' })).toHaveAttribute(
      'href',
      '/season/1988?system=1961&exclude=ayrton-senna',
    )
  })

  it('shows a retryable error when highlights fail', async () => {
    stubApi(500)
    renderHome()

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the highlights.')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})
