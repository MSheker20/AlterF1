import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MotionConfig } from 'motion/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type {
  CircuitLayoutsManifest,
  ConstructorStandingRow,
  EntrantSummary,
  RaceSummary,
  StandingRow,
} from '../../api/types'
import { DetailSheet } from './DetailSheet'
import { StandingsTower } from './StandingsTower'

const LAYOUTS_MANIFEST: CircuitLayoutsManifest = {
  f1dbVersion: 'v2026.21.0',
  viewBox: '0 0 500 500',
  strokeWidth: 20,
  layouts: {
    'jacarepagua-1': 'M 40 400 L 460 400 L 250 100 Z',
    'imola-2': 'M 50 350 L 450 150 L 120 120 Z',
  },
}

const RACES: RaceSummary[] = [
  {
    round: 1,
    grandPrixId: 'brazil',
    circuitId: 'jacarepagua',
    circuitLayoutId: 'jacarepagua-1',
    code: 'BRA',
    date: '1988-04-03',
    sprint: false,
    skipped: false,
  },
  {
    round: 2,
    grandPrixId: 'san-marino',
    circuitId: 'imola',
    circuitLayoutId: 'imola-2',
    code: 'SMR',
    date: '1988-05-01',
    sprint: false,
    skipped: false,
  },
]

function jsonResponse(body: unknown) {
  return Promise.resolve({
    ok: true,
    status: 200,
    statusText: 'OK',
    json: async () => body,
  })
}

function makeRow(position: number, overrides: Partial<StandingRow> = {}): StandingRow {
  return {
    position,
    realPosition: position,
    positionChange: 0,
    driverId: `driver-${position}`,
    driverName: `Driver ${position}`,
    driverCode: `D${String(position).padStart(2, '0')}`,
    constructorId: 'mclaren',
    constructorName: 'McLaren',
    points: Math.max(0, 100 - position * 3),
    realPoints: Math.max(0, 100 - position * 3),
    wins: position === 1 ? 5 : 0,
    podiums: position <= 3 ? 6 : 0,
    results: ['1', '2'],
    ...overrides,
  }
}

describe('StandingsTower', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders rows in standings order with points and delta labels', () => {
    const standings: StandingRow[] = [
      makeRow(1, {
        driverId: 'alain-prost',
        driverName: 'Alain Prost',
        driverCode: 'PRO',
        constructorId: 'mclaren',
        constructorName: 'McLaren',
        points: 112,
        realPosition: 2,
        positionChange: 1,
      }),
      makeRow(2, {
        driverId: 'ayrton-senna',
        driverName: 'Ayrton Senna',
        driverCode: 'SEN',
        constructorId: 'mclaren',
        constructorName: 'McLaren',
        points: 102.5,
        realPosition: 1,
        positionChange: -1,
      }),
      makeRow(3, {
        driverId: 'gerhard-berger',
        driverName: 'Gerhard Berger',
        driverCode: 'BER',
        constructorId: 'ferrari',
        constructorName: 'Ferrari',
        points: 42,
        realPosition: 3,
        positionChange: 0,
      }),
    ]

    render(
      <MotionConfig reducedMotion="always">
        <StandingsTower
          standings={standings}
          races={RACES}
          season={1988}
          systemId="1991"
          isDesktop={false}
          expandedDriverId={null}
          selectedDriverId={null}
          onSelectRow={vi.fn()}
        />
      </MotionConfig>,
    )

    const list = screen.getByRole('list', { name: 'Driver standings' })
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(3)

    expect(within(items[0]).getByText('PRO')).toBeInTheDocument()
    expect(within(items[0]).getByText('112')).toBeInTheDocument()
    expect(within(items[0]).getByText('▲1')).toBeInTheDocument()
    expect(within(items[0]).getByText('gained 1 place')).toBeInTheDocument()

    expect(within(items[1]).getByText('SEN')).toBeInTheDocument()
    expect(within(items[1]).getByText('102.5')).toBeInTheDocument()
    expect(within(items[1]).getByText('▼1')).toBeInTheDocument()
    expect(within(items[1]).getByText('lost 1 place')).toBeInTheDocument()

    expect(within(items[2]).getByText('BER')).toBeInTheDocument()
    expect(within(items[2]).getByText('42')).toBeInTheDocument()
    expect(within(items[2]).getByText('—')).toBeInTheDocument()
    expect(within(items[2]).getByText('position unchanged')).toBeInTheDocument()
  })

  it('shows the first 20 drivers initially and reveals the rest on "Show all"', async () => {
    const user = userEvent.setup()
    const standings = Array.from({ length: 24 }, (_, idx) => makeRow(idx + 1))

    render(
      <MotionConfig reducedMotion="always">
        <StandingsTower
          standings={standings}
          races={RACES}
          season={1988}
          systemId="1991"
          isDesktop={false}
          expandedDriverId={null}
          selectedDriverId={null}
          onSelectRow={vi.fn()}
        />
      </MotionConfig>,
    )

    const list = screen.getByRole('list', { name: 'Driver standings' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(20)
    expect(screen.queryByText('D24')).not.toBeInTheDocument()

    const showAllButton = screen.getByRole('button', { name: 'Show all 24 drivers' })
    await user.click(showAllButton)

    expect(within(list).getAllByRole('listitem')).toHaveLength(24)
    expect(screen.getByText('D24')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show top 20 drivers' })).toBeInTheDocument()
  })

  it('renders constructor rows with team names, team colour strips, and hides deltas when hideDelta is true', () => {
    const constructors: ConstructorStandingRow[] = [
      {
        position: 1,
        realPosition: null,
        positionChange: null,
        teamId: 'cooper:climax',
        constructorId: 'cooper',
        engineManufacturerId: 'climax',
        teamName: 'Cooper-Climax',
        points: 40,
        realPoints: null,
        wins: 5,
        podiums: 8,
        results: ['1', '2'],
      },
      {
        position: 2,
        realPosition: null,
        positionChange: null,
        teamId: 'ferrari:ferrari',
        constructorId: 'ferrari',
        engineManufacturerId: 'ferrari',
        teamName: 'Ferrari',
        points: 32,
        realPoints: null,
        wins: 2,
        podiums: 6,
        results: ['2', '1'],
      },
    ]

    render(
      <MotionConfig reducedMotion="always">
        <StandingsTower
          standings={constructors}
          races={RACES}
          season={1955}
          systemId="1950"
          mode="constructors"
          hideDelta
          isDesktop={false}
          expandedDriverId={null}
          selectedDriverId={null}
          onSelectRow={vi.fn()}
        />
      </MotionConfig>,
    )

    const list = screen.getByRole('list', { name: 'Constructor standings' })
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(within(items[0]).getByText('Cooper-Climax')).toBeInTheDocument()
    expect(within(items[0]).getByText('40')).toBeInTheDocument()
    expect(within(items[1]).getByText('Ferrari')).toBeInTheDocument()
    expect(screen.queryByText('position unchanged')).not.toBeInTheDocument()
    expect(screen.queryByText('Δ')).not.toBeInTheDocument()
  })

  it('links driver names and race circuit codes inside expanded desktop tower detail', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => jsonResponse(LAYOUTS_MANIFEST)),
    )
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    const standings: StandingRow[] = [
      makeRow(1, {
        driverId: 'ayrton-senna',
        driverName: 'Ayrton Senna',
        driverCode: 'SEN',
        constructorId: 'mclaren',
        constructorName: 'McLaren',
      }),
    ]

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <MotionConfig reducedMotion="always">
            <StandingsTower
              standings={standings}
              races={RACES}
              season={1988}
              systemId="1991"
              isDesktop
              expandedDriverId="ayrton-senna"
              selectedDriverId={null}
              onSelectRow={vi.fn()}
            />
          </MotionConfig>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(screen.getByRole('link', { name: 'Ayrton Senna' })).toHaveAttribute(
      'href',
      '/driver/ayrton-senna',
    )
    const braLink = screen.getByRole('link', { name: 'BRA' })
    const smrLink = screen.getByRole('link', { name: 'SMR' })
    expect(braLink).toHaveAttribute('href', '/circuit/jacarepagua')
    expect(smrLink).toHaveAttribute('href', '/circuit/imola')

    await waitFor(() => {
      expect(braLink.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
      expect(braLink.querySelector('path')).toHaveAttribute(
        'd',
        LAYOUTS_MANIFEST.layouts['jacarepagua-1'],
      )
      expect(smrLink.querySelector('path')).toHaveAttribute(
        'd',
        LAYOUTS_MANIFEST.layouts['imola-2'],
      )
    })
  })

  it('links constructor drivers to their driver profile in expanded constructor rows', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => jsonResponse(LAYOUTS_MANIFEST)),
    )
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    const constructors: ConstructorStandingRow[] = [
      {
        position: 1,
        realPosition: 1,
        positionChange: 0,
        teamId: 'mclaren:honda',
        constructorId: 'mclaren',
        engineManufacturerId: 'honda',
        teamName: 'McLaren-Honda',
        points: 199,
        realPoints: 199,
        wins: 15,
        podiums: 25,
        results: ['1', '1'],
      },
    ]
    const entrants: EntrantSummary[] = [
      {
        driverId: 'ayrton-senna',
        driverName: 'Ayrton Senna',
        driverCode: 'SEN',
        constructorId: 'mclaren',
        constructorName: 'McLaren',
        excluded: false,
      },
      {
        driverId: 'alain-prost',
        driverName: 'Alain Prost',
        driverCode: 'PRO',
        constructorId: 'mclaren',
        constructorName: 'McLaren',
        excluded: false,
      },
    ]

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <MotionConfig reducedMotion="always">
            <StandingsTower
              standings={constructors}
              races={RACES}
              entrants={entrants}
              season={1988}
              systemId="1991"
              mode="constructors"
              isDesktop
              expandedDriverId="mclaren:honda"
              selectedDriverId={null}
              onSelectRow={vi.fn()}
            />
          </MotionConfig>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(screen.getByRole('link', { name: 'Ayrton Senna' })).toHaveAttribute(
      'href',
      '/driver/ayrton-senna',
    )
    expect(screen.getByRole('link', { name: 'Alain Prost' })).toHaveAttribute(
      'href',
      '/driver/alain-prost',
    )
  })

  it('omits excluded drivers and matches engineManufacturerId for constructor rows in TowerRow and DetailSheet', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => jsonResponse(LAYOUTS_MANIFEST)),
    )
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    const constructors: ConstructorStandingRow[] = [
      {
        position: 1,
        realPosition: 1,
        positionChange: 0,
        teamId: 'cooper:climax',
        constructorId: 'cooper',
        engineManufacturerId: 'climax',
        teamName: 'Cooper-Climax',
        points: 40,
        realPoints: 40,
        wins: 5,
        podiums: 8,
        results: ['1', '1'],
      },
      {
        position: 2,
        realPosition: 2,
        positionChange: 0,
        teamId: 'cooper:maserati',
        constructorId: 'cooper',
        engineManufacturerId: 'maserati',
        teamName: 'Cooper-Maserati',
        points: 10,
        realPoints: 10,
        wins: 0,
        podiums: 1,
        results: ['4', 'DNF'],
      },
    ]

    const entrants: EntrantSummary[] = [
      {
        driverId: 'jack-brabham',
        driverName: 'Jack Brabham',
        driverCode: 'BRA',
        constructorId: 'cooper',
        constructorName: 'Cooper',
        engineManufacturerId: 'climax',
        excluded: false,
      },
      {
        driverId: 'bruce-mclaren',
        driverName: 'Bruce McLaren',
        driverCode: 'MCL',
        constructorId: 'cooper',
        constructorName: 'Cooper',
        engineManufacturerId: 'climax',
        excluded: true,
      },
      {
        driverId: 'masten-gregory',
        driverName: 'Masten Gregory',
        driverCode: 'GRE',
        constructorId: 'cooper',
        constructorName: 'Cooper',
        engineManufacturerId: 'maserati',
        excluded: false,
      },
      {
        driverId: 'ambiguous-driver',
        driverName: 'Ambiguous Driver',
        driverCode: 'AMB',
        constructorId: 'cooper',
        constructorName: 'Cooper',
        excluded: false,
      },
    ]

    const { unmount } = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <MotionConfig reducedMotion="always">
            <StandingsTower
              standings={constructors}
              races={RACES}
              entrants={entrants}
              season={1959}
              systemId="1950"
              mode="constructors"
              isDesktop
              expandedDriverId="cooper:climax"
              selectedDriverId={null}
              onSelectRow={vi.fn()}
            />
          </MotionConfig>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(screen.getByRole('link', { name: 'Jack Brabham' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Bruce McLaren' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Masten Gregory' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Ambiguous Driver' })).not.toBeInTheDocument()

    unmount()

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <MotionConfig reducedMotion="always">
            <DetailSheet
              row={constructors[1]}
              races={RACES}
              entrants={entrants}
              hasMultipleEnginesForChassis
              season={1959}
              systemId="1950"
              restoreFocusTo={null}
              onClose={vi.fn()}
            />
          </MotionConfig>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(screen.getByRole('link', { name: 'Masten Gregory' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Jack Brabham' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Bruce McLaren' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Ambiguous Driver' })).not.toBeInTheDocument()
  })
})
