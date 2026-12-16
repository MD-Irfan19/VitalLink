import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ApiClientError, VitalLinkApiClient, apiClient } from "@/api/client";
import type { ClearRequest, ClearResponse } from "@/api/types";
import { useScenarioStore } from "../store/scenarioStore";
import {
  buildSnapshotLabel,
  cloneClearRequest,
  fingerprintClearRequest,
  validateClearRequestDraft,
  type ClearValidationIssue,
} from "../utils/scenarioPresentation";

export const CLEAR_DEBOUNCE_MS = 350;

export type ClearExecutionStatus =
  | "idle"
  | "invalid"
  | "debouncing"
  | "loading"
  | "success"
  | "error";

export interface CompletedClearSnapshot {
  fingerprint: string;
  label: string;
  request: ClearRequest;
  response: ClearResponse;
}

export interface UseScenarioClearResult {
  status: ClearExecutionStatus;
  validationIssues: ClearValidationIssue[];
  latestSnapshot: CompletedClearSnapshot | null;
  previousSnapshot: CompletedClearSnapshot | null;
  error: ApiClientError | null;
  runNow: () => void;
}

function isAbortLikeError(err: unknown): boolean {
  if (err instanceof ApiClientError && err.kind === "aborted") {
    return true;
  }
  return err instanceof DOMException && err.name === "AbortError";
}

export function useScenarioClear(
  client: VitalLinkApiClient = apiClient,
  debounceMs: number = CLEAR_DEBOUNCE_MS,
): UseScenarioClearResult {
  const draftConfig = useScenarioStore((s) => s.draftConfig);
  const presets = useScenarioStore((s) => s.presets);
  const activePresetId = useScenarioStore((s) => s.activePresetId);
  const isCustomEdited = useScenarioStore((s) => s.isCustomEdited);

  const [status, setStatus] = useState<ClearExecutionStatus>("idle");
  const [latestSnapshot, setLatestSnapshot] = useState<CompletedClearSnapshot | null>(null);
  const [previousSnapshot, setPreviousSnapshot] = useState<CompletedClearSnapshot | null>(null);
  const [error, setError] = useState<ApiClientError | null>(null);

  const inFlightControllerRef = useRef<AbortController | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof globalThis.setTimeout> | null>(null);
  const requestSeqRef = useRef(0);
  const latestFingerprintRef = useRef<string | null>(null);
  const unmountedRef = useRef(false);

  const activePreset = useMemo(
    () => presets.find((p) => p.id === activePresetId),
    [presets, activePresetId],
  );

  const validationIssues = useMemo(
    () => (draftConfig ? validateClearRequestDraft(draftConfig) : []),
    [draftConfig],
  );

  const currentFingerprint = useMemo(
    () => (draftConfig ? fingerprintClearRequest(draftConfig) : null),
    [draftConfig],
  );

  const currentLabel = useMemo(
    () =>
      draftConfig
        ? buildSnapshotLabel(draftConfig, activePreset, isCustomEdited)
        : "Scenario",
    [draftConfig, activePreset, isCustomEdited],
  );

  const clearPendingWork = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      globalThis.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (inFlightControllerRef.current !== null) {
      inFlightControllerRef.current.abort();
      inFlightControllerRef.current = null;
    }
  }, []);

  const executeSolve = useCallback(
    (requestSource: ClearRequest, fingerprint: string, label: string) => {
      clearPendingWork();
      const seq = ++requestSeqRef.current;
      const controller = new AbortController();
      inFlightControllerRef.current = controller;
      const snapshotPayload = cloneClearRequest(requestSource);

      setStatus("loading");
      setError(null);

      void client
        .postClear(snapshotPayload, { signal: controller.signal })
        .then((response) => {
          if (unmountedRef.current || controller.signal.aborted || seq !== requestSeqRef.current) {
            return;
          }
          inFlightControllerRef.current = null;
          latestFingerprintRef.current = fingerprint;

          setLatestSnapshot((prevLatest) => {
            if (prevLatest !== null && prevLatest.fingerprint !== fingerprint) {
              setPreviousSnapshot(prevLatest);
            }
            return {
              fingerprint,
              label,
              request: snapshotPayload,
              response,
            };
          });
          setError(null);
          setStatus("success");
        })
        .catch((err: unknown) => {
          if (
            unmountedRef.current ||
            controller.signal.aborted ||
            seq !== requestSeqRef.current ||
            isAbortLikeError(err)
          ) {
            return;
          }
          inFlightControllerRef.current = null;
          const clientError =
            err instanceof ApiClientError
              ? err
              : new ApiClientError({
                  message:
                    err instanceof Error ? err.message : "Failed to compute allocation.",
                  method: "POST",
                  path: "/api/clear",
                  kind: "network",
                  cause: err,
                });
          setError(clientError);
          setStatus("error");
        });
    },
    [client, clearPendingWork],
  );

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      clearPendingWork();
    };
  }, [clearPendingWork]);

  useEffect(() => {
    if (!draftConfig || !currentFingerprint) {
      clearPendingWork();
      setStatus("idle");
      return;
    }

    if (validationIssues.length > 0) {
      clearPendingWork();
      requestSeqRef.current += 1;
      setStatus("invalid");
      return;
    }

    if (latestFingerprintRef.current === currentFingerprint) {
      clearPendingWork();
      requestSeqRef.current += 1;
      setError(null);
      setStatus("success");
      return;
    }

    clearPendingWork();
    setStatus("debouncing");

    const delay = latestFingerprintRef.current === null ? 0 : debounceMs;
    debounceTimerRef.current = globalThis.setTimeout(() => {
      debounceTimerRef.current = null;
      executeSolve(draftConfig, currentFingerprint, currentLabel);
    }, delay);

    return () => {
      if (debounceTimerRef.current !== null) {
        globalThis.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [
    draftConfig,
    currentFingerprint,
    currentLabel,
    validationIssues.length,
    debounceMs,
    executeSolve,
    clearPendingWork,
  ]);

  const runNow = useCallback(() => {
    if (!draftConfig || !currentFingerprint || validationIssues.length > 0) {
      return;
    }
    executeSolve(draftConfig, currentFingerprint, currentLabel);
  }, [draftConfig, currentFingerprint, currentLabel, validationIssues.length, executeSolve]);

  return {
    status,
    validationIssues,
    latestSnapshot,
    previousSnapshot,
    error,
    runNow,
  };
}
