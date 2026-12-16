import { useEffect, useState } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { ApiClientError, VitalLinkApiClient, apiClient } from "@/api/client";
import { WAKING_THRESHOLD_MS, queryKeys } from "@/api/queries";
import type { CompatResponse } from "@/api/types";

export interface CompatibilityQueryState {
  query: UseQueryResult<CompatResponse, ApiClientError>;
  isPotentiallyWaking: boolean;
}

/**
 * Fetches `/api/compat` through the shared typed API client using safe GET retry policy.
 */
export function useCompatibility(
  client: VitalLinkApiClient = apiClient,
  wakingThresholdMs: number = WAKING_THRESHOLD_MS,
): CompatibilityQueryState {
  const query = useQuery<CompatResponse, ApiClientError>({
    queryKey: queryKeys.compat,
    queryFn: ({ signal }) => client.getCompat({ signal }),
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

  return {
    query,
    isPotentiallyWaking: query.isPending && (query.failureCount > 0 || delayElapsed),
  };
}
