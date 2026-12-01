'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchBrokerClients, fetchBrokerLinkRequests } from './brokers-api';

/** Reads deduplicated active client and pending request counts for certified broker headers. */
export function useBrokerSummary(
  userId: string | undefined,
  enabled: boolean,
  poll = true,
) {
  const active = enabled && Boolean(userId);
  const clientsQuery = useQuery({
    queryKey: ['brokers', userId ?? '', 'broker', 'clients'],
    queryFn: ({ signal }) => fetchBrokerClients(signal),
    enabled: active,
    retry: false,
    staleTime: 10_000,
    refetchInterval: poll ? 30_000 : false,
  });
  const requestsQuery = useQuery({
    queryKey: ['brokers', userId ?? '', 'broker', 'requests'],
    queryFn: ({ signal }) => fetchBrokerLinkRequests(signal),
    enabled: active,
    retry: false,
    staleTime: 10_000,
    refetchInterval: poll ? 30_000 : false,
  });
  return {
    clientsCount: clientsQuery.data?.length,
    pendingRequestsCount: requestsQuery.data?.length ?? 0,
    isLoading: active && (clientsQuery.isPending || requestsQuery.isPending),
    isError: clientsQuery.isError || requestsQuery.isError,
  };
}
