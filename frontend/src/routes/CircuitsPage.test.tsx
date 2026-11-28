import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import type { CircuitLayoutsManifest, CircuitListItem } from '../api/types'

const LAYOUTS_MANIFEST: CircuitLayoutsManifest = {
  f1dbVersion: 'v2026.21.0',
  viewBox: '0 0 500 500',
  strokeWidth: 20,
  layouts: {
    'monaco-6': 'M 50 400 L 450 400 L 400 100 Z',
    'suzuka-2': 'M 60 300 L 440 300 L 250 80 Z',
  },
}

const CIRCUITS: CircuitListItem[] = [
  {
    id: 'monaco',
    name: 'Circuit de Monaco',
    placeName: 'Monte-Carlo',
    countryId: 'monaco',
    countryAlpha2: 'MC',
    type: 'STREET',
    totalRacesHeld: 70,
    firstYear: 1950,
    lastYear: 2024,
    layoutId: 'monaco-6',
  },
  {
    id: 'spa',
    name: 'Circuit de Spa-Francorchamps',
    placeName: 'Stavelot',
    countryId: 'belgium',
    countryAlpha2: 'BE',
    type: 'ROAD',
    totalRacesHeld: 57,
    firstYear: 1950,
    lastYear: 2024,
    layoutId: 'spa-4',
  },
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
]

function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    statusText: 'OK',
    json: async () => body,
  })
}

function renderCircuits() {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url === '/api/v1/circuits') {
        return jsonResponse(CIRCUITS)
      }
      if (url === '/circuits/layouts.json') {
        return jsonResponse(LAYOUTS_MANIFEST)
      }
      return jsonResponse({ status: 'UP' })
    }),
  )
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/circuits']}>
        <Routes>
          <Route path="/*" element={<App />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('CircuitsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('filters circuits by text, country, and circuit type', async () => {
    const user = userEvent.setup()
    renderCircuits()

    const suzukaLink = await screen.findByRole('link', { name: /Suzuka/ })
    expect(suzukaLink).toHaveAttribute('href', '/circuit/suzuka')
    expect(screen.getByText('Showing 3 of 3 circuits')).toBeInTheDocument()

    // Decorative silhouette renders for circuits present in layouts.json and is omitted for unknown ones.
    await screen.findByRole('link', { name: /Circuit de Monaco/ })
    expect(suzukaLink.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(suzukaLink.querySelector('path')).toHaveAttribute(
      'd',
      LAYOUTS_MANIFEST.layouts['suzuka-2'],
    )
    const spaLink = screen.getByRole('link', { name: /Spa-Francorchamps/ })
    expect(spaLink.querySelector('svg')).toBeNull()

    // Filter by type: Street circuit.
    await user.click(screen.getByRole('button', { name: 'Street circuit' }))
    expect(screen.getByText('Showing 1 of 3 circuits')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Circuit de Monaco/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Suzuka/ })).not.toBeInTheDocument()

    // Clear and filter by country.
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    await user.selectOptions(screen.getByLabelText('Country'), 'japan')
    expect(screen.getByRole('link', { name: /Suzuka/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Spa-Francorchamps/ })).not.toBeInTheDocument()

    // Clear and filter by text.
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    await user.type(screen.getByLabelText('Filter circuits'), 'Stavelot')
    expect(screen.getByRole('link', { name: /Spa-Francorchamps/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Suzuka/ })).not.toBeInTheDocument()
  })
})
