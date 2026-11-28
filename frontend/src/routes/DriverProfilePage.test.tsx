import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import type { DriverProfileResponse } from '../api/types'
import i18n from '../i18n'

const SENNA_PROFILE: DriverProfileResponse = {
  id: 'ayrton-senna',
  name: 'Ayrton Senna',
  firstName: 'Ayrton',
  lastName: 'Senna',
  fullName: 'Ayrton Senna da Silva',
  abbreviation: 'SEN',
  permanentNumber: null,
  dateOfBirth: '1960-03-21',
  dateOfDeath: '1994-05-01',
  placeOfBirth: 'São Paulo, Brazil',
  nationalityCountryId: 'brazil',
  nationalityAlpha2: 'BR',
  nationalityName: 'Brazil',
  career: {
    championships: 3,
    raceStarts: 161,
    wins: 41,
    podiums: 80,
    poles: 65,
    fastestLaps: 19,
    points: 614.5,
  },
  seasons: [
    { year: 1988, constructors: [{ id: 'mclaren', name: 'McLaren' }] },
    { year: 1989, constructors: [{ id: 'mclaren', name: 'McLaren' }] },
    { year: 1994, constructors: [{ id: 'williams', name: 'Williams' }] },
  ],
  realChampionshipYears: [1988, 1990, 1991],
  championshipsBySystem: [
    { system: 'S1950', count: 3, years: [1988, 1989, 1991] },
    { system: 'S1961', count: 3, years: [1988, 1990, 1991] },
    { system: 'S1991', count: 2, years: [1990, 1991] },
    { system: 'S2003', count: 2, years: [1990, 1991] },
    { system: 'S2010', count: 4, years: [1988, 1989, 1990, 1991] },
  ],
}

function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 404 ? 'Not Found' : 'OK',
    json: async () => body,
  })
}

function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/*" element={<App />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('DriverProfilePage', () => {
  afterEach(async () => {
    vi.unstubAllGlobals()
    await i18n.changeLanguage('en')
  })

  it('renders profile header, career stats, teams by season, and championships under every system', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url === '/api/v1/drivers/ayrton-senna') {
          return jsonResponse(SENNA_PROFILE)
        }
        return jsonResponse({ status: 'UP' })
      }),
    )

    renderAt('/driver/ayrton-senna')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ayrton Senna' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Ayrton Senna da Silva')).toBeInTheDocument()
    expect(screen.getByText('São Paulo, Brazil')).toBeInTheDocument()
    expect(screen.getByText('614.5')).toBeInTheDocument()

    // Summary line compares real titles to best system.
    expect(screen.getByText('Real: 3 · Best system: 4 (2010)')).toBeInTheDocument()

    // Signature table has one row per scoring system, linking years to /season/{year}?system={id}.
    const table = screen.getByRole('table', { name: 'Championships under every points system' })
    expect(within(table).getByRole('rowheader', { name: '1950 rules' })).toBeInTheDocument()
    expect(within(table).getByRole('rowheader', { name: '1961 rules' })).toBeInTheDocument()
    expect(within(table).getByRole('rowheader', { name: '1991 rules' })).toBeInTheDocument()
    expect(within(table).getByRole('rowheader', { name: '2003 rules' })).toBeInTheDocument()
    expect(within(table).getByRole('rowheader', { name: '2010 rules' })).toBeInTheDocument()

    const link1989Under1950 = within(table).getByRole('link', {
      name: '1989 season under 1950 rules (alternative title)',
    })
    expect(link1989Under1950).toHaveAttribute('href', '/season/1989?system=1950')

    const link1988Under1961 = within(table).getByRole('link', {
      name: '1988 season under 1961 rules (real title)',
    })
    expect(link1988Under1961).toHaveAttribute('href', '/season/1988?system=1961')

    // Teams by season link to the season page.
    expect(screen.getByRole('link', { name: '1994' })).toHaveAttribute('href', '/season/1994')
    expect(screen.getByText('Williams')).toBeInTheDocument()
  })

  it('renders localized Turkish labels, decimal comma, and /tr links', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url === '/api/v1/drivers/ayrton-senna') {
          return jsonResponse(SENNA_PROFILE)
        }
        return jsonResponse({ status: 'UP' })
      }),
    )

    renderAt('/tr/driver/ayrton-senna')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ayrton Senna' }),
    ).toBeInTheDocument()
    expect(screen.getByText('614,5')).toBeInTheDocument()
    expect(screen.getByText('Gerçek: 3 · En iyi sistem: 4 (2010)')).toBeInTheDocument()

    const table = screen.getByRole('table', { name: 'Her puan sisteminde şampiyonluklar' })
    const link = within(table).getByRole('link', {
      name: '1988 sezonu, 1961 kurallarıyla (gerçek şampiyonluk)',
    })
    expect(link).toHaveAttribute('href', '/tr/season/1988?system=1961')
  })

  it('shows a dedicated not-found state on 404', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url === '/api/v1/drivers/unknown-driver') {
          return jsonResponse({ title: 'Driver not found', status: 404, detail: 'Not found' }, 404)
        }
        return jsonResponse({ status: 'UP' })
      }),
    )

    renderAt('/driver/unknown-driver')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Driver not found' }),
    ).toBeInTheDocument()
    expect(screen.getByText('No Formula 1 driver matches "unknown-driver".')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'All drivers' })[0]).toHaveAttribute(
      'href',
      '/drivers',
    )
  })

  it('does not retry on 404 and retries once on 500 errors', async () => {
    let notFoundCalls = 0
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url === '/api/v1/drivers/unknown-driver') {
          notFoundCalls += 1
          return jsonResponse({ title: 'Driver not found', status: 404 }, 404)
        }
        return jsonResponse({ status: 'UP' })
      }),
    )

    const client404 = new QueryClient({
      defaultOptions: { queries: { retry: 1, retryDelay: 0 } },
    })
    const { unmount } = render(
      <QueryClientProvider client={client404}>
        <MemoryRouter initialEntries={['/driver/unknown-driver']}>
          <Routes>
            <Route path="/*" element={<App />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Driver not found' }),
    ).toBeInTheDocument()
    expect(notFoundCalls).toBe(1)
    unmount()

    let serverErrorCalls = 0
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url === '/api/v1/drivers/ayrton-senna') {
          serverErrorCalls += 1
          if (serverErrorCalls === 1) {
            return jsonResponse({ title: 'Server Error', status: 500 }, 500)
          }
          return jsonResponse(SENNA_PROFILE)
        }
        return jsonResponse({ status: 'UP' })
      }),
    )

    const client500 = new QueryClient({
      defaultOptions: { queries: { retry: 1, retryDelay: 0 } },
    })
    render(
      <QueryClientProvider client={client500}>
        <MemoryRouter initialEntries={['/driver/ayrton-senna']}>
          <Routes>
            <Route path="/*" element={<App />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ayrton Senna' }),
    ).toBeInTheDocument()
    expect(serverErrorCalls).toBe(2)
  })
})
