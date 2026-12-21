import { useEffect, useState } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { ApiClientError, VitalLinkApiClient, apiClient } from "@/api/client";
import { WAKING_THRESHOLD_MS, queryKeys } from "@/api/queries";
import type { CompatResponse } from "@/api/types";

export const CANONICAL_COMPAT_REFERENCE_URL = "/data/compat_reference.json";

export type CompatSourceMode = "api" | "static_reference";

async function fetchCanonicalCompatReference(signal?: AbortSignal): Promise<CompatResponse> {
  const resp = await globalThis.fetch(CANONICAL_COMPAT_REFERENCE_URL, {
    method: "GET",
    headers: { Accept: "application/json" },
    signal,
  });
  if (!resp.ok) {
    throw new Error(
      `Failed to load canonical compatibility reference (${resp.status}) from ${CANONICAL_COMPAT_REFERENCE_URL}.`,
    );
  }
  const parsed = (await resp.json()) as Partial<CompatResponse> | null;
  if (
    !parsed ||
    typeof parsed !== "object" ||
    typeof parsed.core_version !== "string" ||
    !parsed.matrix ||
    !Array.isArray(parsed.derivations) ||
    !Array.isArray(parsed.theorems)
  ) {
    throw new Error("Canonical compatibility reference JSON is missing required schema fields.");
  }
  return parsed as CompatResponse;
}

export interface CompatibilityQueryState {
  sourceMode: CompatSourceMode;
  setSourceMode: (mode: CompatSourceMode) => void;
  query: UseQueryResult<CompatResponse, ApiClientError | Error>;
  isPotentiallyWaking: boolean;
}

/**
 * Fetches `/api/compat` through the shared typed API client by default.
 * Supports explicit opt-in loading of the canonical `vitallink_core` reference artifact
 * (`/data/compat_reference.json`) when the API is offline without silent fallback.
 */
export function useCompatibility(
  client: VitalLinkApiClient = apiClient,
  wakingThresholdMs: number = WAKING_THRESHOLD_MS,
): CompatibilityQueryState {
  const [sourceMode, setSourceMode] = useState<CompatSourceMode>("api");

  const query = useQuery<CompatResponse, ApiClientError | Error>({
    queryKey:
      sourceMode === "static_reference"
        ? ["compat", "canonical_reference", CANONICAL_COMPAT_REFERENCE_URL]
        : queryKeys.compat,
    queryFn: ({ signal }) =>
      sourceMode === "static_reference"
        ? fetchCanonicalCompatReference(signal)
        : client.getCompat({ signal }),
    staleTime: sourceMode === "static_reference" ? Infinity : undefined,
    retry: (failureCount, err) => {
      if (sourceMode === "static_reference") return false;
      if (err instanceof ApiClientError && err.method === "GET") {
        return failureCount < 3 && err.isRetryable;
      }
      return false;
    },
  });

  const [delayElapsed, setDelayElapsed] = useState(false);

  useEffect(() => {
    if (sourceMode !== "api" || !query.isPending) {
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
  }, [sourceMode, query.isPending, query.failureCount, wakingThresholdMs]);

  return {
    sourceMode,
    setSourceMode,
    query,
    isPotentiallyWaking:
      sourceMode === "api" && query.isPending && (query.failureCount > 0 || delayElapsed),
  };
}
