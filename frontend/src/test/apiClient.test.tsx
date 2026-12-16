import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ApiClientError, VitalLinkApiClient } from "@/api/client";
import {
  createVitalLinkQueryClient,
  useBackendHealthQuery,
} from "@/api/queries";
import type { ClearRequest } from "@/api/types";

function makeClearPayload(): ClearRequest {
  return {
    hospitals: [
      { id: "A", name: "Hospital A", inventory: { "O+": 30 }, reserve: { "O+": 8 } },
      { id: "B", name: "Hospital B", inventory: { "O+": 5 }, reserve: { "O+": 0 } },
    ],
    weights: {
      lambda_s: 1000,
      lambda_t: 1,
      lambda_p: 2,
      eta_bar: 20,
      kappa: 1,
      theta: 0.5,
    },
    transport_costs: {},
    scenario: { id: "s1", name: "S1", probability: 1, demand: { A: { "O+": 10 }, B: { "O+": 20 } } },
    mechanism: "M1",
    profile: { A: 1, B: 0 },
  };
}

describe("VitalLinkApiClient & React Query cold-start policy", () => {
  it("parses JSON responses, FastAPI 422 ErrorResponse details, and rejects aborted requests", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: "ok", core_version: "0.1.0" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            detail: [{ loc: ["body", "hospitals"], msg: "At most 3 hospitals allowed", type: "value_error" }],
            core_version: "0.1.0",
          }),
          { status: 422, headers: { "Content-Type": "application/json" } },
        ),
      );

    const client = new VitalLinkApiClient({
      baseUrl: "http://localhost:8000/",
      fetchImpl: fetchMock,
    });

    expect(client.baseUrl).toBe("http://localhost:8000");
    const health = await client.getHealth();
    expect(health).toEqual({ status: "ok", core_version: "0.1.0" });

    let captured422: unknown = null;
    try {
      await client.postClear(makeClearPayload());
    } catch (err) {
      captured422 = err;
    }
    expect(captured422).toBeInstanceOf(ApiClientError);
    expect((captured422 as ApiClientError).status).toBe(422);
    expect((captured422 as ApiClientError).isRetryable).toBe(false);
    expect((captured422 as ApiClientError).message).toContain("At most 3 hospitals allowed");

    const controller = new AbortController();
    controller.abort();
    const abortedClient = new VitalLinkApiClient({
      baseUrl: "",
      fetchImpl: vi.fn<typeof fetch>().mockRejectedValue(new DOMException("Aborted", "AbortError")),
    });
    let abortErr: unknown = null;
    try {
      await abortedClient.getHealth({ signal: controller.signal });
    } catch (err) {
      abortErr = err;
    }
    expect(abortErr).toBeInstanceOf(ApiClientError);
    expect((abortErr as ApiClientError).kind).toBe("aborted");
    expect((abortErr as ApiClientError).isRetryable).toBe(false);
  });

  it("retries safe GET cold-start failures, shows waking-up state, and recovers cleanly", async () => {
    let calls = 0;
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => {
      calls += 1;
      if (calls < 3) {
        throw new TypeError("Failed to fetch");
      }
      return new Response(JSON.stringify({ status: "ok", core_version: "0.1.0" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    const client = new VitalLinkApiClient({
      baseUrl: "http://localhost:8000",
      fetchImpl: fetchMock,
    });
    const queryClient = createVitalLinkQueryClient({
      retryDelay: () => 15,
    });

    function HealthHarness() {
      const { query, isPotentiallyWaking } = useBackendHealthQuery(client, 10);
      if (query.isSuccess) {
        return <div data-testid="status">ready:{query.data.core_version}</div>;
      }
      if (isPotentiallyWaking) {
        return (
          <div data-testid="status">
            waking:attempt-{query.failureCount}
          </div>
        );
      }
      if (query.isError) {
        return <div data-testid="status">error:{query.error.message}</div>;
      }
      return <div data-testid="status">checking</div>;
    }

    render(
      <QueryClientProvider client={queryClient}>
        <HealthHarness />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent(/waking:/);
    });

    await waitFor(() => {
      expect(screen.getByTestId("status")).toHaveTextContent("ready:0.1.0");
    });

    expect(calls).toBe(3);
  });

  it("never retries GET 404 / 422 errors or computational POST requests", async () => {
    const get404Mock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ detail: "Run not found", core_version: "0.1.0" }), {
        status: 404,
      }),
    );
    const client404 = new VitalLinkApiClient({
      baseUrl: "http://localhost:8000",
      fetchImpl: get404Mock,
    });
    const qc = createVitalLinkQueryClient({ retryDelay: () => 5 });

    await expect(
      qc.fetchQuery({
        queryKey: ["experiments", "missing"],
        queryFn: ({ signal }) => client404.getExperiment("missing", { signal }),
      }),
    ).rejects.toThrow("Run not found");
    expect(get404Mock).toHaveBeenCalledTimes(1);

    // Computational POST must never auto-retry even on 503/network failures.
    const post503Mock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ detail: "Temporarily busy", core_version: "0.1.0" }), {
        status: 503,
      }),
    );
    const postClient = new VitalLinkApiClient({
      baseUrl: "http://localhost:8000",
      fetchImpl: post503Mock,
    });
    const mutation = qc.getMutationCache().build(
      qc,
      {
        mutationFn: (payload: ClearRequest) => postClient.postClear(payload),
      },
    );
    await expect(mutation.execute(makeClearPayload())).rejects.toThrow("Temporarily busy");
    expect(post503Mock).toHaveBeenCalledTimes(1);
  });

  it("displays waking-up notice during slow initial GET response and allows manual retry", async () => {
    const user = userEvent.setup();
    const resolvers: Array<(res: Response) => void> = [];
    let calls = 0;

    const fetchMock = vi.fn<typeof fetch>().mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          calls += 1;
          if (calls === 1) {
            resolvers.push(resolve);
          } else {
            resolve(
              new Response(JSON.stringify({ status: "ok", core_version: "0.1.0" }), {
                status: 200,
                headers: { "Content-Type": "application/json" },
              }),
            );
          }
        }),
    );

    const client = new VitalLinkApiClient({
      baseUrl: "http://localhost:8000",
      fetchImpl: fetchMock,
      getTimeoutMs: 60_000,
    });
    const qc = createVitalLinkQueryClient({ retryDelay: () => 10 });

    function WakingUi() {
      const { query, isPotentiallyWaking } = useBackendHealthQuery(client, 20);
      if (query.isSuccess) return <div>Connected {query.data.core_version}</div>;
      if (isPotentiallyWaking) {
        return (
          <div>
            <span>VitalLink backend is taking longer than usual to respond</span>
            <button type="button" onClick={() => void query.refetch()}>
              Retry now
            </button>
          </div>
        );
      }
      return <span>Checking…</span>;
    }

    render(
      <QueryClientProvider client={qc}>
        <WakingUi />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByText("VitalLink backend is taking longer than usual to respond"),
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "Retry now" }));
    resolvers[0]?.(
      new Response(JSON.stringify({ status: "ok", core_version: "0.1.0" }), { status: 200 }),
    );

    await waitFor(() => {
      expect(screen.getByText("Connected 0.1.0")).toBeInTheDocument();
    });
  });
});
