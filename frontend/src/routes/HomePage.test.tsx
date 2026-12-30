import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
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

const HAMILTON = (points: number): Row => ['lewis-hamilton', 'Lewis Hamilton', 'HAM', points]
const MASSA = (points: number): Row => ['felipe-massa', 'Felipe Massa', 'MAS', points]
const RAIKKONEN = (points: number): Row => ['kimi-raikkonen', 'Kimi Räikkönen', 'RAI', points]

/** 2008: Massa wins under the 1991 rules, Hamilton under the season's own 2003 rules. */
const ROWS_2008: Record<string, Row[]> = {
  '1991': [MASSA(83), HAMILTON(80), RAIKKONEN(56)],
  '2003': [HAMILTON(98), MASSA(97), RAIKKONEN(75)],
}

function compare(excluded: string[]) {
  const systems = ['1950', '1961', '1991', '2003', '2010'].map((id) => {
    const rows = ROWS_2008[id] ?? ROWS_2008['2003']
    const [driverId, driverName, , points] = rows.filter(([d]) => !excluded.includes(d))[0]
    return { id, champion: { driverId, driverName, points }, championChanged: driverId !== 'lewis-hamilton' }
  })
  return { season: 2008, realSystem: '2003', systems, drivers: [] }
}

function standings(system: string, excluded: string[]) {
  const all = ROWS_2008[system]
  const rows = all.filter(([id]) => !excluded.includes(id))
  const champion = { driverId: rows[0][0], driverName: rows[0][1], points: rows[0][3] }
  return {
    season: 2008,
    system,
    rules: {
      racePoints: [10, 6, 4, 3, 2, 1],
      sprintPoints: [],
      fastestLap: null,
      bestResults: { type: 'all' },
    },
    champion,
    realChampion: { driverId: 'lewis-hamilton', driverName: 'Lewis Hamilton', points: 98 },
    championChanged: champion.driverId !== 'lewis-hamilton',
    scenario: { excludedDrivers: excluded },
    entrants: all.map(([driverId, driverName, driverCode]) => ({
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
      if (url === '/api/v1/systems') {
        return jsonResponse([{ id: '1991', firstSeason: 1991, lastSeason: 2002, racePoints: [10, 6, 4, 3, 2, 1] }])
      }
      const { pathname, searchParams } = new URL(url, 'http://localhost')
      const excluded = searchParams.get('exclude')?.split(',') ?? []
      if (pathname === '/api/v1/seasons/2008/compare') {
        return jsonResponse(compare(excluded))
      }
      if (pathname === '/api/v1/seasons/2008/standings') {
        return jsonResponse(standings(searchParams.get('system') ?? '', excluded))
      }
      if (/\/(standings|compare)/.test(url)) {
        return jsonResponse({ title: 'Not Found', status: 404 }, 404)
      }
      return jsonResponse({ status: 'UP' })
    }),
  )
}

function LocationProbe() {
  const { pathname, search, state } = useLocation()
  return <div data-testid="season">{`${pathname}${search} ${JSON.stringify(state)}`}</div>
}

function renderHome() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/season/:year" element={<LocationProbe />} />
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

  it('opens on other rules moving the title and hands the calculation to the scenario screen', async () => {
    stubApi()
    renderHome()

    const result = await screen.findByText('Champion under 1991 rules')
    expect(result.closest('[role="status"]')).toHaveTextContent('Felipe MassaIn reality: Lewis Hamilton')

    const rules = screen.getByRole('group', { name: 'Change the rules' })
    expect(within(rules).getByRole('button', { pressed: true })).toHaveTextContent('1991 rules 10-6-4-3-2-1Massa')
    expect(within(rules).getByRole('button', { name: /^2003 rules/ })).toHaveTextContent(
      "2003 rules that year's rules Hamilton",
    )

    expect(screen.getByRole('link', { name: 'Full 2008 standings' })).toHaveAttribute(
      'href',
      '/season/2008?system=1991',
    )
    expect(screen.getByRole('link', { name: 'Build your own points system' })).toHaveAttribute(
      'href',
      `/season/2008?system=custom&custom=${encodeURIComponent('10,6,4,3,2,1')}`,
    )

    await userEvent.click(screen.getByRole('link', { name: 'Open in the scenario screen' }))
    expect(screen.getByTestId('season')).toHaveTextContent('/season/2008?system=1991 {"openScenario":true}')
  })

  it('changes the rules and the drivers together', async () => {
    stubApi()
    renderHome()

    await userEvent.click(await screen.findByRole('button', { name: /^2003 rules/ }))
    const status = () => screen.getByRole('status', { name: 'Result' })
    await waitFor(() => expect(status()).toHaveTextContent('Real championLewis Hamilton'))

    await userEvent.click(screen.getByRole('button', { name: 'Remove Lewis Hamilton' }))
    await waitFor(() =>
      expect(status()).toHaveTextContent('Champion without HamiltonFelipe MassaIn reality: Lewis Hamilton'),
    )

    await userEvent.click(screen.getByRole('button', { name: /^1991 rules/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Remove Felipe Massa' }))
    await waitFor(() =>
      expect(status()).toHaveTextContent(
        'Champion under 1991 rules, without Massa and HamiltonKimi Räikkönen',
      ),
    )
    expect(screen.getByRole('link', { name: 'Full 2008 standings' })).toHaveAttribute(
      'href',
      `/season/2008?system=1991&exclude=${encodeURIComponent('felipe-massa,lewis-hamilton')}`,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Put everyone back' }))
    await waitFor(() => expect(status()).toHaveTextContent('Champion under 1991 rulesFelipe Massa'))
    expect(screen.queryByRole('group', { name: 'Removed drivers' })).not.toBeInTheDocument()
  })

  it('starts another season under its own rules with everyone in', async () => {
    stubApi()
    renderHome()

    await userEvent.click(await screen.findByRole('button', { name: 'Remove Felipe Massa' }))
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Season' }), '1988')

    expect(screen.getByRole('link', { name: 'Full 1988 standings' })).toHaveAttribute(
      'href',
      '/season/1988?system=1961',
    )
    expect(screen.getByRole('button', { name: 'Previous season' })).toBeDisabled()
  })

  it('loads an example', async () => {
    stubApi()
    renderHome()

    const example = await screen.findByRole('button', { name: '2021 without Verstappen' })
    await userEvent.click(example)
    expect(example).toHaveAttribute('aria-pressed', 'true')
    expect(await screen.findByRole('link', { name: 'Full 2021 standings' })).toHaveAttribute(
      'href',
      '/season/2021?system=2010&exclude=max-verstappen',
    )
  })

  it('shows a retryable error when highlights fail', async () => {
    stubApi(500)
    renderHome()

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the highlights.')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})
