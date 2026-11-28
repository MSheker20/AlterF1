import { useQuery } from '@tanstack/react-query'
import { getJson, retryNonClientError } from './client'
import type { DriverListItem, DriverProfileResponse } from './types'

export function fetchDrivers(signal?: AbortSignal): Promise<DriverListItem[]> {
  return getJson<DriverListItem[]>('/api/v1/drivers', signal)
}

export function fetchDriverProfile(
  id: string,
  signal?: AbortSignal,
): Promise<DriverProfileResponse> {
  return getJson<DriverProfileResponse>(`/api/v1/drivers/${encodeURIComponent(id)}`, signal)
}

export function useDrivers(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['drivers'] as const,
    queryFn: ({ signal }) => fetchDrivers(signal),
    enabled: options?.enabled ?? true,
    staleTime: Infinity,
  })
}

export function useDriverProfile(id: string | undefined) {
  return useQuery({
    queryKey: ['driver', id] as const,
    queryFn: ({ signal }) => fetchDriverProfile(id as string, signal),
    enabled: Boolean(id),
    staleTime: Infinity,
    retry: retryNonClientError,
  })
}
