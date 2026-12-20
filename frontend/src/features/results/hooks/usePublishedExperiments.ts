import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import { ApiClientError, VitalLinkApiClient, apiClient } from "@/api/client";
import { WAKING_THRESHOLD_MS, queryKeys } from "@/api/queries";
import type { ExperimentDetailResponse, ExperimentListResponse } from "@/api/types";

export const OFFLINE_STATIC_ARCHIVE_URL = "/data/baseline_published.json";

export type ExperimentSourceMode = "api" | "static_archive";

async function fetchStaticBaselineBundle(signal?: AbortSignal): Promise<ExperimentDetailResponse> {
  const resp = await globalThis.fetch(OFFLINE_STATIC_ARCHIVE_URL, {
    method: "GET",
    headers: { Accept: "application/json" },
    signal,
  });
  if (!resp.ok) {
    throw new Error(
      `Failed to load offline static archive (${resp.status}) from ${OFFLINE_STATIC_ARCHIVE_URL}.`,
    );
  }
  const parsed = (await resp.json()) as unknown;
  if (
    !parsed ||
    typeof parsed !== "object" ||
    !("manifest" in parsed) ||
    !("published" in parsed)
  ) {
    throw new Error("Offline static archive payload is missing required manifest/published keys.");
  }
  return parsed as ExperimentDetailResponse;
}

export interface PublishedExperimentsState {
  sourceMode: ExperimentSourceMode;
  setSourceMode: (mode: ExperimentSourceMode) => void;
  listQuery: UseQueryResult<ExperimentListResponse, ApiClientError>;
  selectedRunId: string | null;
  setSelectedRunId: (runId: string) => void;
  detailQuery: UseQueryResult<ExperimentDetailResponse, ApiClientError | Error>;
  isListPotentiallyWaking: boolean;
  isDetailPotentiallyWaking: boolean;
}

export function usePublishedExperiments(
  client: VitalLinkApiClient = apiClient,
  wakingThresholdMs: number = WAKING_THRESHOLD_MS,
): PublishedExperimentsState {
  const [sourceMode, setSourceMode] = useState<ExperimentSourceMode>("api");
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);

  const listQuery = useQuery<ExperimentListResponse, ApiClientError>({
    queryKey: queryKeys.experiments,
    queryFn: ({ signal }) => client.listExperiments({ signal }),
    enabled: sourceMode === "api",
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const apiRuns = useMemo(() => listQuery.data?.runs ?? [], [listQuery.data]);

  useEffect(() => {
    if (sourceMode !== "api") return;
    if (apiRuns.length === 0) {
      setSelectedRunId(null);
      return;
    }
    const stillValid = selectedRunId !== null && apiRuns.some((r) => r.run_id === selectedRunId);
    if (!stillValid) {
      setSelectedRunId(apiRuns[0]!.run_id);
    }
  }, [sourceMode, apiRuns, selectedRunId]);

  const activeRunId = sourceMode === "api" ? selectedRunId : "static-offline-baseline";

  const detailQuery = useQuery<ExperimentDetailResponse, ApiClientError | Error>({
    queryKey:
      sourceMode === "static_archive"
        ? ["experiments", "static_archive", OFFLINE_STATIC_ARCHIVE_URL]
        : queryKeys.experiment(activeRunId ?? "__none__"),
    queryFn: ({ signal }) => {
      if (sourceMode === "static_archive") {
        return fetchStaticBaselineBundle(signal);
      }
      if (!selectedRunId) {
        throw new Error("No published experiment run is selected.");
      }
      return client.getExperiment(selectedRunId, { signal });
    },
    enabled: sourceMode === "static_archive" || selectedRunId !== null,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: (failureCount, err) => {
      if (sourceMode === "static_archive") return false;
      if (err instanceof ApiClientError && err.method === "GET") {
        return failureCount < 2 && err.isRetryable;
      }
      return false;
    },
  });

  const [listDelayElapsed, setListDelayElapsed] = useState(false);
  useEffect(() => {
    if (sourceMode !== "api" || !listQuery.isPending) {
      setListDelayElapsed(false);
      return;
    }
    if (listQuery.failureCount > 0) {
      setListDelayElapsed(true);
      return;
    }
    const timer = globalThis.setTimeout(() => setListDelayElapsed(true), wakingThresholdMs);
    return () => globalThis.clearTimeout(timer);
  }, [sourceMode, listQuery.isPending, listQuery.failureCount, wakingThresholdMs]);

  const [detailDelayElapsed, setDetailDelayElapsed] = useState(false);
  useEffect(() => {
    if (sourceMode !== "api" || !detailQuery.isPending) {
      setDetailDelayElapsed(false);
      return;
    }
    if (detailQuery.failureCount > 0) {
      setDetailDelayElapsed(true);
      return;
    }
    const timer = globalThis.setTimeout(() => setDetailDelayElapsed(true), wakingThresholdMs);
    return () => globalThis.clearTimeout(timer);
  }, [sourceMode, detailQuery.isPending, detailQuery.failureCount, wakingThresholdMs]);

  return {
    sourceMode,
    setSourceMode,
    listQuery,
    selectedRunId,
    setSelectedRunId,
    detailQuery,
    isListPotentiallyWaking:
      sourceMode === "api" &&
      listQuery.isPending &&
      (listQuery.failureCount > 0 || listDelayElapsed),
    isDetailPotentiallyWaking:
      sourceMode === "api" &&
      detailQuery.isPending &&
      (detailQuery.failureCount > 0 || detailDelayElapsed),
  };
}
