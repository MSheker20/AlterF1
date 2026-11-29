import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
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

function standings(system: string, rows: [string, string, string, number][]) {
  return {
    season: 2008,
    system,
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

const STANDINGS_2008: Record<string, unknown> = {
  '2003': standings('2003', [
    ['lewis-hamilton', 'Lewis Hamilton', 'HAM', 98],
    ['felipe-massa', 'Felipe Massa', 'MAS', 97],
  ]),
  '1961': standings('1961', [
    ['felipe-massa', 'Felipe Massa', 'MAS', 70],
    ['lewis-hamilton', 'Lewis Hamilton', 'HAM', 68],
  ]),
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
      const match = /^\/api\/v1\/seasons\/2008\/standings\?system=(\d{4})$/.exec(url)
      if (match && STANDINGS_2008[match[1]]) {
        return jsonResponse(STANDINGS_2008[match[1]])
      }
      return jsonResponse({ status: 'UP' })
    }),
  )
}

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>
}

function renderHome() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="*" element={<LocationProbe />} />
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
    expect(screen.getByText(/In 2 seasons/)).toBeInTheDocument()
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

  it('features the biggest swing and flips it between the two systems', async () => {
    stubApi()
    renderHome()

    // Both seasons drop the real champion to P2; the tie goes to the newer one.
    const open = await screen.findByRole('link', { name: 'Open the 2008 season' })
    expect(open).toHaveAttribute('href', '/season/2008?system=2003')

    await userEvent.click(screen.getByRole('button', { name: 'Show the standings under 1961 rules' }))

    expect(screen.getByRole('button', { name: 'Show the standings under 1961 rules' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Play animation' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open the 2008 season' })).toHaveAttribute(
      'href',
      '/season/2008?system=1961',
    )
    const rows = await screen.findAllByRole('listitem')
    expect(within(rows[0]).getByText('MAS')).toBeInTheDocument()
  })

  it('opens a season from the year picker', async () => {
    stubApi()
    renderHome()

    const select = await screen.findByRole('combobox', { name: 'Season' })
    await screen.findByRole('option', { name: '1988' })
    await userEvent.selectOptions(select, '1988')

    expect(await screen.findByTestId('location')).toHaveTextContent('/season/1988')
  })

  it('shows a retryable error when highlights fail', async () => {
    stubApi(500)
    renderHome()

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the highlights.')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})
