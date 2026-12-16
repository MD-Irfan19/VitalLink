import type {
  ClearRequest,
  ClearResponse,
  CompatResponse,
  ErrorResponse,
  ExperimentDetailResponse,
  ExperimentListResponse,
  GameSolveRequest,
  GameSolveResponse,
  HealthResponse,
  PresetsResponse,
  RepeatedRequest,
  RepeatedResponse,
  ScenarioGenerateRequest,
  ScenarioGenerateResponse,
  ValidationErrorDetail,
} from "./types";

export type HttpMethod = "GET" | "POST";
export type ApiErrorKind = "network" | "timeout" | "aborted" | "http" | "parse";

const DEFAULT_DEV_API_URL = "http://localhost:8000";
const DEFAULT_GET_TIMEOUT_MS = 12_000;
const DEFAULT_POST_TIMEOUT_MS = 15_000;
const TRANSIENT_GET_STATUSES = new Set([408, 429, 502, 503, 504]);

export function resolveApiBaseUrl(explicitBaseUrl?: string): string {
  const raw =
    explicitBaseUrl !== undefined
      ? explicitBaseUrl
      : (import.meta.env.VITE_API_BASE_URL as string | undefined);
  const resolved = raw === undefined ? DEFAULT_DEV_API_URL : raw;
  return resolved.trim().replace(/\/+$/, "");
}

function isErrorResponseShape(payload: unknown): payload is ErrorResponse {
  if (typeof payload !== "object" || payload === null) {
    return false;
  }
  const candidate = payload as Record<string, unknown>;
  const detail = candidate.detail;
  const detailOk = typeof detail === "string" || Array.isArray(detail);
  return detailOk && typeof candidate.core_version === "string";
}

export function formatErrorDetail(detail: string | ValidationErrorDetail[] | null): string {
  if (detail === null) {
    return "Unexpected response error.";
  }
  if (typeof detail === "string") {
    return detail;
  }
  if (detail.length === 0) {
    return "Validation error.";
  }
  return detail
    .map((item) => {
      const pathLabel = item.loc.length > 0 ? `${item.loc.join(".")}: ` : "";
      return `${pathLabel}${item.msg}`;
    })
    .join(" ");
}

export interface ApiClientErrorInit {
  message: string;
  method: HttpMethod;
  path: string;
  kind: ApiErrorKind;
  status?: number | null;
  detail?: ErrorResponse["detail"] | null;
  coreVersion?: string | null;
  cause?: unknown;
}

export class ApiClientError extends Error {
  readonly method: HttpMethod;
  readonly path: string;
  readonly kind: ApiErrorKind;
  readonly status: number | null;
  readonly detail: ErrorResponse["detail"] | null;
  readonly coreVersion: string | null;
  readonly isRetryable: boolean;

  constructor(init: ApiClientErrorInit) {
    super(init.message, init.cause !== undefined ? { cause: init.cause } : undefined);
    this.name = "ApiClientError";
    this.method = init.method;
    this.path = init.path;
    this.kind = init.kind;
    this.status = init.status ?? null;
    this.detail = init.detail ?? null;
    this.coreVersion = init.coreVersion ?? null;
    this.isRetryable = computeIsRetryable(init.method, init.kind, this.status);
  }
}

function computeIsRetryable(
  method: HttpMethod,
  kind: ApiErrorKind,
  status: number | null,
): boolean {
  // Computational POST requests must never retry automatically so duplicate work is avoided.
  if (method !== "GET") {
    return false;
  }
  if (kind === "aborted" || kind === "parse") {
    return false;
  }
  if (kind === "network" || kind === "timeout") {
    return true;
  }
  return status !== null && TRANSIENT_GET_STATUSES.has(status);
}

interface SignalScope {
  signal: AbortSignal;
  didTimeout: () => boolean;
  didCallerAbort: () => boolean;
  cleanup: () => void;
}

function createRequestSignalScope(
  callerSignal: AbortSignal | undefined,
  timeoutMs: number,
): SignalScope {
  const controller = new AbortController();
  let timedOut = false;
  let callerAborted = Boolean(callerSignal?.aborted);

  const onCallerAbort = () => {
    callerAborted = true;
    controller.abort(callerSignal?.reason);
  };

  if (callerSignal) {
    if (callerSignal.aborted) {
      callerAborted = true;
      controller.abort(callerSignal.reason);
    } else {
      callerSignal.addEventListener("abort", onCallerAbort, { once: true });
    }
  }

  const timerId =
    timeoutMs > 0
      ? globalThis.setTimeout(() => {
          timedOut = true;
          controller.abort(new DOMException("Request timed out", "TimeoutError"));
        }, timeoutMs)
      : null;

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    didCallerAbort: () => callerAborted,
    cleanup: () => {
      if (timerId !== null) {
        globalThis.clearTimeout(timerId);
      }
      if (callerSignal) {
        callerSignal.removeEventListener("abort", onCallerAbort);
      }
    },
  };
}

export interface ApiClientConfig {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  getTimeoutMs?: number;
  postTimeoutMs?: number;
}

export interface RequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

export class VitalLinkApiClient {
  readonly baseUrl: string;
  private readonly customFetch?: typeof fetch;
  private readonly getTimeoutMs: number;
  private readonly postTimeoutMs: number;

  constructor(config: ApiClientConfig = {}) {
    this.baseUrl = resolveApiBaseUrl(config.baseUrl);
    this.customFetch = config.fetchImpl;
    this.getTimeoutMs = config.getTimeoutMs ?? DEFAULT_GET_TIMEOUT_MS;
    this.postTimeoutMs = config.postTimeoutMs ?? DEFAULT_POST_TIMEOUT_MS;
  }

  async requestJson<TResponse>(
    method: HttpMethod,
    path: string,
    body?: unknown,
    options: RequestOptions = {},
  ): Promise<TResponse> {
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const url = `${this.baseUrl}${normalizedPath}`;
    const timeoutMs =
      options.timeoutMs ?? (method === "GET" ? this.getTimeoutMs : this.postTimeoutMs);

    const scope = createRequestSignalScope(options.signal, timeoutMs);

    const headers: Record<string, string> = {
      Accept: "application/json",
    };
    let serializedBody: string | undefined;
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      serializedBody = JSON.stringify(body);
    }

    try {
      const fetchFn = this.customFetch ?? globalThis.fetch;
      const response = await fetchFn(url, {
        method,
        headers,
        body: serializedBody,
        signal: scope.signal,
      });

      const rawText = await response.text();
      let parsedPayload: unknown = null;
      if (rawText.length > 0) {
        try {
          parsedPayload = JSON.parse(rawText) as unknown;
        } catch (parseErr) {
          if (!response.ok) {
            throw new ApiClientError({
              message: `Request ${method} ${normalizedPath} failed with HTTP ${response.status}.`,
              method,
              path: normalizedPath,
              kind: "http",
              status: response.status,
              cause: parseErr,
            });
          }
          throw new ApiClientError({
            message: `Received invalid JSON from ${method} ${normalizedPath}.`,
            method,
            path: normalizedPath,
            kind: "parse",
            status: response.status,
            cause: parseErr,
          });
        }
      }

      if (!response.ok) {
        if (isErrorResponseShape(parsedPayload)) {
          throw new ApiClientError({
            message: formatErrorDetail(parsedPayload.detail),
            method,
            path: normalizedPath,
            kind: "http",
            status: response.status,
            detail: parsedPayload.detail,
            coreVersion: parsedPayload.core_version,
          });
        }
        throw new ApiClientError({
          message: `Request ${method} ${normalizedPath} failed with HTTP ${response.status}.`,
          method,
          path: normalizedPath,
          kind: "http",
          status: response.status,
        });
      }

      return parsedPayload as TResponse;
    } catch (error) {
      if (error instanceof ApiClientError) {
        throw error;
      }
      if (scope.didCallerAbort()) {
        throw new ApiClientError({
          message: `Request ${method} ${normalizedPath} was cancelled.`,
          method,
          path: normalizedPath,
          kind: "aborted",
          cause: error,
        });
      }
      if (scope.didTimeout()) {
        throw new ApiClientError({
          message: `Request ${method} ${normalizedPath} timed out after ${timeoutMs} ms.`,
          method,
          path: normalizedPath,
          kind: "timeout",
          cause: error,
        });
      }
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new ApiClientError({
          message: `Request ${method} ${normalizedPath} was cancelled.`,
          method,
          path: normalizedPath,
          kind: "aborted",
          cause: error,
        });
      }
      throw new ApiClientError({
        message: `Network failure reaching ${method} ${normalizedPath}.`,
        method,
        path: normalizedPath,
        kind: "network",
        cause: error,
      });
    } finally {
      scope.cleanup();
    }
  }

  getHealth(options?: RequestOptions): Promise<HealthResponse> {
    return this.requestJson<HealthResponse>("GET", "/health", undefined, options);
  }

  getCompat(options?: RequestOptions): Promise<CompatResponse> {
    return this.requestJson<CompatResponse>("GET", "/api/compat", undefined, options);
  }

  getPresets(options?: RequestOptions): Promise<PresetsResponse> {
    return this.requestJson<PresetsResponse>("GET", "/api/presets", undefined, options);
  }

  listExperiments(options?: RequestOptions): Promise<ExperimentListResponse> {
    return this.requestJson<ExperimentListResponse>("GET", "/api/experiments", undefined, options);
  }

  getExperiment(runId: string, options?: RequestOptions): Promise<ExperimentDetailResponse> {
    return this.requestJson<ExperimentDetailResponse>(
      "GET",
      `/api/experiments/${encodeURIComponent(runId)}`,
      undefined,
      options,
    );
  }

  postClear(request: ClearRequest, options?: RequestOptions): Promise<ClearResponse> {
    return this.requestJson<ClearResponse>("POST", "/api/clear", request, options);
  }

  postGameSolve(
    request: GameSolveRequest,
    options?: RequestOptions,
  ): Promise<GameSolveResponse> {
    return this.requestJson<GameSolveResponse>("POST", "/api/game/solve", request, options);
  }

  postRepeated(request: RepeatedRequest, options?: RequestOptions): Promise<RepeatedResponse> {
    return this.requestJson<RepeatedResponse>("POST", "/api/repeated", request, options);
  }

  postScenariosGenerate(
    request: ScenarioGenerateRequest,
    options?: RequestOptions,
  ): Promise<ScenarioGenerateResponse> {
    return this.requestJson<ScenarioGenerateResponse>(
      "POST",
      "/api/scenarios/generate",
      request,
      options,
    );
  }
}

export const apiClient = new VitalLinkApiClient();
