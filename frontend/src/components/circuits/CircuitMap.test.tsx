import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CircuitLayoutsManifest } from '../../api/types'
import { CircuitMap } from './CircuitMap'

const MANIFEST: CircuitLayoutsManifest = {
  f1dbVersion: 'v2026.21.0',
  viewBox: '0 0 500 500',
  strokeWidth: 20,
  viewBoxes: {
    'ain-diab-1': '1067.4 893.8 513.8 513.8',
    'wide-1': '0 0 1000 600',
  },
  layouts: {
    'monza-7': 'M 40 420 L 440 420 L 420 80 L 120 100 Z',
    'suzuka-2': 'M 60 300 C 140 120 360 120 440 300 Z',
    'ain-diab-1': 'M 1100 1000 L 1500 1000 L 1500 1300 Z',
    'wide-1': 'M 50 50 L 950 50 L 950 550 Z',
  },
}

function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 404 ? 'Not Found' : 'OK',
    json: async () => body,
  })
}

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  })
}

describe('CircuitMap', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders an inline SVG path with role="img" and aria-label for a known layout id', async () => {
    const fetchMock = vi.fn(() => jsonResponse(MANIFEST))
    vi.stubGlobal('fetch', fetchMock)

    const queryClient = createQueryClient()
    render(
      <QueryClientProvider client={queryClient}>
        <CircuitMap
          layoutId="monza-7"
          size={140}
          className="text-accent"
          title="Monza circuit layout"
        />
      </QueryClientProvider>,
    )

    const svg = await screen.findByRole('img', { name: 'Monza circuit layout' })
    expect(svg.tagName.toLowerCase()).toBe('svg')
    expect(svg).toHaveAttribute('viewBox', '0 0 500 500')
    expect(svg).toHaveAttribute('width', '140')
    expect(svg).toHaveAttribute('height', '140')
    expect(svg).not.toHaveAttribute('aria-hidden')

    const path = svg.querySelector('path')
    expect(path).not.toBeNull()
    expect(path).toHaveAttribute('d', MANIFEST.layouts['monza-7'])
    expect(path).toHaveAttribute('fill', 'none')
    expect(path).toHaveAttribute('stroke', 'currentColor')
    expect(path).toHaveAttribute('stroke-width', '20')
    expect(path).toHaveAttribute('stroke-linejoin', 'round')
    expect(path).toHaveAttribute('stroke-linecap', 'round')
    expect(fetchMock).toHaveBeenCalledWith(
      '/circuits/layouts.json',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
  })

  it('marks decorative drawings aria-hidden and thickens stroke-width for small sizes', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => jsonResponse(MANIFEST)),
    )

    const queryClient = createQueryClient()
    const { container } = render(
      <QueryClientProvider client={queryClient}>
        <CircuitMap layoutId="suzuka-2" size={16} />
        <CircuitMap layoutId="monza-7" size={36} />
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(container.querySelectorAll('svg')).toHaveLength(2)
    })

    const svgs = container.querySelectorAll('svg')
    expect(svgs[0]).toHaveAttribute('aria-hidden', 'true')
    expect(svgs[0]).not.toHaveAttribute('role')
    expect(svgs[0].querySelector('path')).toHaveAttribute('stroke-width', '32')

    expect(svgs[1]).toHaveAttribute('aria-hidden', 'true')
    expect(svgs[1].querySelector('path')).toHaveAttribute('stroke-width', '28')
  })

  it('renders nothing for an unknown id, prototype key, or missing layoutId', async () => {
    const fetchMock = vi.fn(() => jsonResponse(MANIFEST))
    vi.stubGlobal('fetch', fetchMock)

    const queryClient = createQueryClient()
    const { container, rerender } = render(
      <QueryClientProvider client={queryClient}>
        <CircuitMap layoutId={null} />
      </QueryClientProvider>,
    )

    expect(container).toBeEmptyDOMElement()
    expect(fetchMock).not.toHaveBeenCalled()

    rerender(
      <QueryClientProvider client={queryClient}>
        <CircuitMap layoutId="unknown-layout-99" title="Missing circuit" />
        <CircuitMap layoutId="toString" title="Prototype key" />
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    expect(container).toBeEmptyDOMElement()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('loads layouts.json once across multiple instances and renders nothing on fetch error', async () => {
    const fetchMock = vi.fn(() => jsonResponse({ status: 404 }, 404))
    vi.stubGlobal('fetch', fetchMock)

    const queryClient = createQueryClient()
    const { container } = render(
      <QueryClientProvider client={queryClient}>
        <CircuitMap layoutId="monza-7" />
        <CircuitMap layoutId="suzuka-2" />
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    expect(container).toBeEmptyDOMElement()
  })

  it('applies per-layout viewBoxes override and scales stroke-width by viewBox max dimension', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => jsonResponse(MANIFEST)),
    )

    const queryClient = createQueryClient()
    render(
      <QueryClientProvider client={queryClient}>
        <CircuitMap layoutId="ain-diab-1" size={144} title="Ain-Diab layout" />
        <CircuitMap layoutId="wide-1" size={144} title="Wide layout large" />
        <CircuitMap layoutId="wide-1" size={16} title="Wide layout tiny" />
      </QueryClientProvider>,
    )

    const ainDiab = await screen.findByRole('img', { name: 'Ain-Diab layout' })
    expect(ainDiab).toHaveAttribute('viewBox', '1067.4 893.8 513.8 513.8')
    expect(ainDiab.querySelector('path')).toHaveAttribute('stroke-width', '20.55')

    const wideLarge = screen.getByRole('img', { name: 'Wide layout large' })
    expect(wideLarge).toHaveAttribute('viewBox', '0 0 1000 600')
    expect(wideLarge.querySelector('path')).toHaveAttribute('stroke-width', '40')

    const wideTiny = screen.getByRole('img', { name: 'Wide layout tiny' })
    expect(wideTiny).toHaveAttribute('viewBox', '0 0 1000 600')
    expect(wideTiny.querySelector('path')).toHaveAttribute('stroke-width', '64')
  })
})
