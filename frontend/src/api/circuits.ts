import { useQuery } from '@tanstack/react-query'
import { getJson, retryNonClientError } from './client'
import type {
  CircuitDetailResponse,
  CircuitLayoutsManifest,
  CircuitListItem,
} from './types'

export function circuitLayoutsUrl(): string {
  const base = import.meta.env.BASE_URL || '/'
  return `${base.endsWith('/') ? base : `${base}/`}circuits/layouts.json`
}

export function fetchCircuitLayouts(signal?: AbortSignal): Promise<CircuitLayoutsManifest> {
  return getJson<CircuitLayoutsManifest>(circuitLayoutsUrl(), signal)
}

export function fetchCircuits(signal?: AbortSignal): Promise<CircuitListItem[]> {
  return getJson<CircuitListItem[]>('/api/v1/circuits', signal)
}

export function fetchCircuitDetail(
  id: string,
  signal?: AbortSignal,
): Promise<CircuitDetailResponse> {
  return getJson<CircuitDetailResponse>(`/api/v1/circuits/${encodeURIComponent(id)}`, signal)
}

export function useCircuitLayouts(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['circuit-layouts'] as const,
    queryFn: ({ signal }) => fetchCircuitLayouts(signal),
    enabled: options?.enabled ?? true,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  })
}

export function useCircuits(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['circuits'] as const,
    queryFn: ({ signal }) => fetchCircuits(signal),
    enabled: options?.enabled ?? true,
    staleTime: Infinity,
  })
}

export function useCircuitDetail(id: string | undefined) {
  return useQuery({
    queryKey: ['circuit', id] as const,
    queryFn: ({ signal }) => fetchCircuitDetail(id as string, signal),
    enabled: Boolean(id),
    staleTime: Infinity,
    retry: retryNonClientError,
  })
}
