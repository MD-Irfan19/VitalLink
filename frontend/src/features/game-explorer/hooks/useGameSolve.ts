import { useEffect, useMemo, useState } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { ApiClientError, VitalLinkApiClient, apiClient } from "@/api/client";
import { WAKING_THRESHOLD_MS } from "@/api/queries";
import type { GameSolveRequest, GameSolveResponse } from "@/api/types";
import { validateGameSolveRequest } from "../utils/gamePresentation";

export interface UseGameSolveResult {
  query: UseQueryResult<GameSolveResponse, ApiClientError>;
  validationErrors: string[];
  isPotentiallyWaking: boolean;
}

function stableGameRequestKey(request: GameSolveRequest | null): string {
  if (!request) return "null";
  return JSON.stringify(request);
}

/**
 * Fetches `/api/game/solve` via TanStack Query using the active configuration fingerprint
 * as the cache key so parameter changes cancel in-flight POSTs via AbortSignal and never
 * show stale equilibria from a previous mechanism or scenario set.
 */
export function useGameSolve(
  request: GameSolveRequest | null,
  client: VitalLinkApiClient = apiClient,
  wakingThresholdMs: number = WAKING_THRESHOLD_MS,
): UseGameSolveResult {
  const validationErrors = useMemo(() => validateGameSolveRequest(request), [request]);
  const requestKey = useMemo(() => stableGameRequestKey(request), [request]);
  const isValid = request !== null && validationErrors.length === 0;

  const query = useQuery<GameSolveResponse, ApiClientError>({
    queryKey: ["game", "solve", requestKey],
    enabled: isValid,
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => {
      if (!request) {
        throw new Error("GameSolveRequest is missing.");
      }
      return client.postGameSolve(request, { signal });
    },
  });

  const [delayElapsed, setDelayElapsed] = useState(false);

  useEffect(() => {
    if (!query.isPending || !isValid) {
      setDelayElapsed(false);
      return;
    }

    setDelayElapsed(false);
    const timer = globalThis.setTimeout(() => {
      setDelayElapsed(true);
    }, wakingThresholdMs);

    return () => {
      globalThis.clearTimeout(timer);
    };
  }, [query.isPending, isValid, wakingThresholdMs]);

  return {
    query,
    validationErrors,
    isPotentiallyWaking: isValid && query.isPending && delayElapsed,
  };
}
