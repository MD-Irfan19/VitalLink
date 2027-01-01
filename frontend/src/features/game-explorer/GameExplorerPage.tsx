import { useEffect, useMemo, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { Link, useNavigate } from "react-router";

import { formatErrorDetail } from "@/api/client";
import type { GameMechanismCode } from "@/api/types";
import {
  BackendWakingState,
  Badge,
  Card,
  CardContent,
  Divider,
  ErrorState,
  LoadingIndicator,
  PageHeader,
  SectionHeader,
} from "@/design/primitives";
import { useScenarioStore } from "@/features/scenario-lab/store/scenarioStore";
import { EquilibriumAndEfficiencySummary } from "./components/EquilibriumAndEfficiencySummary";
import { GameConfigBar } from "./components/GameConfigBar";
import { PayoffSliceExplorer } from "./components/PayoffSliceExplorer";
import { ProfileTable } from "./components/ProfileTable";
import { SelectedProfileInspector } from "./components/SelectedProfileInspector";
import { useGameSolve } from "./hooks/useGameSolve";
import {
  buildGameSolveRequest,
  type GameScenarioPresetId,
} from "./utils/baselineGameConfigs";
import {
  buildClearRequestFromGameProfile,
  enrichProfileRows,
  filterAndSortProfiles,
  formatStrategyTuple,
  normalizeNumericKey,
  type EnrichedProfileRow,
  type ProfileFilterMode,
  type ProfileSortKey,
  type SortDirection,
} from "./utils/gamePresentation";

export function GameExplorerPage() {
  const navigate = useNavigate();
  const labDraft = useScenarioStore((s) => s.draftConfig);
  const loadFromGameProfile = useScenarioStore((s) => s.loadFromGameProfile);

  const [mechanism, setMechanism] = useState<GameMechanismCode>("M1");
  const [presetId, setPresetId] = useState<GameScenarioPresetId>("baseline_ensemble");
  const [filter, setFilter] = useState<ProfileFilterMode>("all");
  const [sortKey, setSortKey] = useState<ProfileSortKey>("profile");
  const [sortDir, setSortDir] = useState<SortDirection>("asc");
  const [selectedProfileKey, setSelectedProfileKey] = useState<string | null>(null);
  const [rowHospitalIdx, setRowHospitalIdx] = useState(0);
  const [colHospitalIdx, setColHospitalIdx] = useState(1);
  const [fixedStrategy, setFixedStrategy] = useState(0);
  const [selectedLabScenarioId, setSelectedLabScenarioId] = useState("normal");

  const activeRequest = useMemo(
    () => buildGameSolveRequest(presetId, mechanism, labDraft),
    [presetId, mechanism, labDraft],
  );

  const { query, validationErrors, isPotentiallyWaking } = useGameSolve(activeRequest);

  useEffect(() => {
    if (!activeRequest?.scenarios.length) return;
    const stillValid = activeRequest.scenarios.some((s) => s.id === selectedLabScenarioId);
    if (!stillValid) {
      setSelectedLabScenarioId(activeRequest.scenarios[0]!.id);
    }
  }, [activeRequest, selectedLabScenarioId]);

  const enrichedRows = useMemo(
    () => (query.data ? enrichProfileRows(query.data) : []),
    [query.data],
  );

  useEffect(() => {
    if (!query.data || enrichedRows.length === 0) {
      setSelectedProfileKey(null);
      return;
    }
    const preferred =
      query.data.equilibria[0]?.profile ??
      query.data.m3_opt_profile ??
      enrichedRows[0]?.profile ??
      null;
    setSelectedProfileKey(preferred ? normalizeNumericKey(preferred) : null);
    setRowHospitalIdx(0);
    setColHospitalIdx(1);
    setFixedStrategy(query.data.sharing_levels[0] ?? 0);
  }, [query.data, enrichedRows]);

  const visibleRows = useMemo(
    () =>
      filterAndSortProfiles(
        enrichedRows,
        filter,
        sortKey,
        sortDir,
        query.data?.players ?? [],
      ),
    [enrichedRows, filter, sortKey, sortDir, query.data?.players],
  );

  const counts = useMemo(() => {
    let nash = 0;
    let strict = 0;
    let weak = 0;
    for (const row of enrichedRows) {
      if (row.isNashEquilibrium) nash += 1;
      if (row.isStrictEquilibrium) strict += 1;
      if (row.isWeakEquilibrium) weak += 1;
    }
    return {
      all: enrichedRows.length,
      nash,
      strict,
      weak,
      nonEq: enrichedRows.length - nash,
    };
  }, [enrichedRows]);

  const selectedRow = useMemo(
    () => enrichedRows.find((r) => normalizeNumericKey(r.profile) === selectedProfileKey) ?? null,
    [enrichedRows, selectedProfileKey],
  );

  const handleChangeSort = (nextKey: ProfileSortKey) => {
    if (nextKey === sortKey) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(nextKey);
    setSortDir(
      nextKey === "player_0" || nextKey === "player_1" || nextKey === "player_2"
        ? "desc"
        : "asc",
    );
  };

  const handleOpenInScenarioLab = (row: EnrichedProfileRow, scenarioId: string) => {
    if (!activeRequest) return;
    const clearRequest = buildClearRequestFromGameProfile(activeRequest, row.profile, scenarioId);
    loadFromGameProfile({
      request: clearRequest,
      sourceSummary: `Profile ${formatStrategyTuple(row.profile)} selected from ${presetId} (${activeRequest.mechanism}).`,
      scenarioCount: activeRequest.scenarios.length,
    });
    void navigate("/lab");
  };

  const handleSelectProfile = (row: EnrichedProfileRow) => {
    setSelectedProfileKey(normalizeNumericKey(row.profile));
  };

  return (
    <div className="min-w-0 flex flex-col gap-6">
      <PageHeader
        eyebrow="Models 3 & 4 · Strategic Game Analysis"
        title="Game Explorer"
        description="Analyze strategic sharing decisions across all 3^n profiles, pure-strategy Nash equilibria (strict vs. weak), best responses, 3×3 payoff slices, and Price of Anarchy / Stability."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex max-w-full items-center rounded-[var(--vl-radius-sm)] border border-[var(--vl-neutral-border)] bg-[var(--vl-neutral-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--vl-neutral-fg)]">
              Source: POST /api/game/solve
            </span>
            {query.data && (
              <Badge variant="neutral" size="sm">
                core {query.data.core_version}
              </Badge>
            )}
            <Badge variant="warning" size="sm">
              <ShieldAlert className="mr-1 inline h-3 w-3" aria-hidden="true" />
              Synthetic simulation only
            </Badge>
          </div>
        }
      />

      <GameConfigBar
        mechanism={mechanism}
        presetId={presetId}
        hasLabDraft={labDraft !== null}
        activeRequest={activeRequest}
        isFetching={query.isFetching}
        onChangeMechanism={setMechanism}
        onChangePreset={setPresetId}
        onSolveNow={() => {
          void query.refetch();
        }}
      />

      {validationErrors.length > 0 && (
        <ErrorState
          title="Invalid Game Explorer configuration"
          message={validationErrors[0] ?? "Configuration validation failed."}
        />
      )}

      {validationErrors.length === 0 && query.isPending && !isPotentiallyWaking && (
        <Card>
          <CardContent className="pt-5">
            <LoadingIndicator label="Solving strategic game equilibria, social costs, and PoA/PoS via POST /api/game/solve…" />
          </CardContent>
        </Card>
      )}

      {validationErrors.length === 0 && isPotentiallyWaking && (
        <BackendWakingState
          attemptCount={query.failureCount}
          onRetry={() => {
            void query.refetch();
          }}
        />
      )}

      {validationErrors.length === 0 && query.isError && (
        <div className="space-y-3">
          <ErrorState
            title={`Strategic game solve failed (${query.error.status ?? query.error.kind})`}
            message={formatErrorDetail(query.error.detail ?? query.error.message)}
            details="Computational POST requests are not retried automatically. Verify configuration bounds and retry manually."
            onRetry={() => {
              void query.refetch();
            }}
            retryLabel="Retry game solve"
          />
          <div className="flex flex-wrap items-center gap-2 rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] px-4 py-2.5 text-xs text-[var(--vl-ink-secondary)]">
            <span>API offline? Explore static references instead of fabricated equilibria:</span>
            <Link to="/methodology" className="font-semibold text-[var(--vl-brand-crimson-text)] hover:underline">
              Read Methodology
            </Link>
            <span aria-hidden="true">·</span>
            <Link to="/results" className="font-semibold text-[var(--vl-brand-crimson-text)] hover:underline">
              Inspect Static Results Archive
            </Link>
          </div>
        </div>
      )}

      {validationErrors.length === 0 && query.data && activeRequest && (
        <>
          <EquilibriumAndEfficiencySummary response={query.data} />

          <SelectedProfileInspector
            selectedRow={selectedRow}
            players={query.data.players}
            request={activeRequest}
            selectedLabScenarioId={selectedLabScenarioId}
            onChangeLabScenarioId={setSelectedLabScenarioId}
            onOpenInScenarioLab={handleOpenInScenarioLab}
          />

          <Divider label="Complete Strategy Space & Sub-Game Slices" />

          <section aria-labelledby="slice-section-heading" className="space-y-4">
            <SectionHeader
              title={<span id="slice-section-heading">3×3 Payoff-Slice Explorer</span>}
              description="Vary two hospitals across {0, 0.5, 1} while holding the third hospital fixed."
            />
            <PayoffSliceExplorer
              rows={enrichedRows}
              players={query.data.players}
              sharingLevels={query.data.sharing_levels}
              rowHospitalIdx={rowHospitalIdx}
              colHospitalIdx={colHospitalIdx}
              fixedStrategy={fixedStrategy}
              selectedProfileKey={selectedProfileKey}
              onChangeAxes={(nextR, nextC) => {
                setRowHospitalIdx(nextR);
                setColHospitalIdx(nextC);
              }}
              onChangeFixedStrategy={setFixedStrategy}
              onSelectProfile={handleSelectProfile}
            />
          </section>

          <section aria-labelledby="table-section-heading" className="space-y-4">
            <SectionHeader
              title={<span id="table-section-heading">All Evaluated Strategy Profiles</span>}
              description="Sort, filter, inspect unilateral deviations, or transfer any profile straight into Scenario Lab."
            />
            <ProfileTable
              rows={visibleRows}
              totalRowsCount={enrichedRows.length}
              players={query.data.players}
              counts={counts}
              filter={filter}
              sortKey={sortKey}
              sortDir={sortDir}
              selectedProfileKey={selectedProfileKey}
              onChangeFilter={setFilter}
              onChangeSort={handleChangeSort}
              onSelectProfile={handleSelectProfile}
              onOpenInLab={(row) => handleOpenInScenarioLab(row, selectedLabScenarioId)}
            />
          </section>
        </>
      )}
    </div>
  );
}

export default GameExplorerPage;
