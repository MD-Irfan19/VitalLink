import { useEffect, useState } from "react";
import { QueryClient, useQuery, type UseQueryResult } from "@tanstack/react-query";

import { ApiClientError, VitalLinkApiClient, apiClient } from "./client";
import type { HealthResponse } from "./types";

export const MAX_SAFE_GET_RETRIES = 3;
export const WAKING_THRESHOLD_MS = 1_500;

export const queryKeys = {
  health: ["health"] as const,
  compat: ["compat"] as const,
  presets: ["presets"] as const,
  experiments: ["experiments"] as const,
  experiment: (runId: string) => ["experiments", runId] as const,
};

/**
 * Conservative retry predicate: retries only safe GET requests on transient network,
 * timeout, or gateway-wake HTTP errors. Validation errors, 404s, cancellations,
 * and all POST calls are never retried automatically.
 */
export function shouldRetrySafeGet(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_SAFE_GET_RETRIES) {
    return false;
  }
  return error instanceof ApiClientError && error.method === "GET" && error.isRetryable;
}

export function defaultRetryDelay(attemptIndex: number): number {
  return Math.min(1_000 * 2 ** attemptIndex, 5_000);
}

export interface QueryClientFactoryOptions {
  retryDelay?: (attemptIndex: number, error: unknown) => number;
}

export function createVitalLinkQueryClient(options: QueryClientFactoryOptions = {}): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetrySafeGet,
        retryDelay: options.retryDelay ?? defaultRetryDelay,
        staleTime: 30_000,
        refetchOnWindowFocus: false,
      },
      mutations: {
        // Never automatically retry computational POST operations.
        retry: false,
      },
    },
  });
}

export interface HealthQueryState {
  query: UseQueryResult<HealthResponse, ApiClientError>;
  isPotentiallyWaking: boolean;
}

/**
 * Tracks `/health` connectivity while distinguishing slow startup / transient retries
 * from terminal failure without claiming a cold start is guaranteed.
 */
export function useBackendHealthQuery(
  client: VitalLinkApiClient = apiClient,
  wakingThresholdMs: number = WAKING_THRESHOLD_MS,
): HealthQueryState {
  const query = useQuery<HealthResponse, ApiClientError>({
    queryKey: queryKeys.health,
    queryFn: ({ signal }) => client.getHealth({ signal }),
  });

  const [delayElapsed, setDelayElapsed] = useState(false);

  useEffect(() => {
    if (!query.isPending) {
      setDelayElapsed(false);
      return;
    }

    if (query.failureCount > 0) {
      setDelayElapsed(true);
      return;
    }

    setDelayElapsed(false);
    const timer = globalThis.setTimeout(() => {
      setDelayElapsed(true);
    }, wakingThresholdMs);

    return () => {
      globalThis.clearTimeout(timer);
    };
  }, [query.isPending, query.failureCount, wakingThresholdMs]);

  const isPotentiallyWaking =
    query.isPending && (query.failureCount > 0 || delayElapsed);

  return {
    query,
    isPotentiallyWaking,
  };
}
