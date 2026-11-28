import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CircuitListItem, DriverListItem } from '../../api/types'
import { HeaderSearch } from './HeaderSearch'

const DRIVERS: DriverListItem[] = [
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
]

const CIRCUITS: CircuitListItem[] = [
  {
    id: 'suzuka',
    name: 'Suzuka',
    placeName: 'Suzuka',
    countryId: 'japan',
    countryAlpha2: 'JP',
    type: 'RACE',
    totalRacesHeld: 34,
    firstYear: 1987,
    lastYear: 2024,
    layoutId: 'suzuka-2',
  },
  {
    id: 'silverstone',
    name: 'Silverstone Circuit',
    placeName: 'Silverstone',
    countryId: 'united-kingdom',
    countryAlpha2: 'GB',
    type: 'RACE',
    totalRacesHeld: 59,
    firstYear: 1950,
    lastYear: 2024,
    layoutId: 'silverstone-8',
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

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location-probe">{location.pathname}</div>
}

function renderSearch() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/']}>
        <HeaderSearch />
        <Routes>
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('HeaderSearch', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('fetches drivers and circuits lazily on focus and supports keyboard navigation (ArrowDown, ArrowUp, Enter, Escape)', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn((url: string) => {
      if (url === '/api/v1/drivers') {
        return jsonResponse(DRIVERS)
      }
      if (url === '/api/v1/circuits') {
        return jsonResponse(CIRCUITS)
      }
      return jsonResponse({})
    })
    vi.stubGlobal('fetch', fetchMock)

    renderSearch()

    // Not fetched until focused.
    expect(fetchMock).not.toHaveBeenCalled()

    const combobox = screen.getByRole('combobox', { name: 'Search drivers and circuits' })
    await user.click(combobox)

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/v1/drivers',
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      )
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/v1/circuits',
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      )
    })

    // Type "s" -> matches Senna, Prost (drivers), Silverstone, Suzuka (circuits).
    await user.type(combobox, 's')
    const options = await screen.findAllByRole('option')
    expect(options.length).toBe(4)
    expect(combobox).toHaveAttribute('aria-expanded', 'true')

    // ArrowDown twice moves from -1 -> 0 (Senna) -> 1 (Prost), then Escape closes popup.
    await user.keyboard('{ArrowDown}')
    expect(options[0]).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{ArrowDown}')
    expect(options[1]).toHaveAttribute('aria-selected', 'true')
    expect(combobox).toHaveAttribute('aria-activedescendant', options[1].id)

    await user.keyboard('{Escape}')
    expect(combobox).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()

    // ArrowDown re-opens at index 0, ArrowUp wraps to last item (Suzuka), Enter navigates to /circuit/suzuka.
    await user.keyboard('{ArrowDown}')
    const reopened = await screen.findAllByRole('option')
    expect(reopened[0]).toHaveAttribute('aria-selected', 'true')

    await user.keyboard('{ArrowUp}')
    expect(reopened[reopened.length - 1]).toHaveAttribute('aria-selected', 'true')

    await user.keyboard('{Enter}')
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/circuit/suzuka')

    // Re-focusing does not refetch (cached with staleTime: Infinity).
    await user.click(combobox)
    await user.type(combobox, 'senna')
    await screen.findByRole('option', { name: /Ayrton Senna/ })
    await user.keyboard('{ArrowDown}{Enter}')
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/driver/ayrton-senna')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('sets aria-controls and aria-activedescendant only when the listbox is rendered', async () => {
    const user = userEvent.setup()
    const driversDeferred: { resolve?: (value: unknown) => void } = {}
    const fetchMock = vi.fn((url: string) => {
      if (url === '/api/v1/drivers') {
        return new Promise((resolve) => {
          driversDeferred.resolve = resolve
        })
      }
      if (url === '/api/v1/circuits') {
        return jsonResponse(CIRCUITS)
      }
      return jsonResponse({})
    })
    vi.stubGlobal('fetch', fetchMock)

    renderSearch()

    const combobox = screen.getByRole('combobox', { name: 'Search drivers and circuits' })
    expect(combobox).not.toHaveAttribute('aria-controls')
    expect(combobox).not.toHaveAttribute('aria-activedescendant')

    // While loading: popup is open but listbox is not rendered -> no aria-controls / aria-activedescendant.
    await user.type(combobox, 's')
    expect(await screen.findByText('Loading…')).toBeInTheDocument()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(combobox).not.toHaveAttribute('aria-controls')
    expect(combobox).not.toHaveAttribute('aria-activedescendant')

    // Finish loading -> listbox is rendered and aria-controls matches its id.
    driversDeferred.resolve?.({
      ok: true,
      status: 200,
      statusText: 'OK',
      json: async () => DRIVERS,
    })
    const listbox = await screen.findByRole('listbox')
    expect(combobox).toHaveAttribute('aria-controls', listbox.id)
    expect(combobox).not.toHaveAttribute('aria-activedescendant')

    await user.keyboard('{ArrowDown}')
    const firstOption = screen.getAllByRole('option')[0]
    expect(combobox).toHaveAttribute('aria-activedescendant', firstOption.id)

    // No results state -> listbox is gone, aria-controls and aria-activedescendant cleared.
    await user.clear(combobox)
    await user.type(combobox, 'zzzzzz')
    expect(await screen.findByText('No drivers or circuits found.')).toBeInTheDocument()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(combobox).not.toHaveAttribute('aria-controls')
    expect(combobox).not.toHaveAttribute('aria-activedescendant')
  })
})
