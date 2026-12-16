import { useEffect, useState } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { ApiClientError, VitalLinkApiClient, apiClient } from "@/api/client";
import { WAKING_THRESHOLD_MS, queryKeys } from "@/api/queries";
import type { PresetsResponse } from "@/api/types";
import { useScenarioStore } from "../store/scenarioStore";

export interface UseScenarioPresetsResult {
  query: UseQueryResult<PresetsResponse, ApiClientError>;
  isPotentiallyWaking: boolean;
}

export function useScenarioPresets(
  client: VitalLinkApiClient = apiClient,
  wakingThresholdMs: number = WAKING_THRESHOLD_MS,
): UseScenarioPresetsResult {
  const hydratePresets = useScenarioStore((s) => s.hydratePresets);

  const query = useQuery<PresetsResponse, ApiClientError>({
    queryKey: queryKeys.presets,
    queryFn: ({ signal }) => client.getPresets({ signal }),
  });

  useEffect(() => {
    if (query.data?.presets) {
      hydratePresets(query.data.presets);
    }
  }, [query.data, hydratePresets]);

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
