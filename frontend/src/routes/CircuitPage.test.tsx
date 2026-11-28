import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import type { CircuitDetailResponse, CircuitLayoutsManifest } from '../api/types'
import i18n from '../i18n'

const LAYOUTS_MANIFEST: CircuitLayoutsManifest = {
  f1dbVersion: 'v2026.21.0',
  viewBox: '0 0 500 500',
  strokeWidth: 20,
  layouts: {
    'suzuka-2': 'M 60 300 L 440 300 L 250 80 Z',
    'suzuka-1': 'M 80 320 L 420 320 L 260 110 Z',
  },
}

const SUZUKA_DETAIL: CircuitDetailResponse = {
  id: 'suzuka',
  name: 'Suzuka',
  fullName: 'Suzuka International Racing Course',
  previousNames: 'Suzuka Circuit',
  type: 'RACE',
  direction: 'CLOCKWISE',
  placeName: 'Suzuka',
  countryId: 'japan',
  countryAlpha2: 'JP',
  countryName: 'Japan',
  length: 5.807,
  turns: 18,
  totalRacesHeld: 34,
  currentLayoutId: 'suzuka-2',
  layouts: [
    {
      id: 'suzuka-2',
      length: 5.807,
      turns: 18,
      years: [2003, 2004, 2005, 2006, 2009],
      raceCount: 19,
    },
    {
      id: 'suzuka-1',
      length: 5.864,
      turns: 17,
      years: [1987, 1988, 1989, 1990],
      raceCount: 15,
    },
  ],
  topDrivers: [
    { driverId: 'michael-schumacher', driverName: 'Michael Schumacher', wins: 6 },
    { driverId: 'lewis-hamilton', driverName: 'Lewis Hamilton', wins: 5 },
  ],
  topConstructors: [
    { id: 'mclaren', name: 'McLaren', wins: 9 },
    { id: 'ferrari', name: 'Ferrari', wins: 7 },
  ],
  races: [
    {
      year: 2024,
      round: 4,
      grandPrixId: 'japan',
      grandPrixName: 'Japanese Grand Prix',
      layoutId: 'suzuka-2',
      winner: { driverId: 'max-verstappen', driverName: 'Max Verstappen' },
      coWinners: [],
      winnerConstructor: { id: 'red-bull', name: 'Red Bull' },
    },
    {
      year: 1988,
      round: 15,
      grandPrixId: 'japan',
      grandPrixName: 'Japanese Grand Prix',
      layoutId: 'suzuka-1',
      winner: { driverId: 'ayrton-senna', driverName: 'Ayrton Senna' },
      coWinners: [],
      winnerConstructor: { id: 'mclaren', name: 'McLaren' },
    },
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

describe('CircuitPage', () => {
  afterEach(async () => {
    vi.unstubAllGlobals()
    await i18n.changeLanguage('en')
  })

  it('renders circuit facts, current layout drawing, layouts section, top drivers & constructors, and races linking to driver and season pages', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url === '/api/v1/circuits/suzuka') {
          return jsonResponse(SUZUKA_DETAIL)
        }
        if (url === '/circuits/layouts.json') {
          return jsonResponse(LAYOUTS_MANIFEST)
        }
        return jsonResponse({ status: 'UP' })
      }),
    )

    renderAt('/circuit/suzuka')

    expect(await screen.findByRole('heading', { level: 1, name: 'Suzuka' })).toBeInTheDocument()
    expect(screen.getByText('Suzuka International Racing Course')).toBeInTheDocument()
    expect(screen.getByText('Suzuka Circuit')).toBeInTheDocument()

    const headerMap = await screen.findByRole('img', { name: 'Suzuka circuit layout' })
    expect(headerMap.querySelector('path')).toHaveAttribute(
      'd',
      LAYOUTS_MANIFEST.layouts['suzuka-2'],
    )

    const factsSection = screen.getByRole('region', { name: 'Circuit facts' })
    expect(within(factsSection).getByText('5.807 km')).toBeInTheDocument()
    expect(within(factsSection).getByText('Race circuit')).toBeInTheDocument()
    expect(within(factsSection).getByText('Clockwise')).toBeInTheDocument()

    // Layouts section shows each historical layout with compact year ranges, decimals, turns and race count.
    const layoutsSection = screen.getByRole('region', { name: 'Layouts' })
    const layoutItems = within(layoutsSection).getAllByRole('listitem')
    expect(layoutItems).toHaveLength(2)
    expect(within(layoutItems[0]).getByText('2003–2006, 2009')).toBeInTheDocument()
    expect(within(layoutItems[0]).getByText('Current')).toBeInTheDocument()
    expect(within(layoutItems[0]).getByText('5.807 km')).toBeInTheDocument()
    expect(within(layoutItems[0]).getByText('18 turns')).toBeInTheDocument()
    expect(within(layoutItems[0]).getByText('19 races')).toBeInTheDocument()
    expect(layoutItems[0].querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(layoutItems[0].querySelector('path')).toHaveAttribute(
      'd',
      LAYOUTS_MANIFEST.layouts['suzuka-2'],
    )

    expect(within(layoutItems[1]).getByText('1987–1990')).toBeInTheDocument()
    expect(within(layoutItems[1]).getByText('5.864 km')).toBeInTheDocument()
    expect(within(layoutItems[1]).getByText('17 turns')).toBeInTheDocument()
    expect(within(layoutItems[1]).getByText('15 races')).toBeInTheDocument()

    // Top drivers link to driver profile pages.
    const topDriversSection = screen.getByRole('region', { name: 'Most wins — drivers' })
    expect(
      within(topDriversSection).getByRole('link', { name: 'Michael Schumacher' }),
    ).toHaveAttribute('href', '/driver/michael-schumacher')
    expect(within(topDriversSection).getByText('6 wins')).toBeInTheDocument()

    // Top constructors display wins.
    const topConstructorsSection = screen.getByRole('region', {
      name: 'Most wins — constructors',
    })
    expect(within(topConstructorsSection).getByText('McLaren')).toBeInTheDocument()
    expect(within(topConstructorsSection).getByText('9 wins')).toBeInTheDocument()

    // Race table links year to season page and winner to driver profile.
    const table = screen.getByRole('table', { name: 'Races held here' })
    expect(within(table).getByRole('link', { name: '1988' })).toHaveAttribute(
      'href',
      '/season/1988',
    )
    expect(within(table).getByRole('link', { name: 'Ayrton Senna' })).toHaveAttribute(
      'href',
      '/driver/ayrton-senna',
    )
  })

  it('formats length with a decimal comma in Turkish', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url === '/api/v1/circuits/suzuka') {
          return jsonResponse(SUZUKA_DETAIL)
        }
        if (url === '/circuits/layouts.json') {
          return jsonResponse(LAYOUTS_MANIFEST)
        }
        return jsonResponse({ status: 'UP' })
      }),
    )

    renderAt('/tr/circuit/suzuka')

    expect(await screen.findByRole('heading', { level: 1, name: 'Suzuka' })).toBeInTheDocument()
    expect(await screen.findByRole('img', { name: 'Suzuka pist düzeni' })).toBeInTheDocument()

    const factsSection = screen.getByRole('region', { name: 'Pist bilgileri' })
    expect(within(factsSection).getByText('5,807 km')).toBeInTheDocument()
    expect(within(factsSection).getByText('Yarış pisti')).toBeInTheDocument()
    expect(within(factsSection).getByText('Saat yönünde')).toBeInTheDocument()

    const layoutsSection = screen.getByRole('region', { name: 'Pist düzenleri' })
    expect(within(layoutsSection).getByText('5,807 km')).toBeInTheDocument()
    expect(within(layoutsSection).getByText('5,864 km')).toBeInTheDocument()
    expect(within(layoutsSection).getByText('18 viraj')).toBeInTheDocument()
    expect(within(layoutsSection).getByText('Güncel')).toBeInTheDocument()
  })

  it('shows a not-found state on 404', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url === '/api/v1/circuits/missing-circuit') {
          return jsonResponse({ title: 'Circuit not found', status: 404 }, 404)
        }
        return jsonResponse({ status: 'UP' })
      }),
    )

    renderAt('/circuit/missing-circuit')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Circuit not found' }),
    ).toBeInTheDocument()
    expect(screen.getByText('No Formula 1 circuit matches "missing-circuit".')).toBeInTheDocument()
  })

  it('renders shared race co-winners with both linking to their driver profiles', async () => {
    const sharedDetail: CircuitDetailResponse = {
      ...SUZUKA_DETAIL,
      id: 'aintree',
      name: 'Aintree',
      races: [
        {
          year: 1957,
          round: 5,
          grandPrixId: 'great-britain',
          grandPrixName: 'British Grand Prix',
          layoutId: null,
          winner: { driverId: 'stirling-moss', driverName: 'Stirling Moss' },
          coWinners: [{ driverId: 'tony-brooks', driverName: 'Tony Brooks' }],
          winnerConstructor: { id: 'vanwall', name: 'Vanwall' },
        },
      ],
    }

    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url === '/api/v1/circuits/aintree') {
          return jsonResponse(sharedDetail)
        }
        if (url === '/circuits/layouts.json') {
          return jsonResponse(LAYOUTS_MANIFEST)
        }
        return jsonResponse({ status: 'UP' })
      }),
    )

    renderAt('/circuit/aintree')

    const table = await screen.findByRole('table', { name: 'Races held here' })
    const mossLink = within(table).getByRole('link', { name: 'Stirling Moss' })
    const brooksLink = within(table).getByRole('link', { name: 'Tony Brooks' })
    expect(mossLink).toHaveAttribute('href', '/driver/stirling-moss')
    expect(brooksLink).toHaveAttribute('href', '/driver/tony-brooks')
    expect(mossLink.closest('td')).toHaveTextContent('Stirling Moss / Tony Brooks')
  })

  it('does not retry on 404 and retries once on 500 errors', async () => {
    let circuitCalls = 0
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url === '/api/v1/circuits/missing-circuit') {
          circuitCalls += 1
          return jsonResponse({ title: 'Circuit not found', status: 404 }, 404)
        }
        return jsonResponse({ status: 'UP' })
      }),
    )

    const defaultClient = new QueryClient({
      defaultOptions: { queries: { retry: 1, retryDelay: 0 } },
    })
    const { unmount } = render(
      <QueryClientProvider client={defaultClient}>
        <MemoryRouter initialEntries={['/circuit/missing-circuit']}>
          <Routes>
            <Route path="/*" element={<App />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Circuit not found' }),
    ).toBeInTheDocument()
    expect(circuitCalls).toBe(1)
    unmount()

    let serverErrorCalls = 0
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url === '/api/v1/circuits/suzuka') {
          serverErrorCalls += 1
          if (serverErrorCalls === 1) {
            return jsonResponse({ title: 'Server Error', status: 500 }, 500)
          }
          return jsonResponse(SUZUKA_DETAIL)
        }
        if (url === '/circuits/layouts.json') {
          return jsonResponse(LAYOUTS_MANIFEST)
        }
        return jsonResponse({ status: 'UP' })
      }),
    )

    const retryClient = new QueryClient({
      defaultOptions: { queries: { retry: 1, retryDelay: 0 } },
    })
    render(
      <QueryClientProvider client={retryClient}>
        <MemoryRouter initialEntries={['/circuit/suzuka']}>
          <Routes>
            <Route path="/*" element={<App />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(await screen.findByRole('heading', { level: 1, name: 'Suzuka' })).toBeInTheDocument()
    expect(serverErrorCalls).toBe(2)
  })
})
