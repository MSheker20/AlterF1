import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import type { DriverListItem } from '../api/types'

const DRIVERS: DriverListItem[] = [
  {
    id: 'lewis-hamilton',
    name: 'Lewis Hamilton',
    lastName: 'Hamilton',
    abbreviation: 'HAM',
    nationalityCountryId: 'united-kingdom',
    nationalityAlpha2: 'GB',
    firstYear: 2007,
    lastYear: 2024,
    championships: 7,
  },
  {
    id: 'alain-prost',
    name: 'Alain Prost',
    lastName: 'Prost',
    abbreviation: 'PRO',
    nationalityCountryId: 'france',
    nationalityAlpha2: 'FR',
    firstYear: 1980,
    lastYear: 1993,
    championships: 4,
  },
  {
    id: 'ayrton-senna',
    name: 'Ayrton Senna',
    lastName: 'Senna',
    abbreviation: 'SEN',
    nationalityCountryId: 'brazil',
    nationalityAlpha2: 'BR',
    firstYear: 1984,
    lastYear: 1994,
    championships: 3,
  },
]

function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    statusText: 'OK',
    json: async () => body,
  })
}

function renderDrivers(drivers: DriverListItem[] = DRIVERS) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url === '/api/v1/drivers') {
        return jsonResponse(drivers)
      }
      return jsonResponse({ status: 'UP' })
    }),
  )
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/drivers']}>
        <Routes>
          <Route path="/*" element={<App />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('DriversPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('filters drivers by text, last-name initial letter, and nationality', async () => {
    const user = userEvent.setup()
    renderDrivers()

    expect(await screen.findByRole('link', { name: /Ayrton Senna/ })).toHaveAttribute(
      'href',
      '/driver/ayrton-senna',
    )
    expect(screen.getByText('3 titles')).toBeInTheDocument()
    expect(screen.getByText('Showing 3 of 3 drivers')).toBeInTheDocument()

    // Filter by first letter of last name ("S" -> Senna).
    await user.click(screen.getByRole('button', { name: 'S' }))
    expect(screen.getByText('Showing 1 of 3 drivers')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Ayrton Senna/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Alain Prost/ })).not.toBeInTheDocument()

    // Clear filters.
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByText('Showing 3 of 3 drivers')).toBeInTheDocument()

    // Filter by nationality.
    await user.selectOptions(screen.getByLabelText('Nationality'), 'france')
    expect(screen.getByRole('link', { name: /Alain Prost/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Lewis Hamilton/ })).not.toBeInTheDocument()

    // Text filter combined -> no match, then reset.
    await user.type(screen.getByLabelText('Filter drivers by name'), 'Senna')
    expect(screen.getByText('No drivers match the current filters.')).toBeInTheDocument()
  })

  it('groups by first letter of lastName and sorts by lastName then name', async () => {
    const drivers: DriverListItem[] = [
      {
        id: 'jacques-villeneuve',
        name: 'Jacques Villeneuve',
        lastName: 'Villeneuve',
        abbreviation: 'VIL',
        nationalityCountryId: 'canada',
        nationalityAlpha2: 'CA',
        firstYear: 1996,
        lastYear: 2006,
        championships: 1,
      },
      {
        id: 'elio-de-angelis',
        name: 'Elio de Angelis',
        lastName: 'de Angelis',
        abbreviation: null,
        nationalityCountryId: 'italy',
        nationalityAlpha2: 'IT',
        firstYear: 1979,
        lastYear: 1986,
        championships: 0,
      },
      {
        id: 'gilles-villeneuve',
        name: 'Gilles Villeneuve',
        lastName: 'Villeneuve',
        abbreviation: null,
        nationalityCountryId: 'canada',
        nationalityAlpha2: 'CA',
        firstYear: 1977,
        lastYear: 1982,
        championships: 0,
      },
      {
        id: 'max-verstappen',
        name: 'Max Verstappen',
        lastName: 'Verstappen',
        abbreviation: 'VER',
        nationalityCountryId: 'netherlands',
        nationalityAlpha2: 'NL',
        firstYear: 2015,
        lastYear: 2024,
        championships: 4,
      },
    ]

    renderDrivers(drivers)

    // "de Angelis" groups under "D", not "A".
    const groupD = await screen.findByRole('region', { name: 'D' })
    expect(within(groupD).getByRole('link', { name: /Elio de Angelis/ })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'A' })).not.toBeInTheDocument()

    // Group "V" sorts by lastName (Verstappen before Villeneuve), then by name (Gilles before Jacques).
    const groupV = screen.getByRole('region', { name: 'V' })
    const linksV = within(groupV).getAllByRole('link')
    expect(linksV.map((link) => link.getAttribute('href'))).toEqual([
      '/driver/max-verstappen',
      '/driver/gilles-villeneuve',
      '/driver/jacques-villeneuve',
    ])
  })
})
