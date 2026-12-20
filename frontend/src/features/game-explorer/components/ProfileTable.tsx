import { ArrowDown, ArrowUp, ArrowUpDown, Check, Sparkles } from "lucide-react";

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tooltip,
} from "@/design/primitives";
import {
  formatPayoffValue,
  formatStrategyLevel,
  normalizeNumericKey,
  type EnrichedProfileRow,
  type ProfileFilterMode,
  type ProfileSortKey,
  type SortDirection,
} from "../utils/gamePresentation";

export interface ProfileTableProps {
  rows: readonly EnrichedProfileRow[];
  totalRowsCount: number;
  players: readonly string[];
  counts: {
    all: number;
    nash: number;
    strict: number;
    weak: number;
    nonEq: number;
  };
  filter: ProfileFilterMode;
  sortKey: ProfileSortKey;
  sortDir: SortDirection;
  selectedProfileKey: string | null;
  onChangeFilter: (filter: ProfileFilterMode) => void;
  onChangeSort: (key: ProfileSortKey) => void;
  onSelectProfile: (row: EnrichedProfileRow) => void;
  onOpenInLab: (row: EnrichedProfileRow) => void;
}

function StatusBadges({ row }: { row: EnrichedProfileRow }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {row.isStrictEquilibrium && (
        <Badge variant="accent" size="sm">
          Strict NE
        </Badge>
      )}
      {row.isWeakEquilibrium && (
        <Badge variant="accent" size="sm">
          Weak NE
        </Badge>
      )}
      {!row.isNashEquilibrium && row.isEpsilonFallback && (
        <Badge variant="warning" size="sm">
          Min-Regret Fallback (Non-NE)
        </Badge>
      )}
      {!row.isNashEquilibrium && !row.isEpsilonFallback && (
        <Badge variant="neutral" size="sm">
          Non-equilibrium
        </Badge>
      )}
      {row.isSocialOptimum && (
        <Badge variant="success" size="sm">
          M3-opt
        </Badge>
      )}
      {row.isFullPooling && (
        <Badge variant="info" size="sm">
          M3-pool
        </Badge>
      )}
    </div>
  );
}

function SortIcon({
  columnKey,
  activeKey,
  direction,
}: {
  columnKey: ProfileSortKey;
  activeKey: ProfileSortKey;
  direction: SortDirection;
}) {
  if (columnKey !== activeKey) {
    return <ArrowUpDown className="h-3 w-3 opacity-45" aria-hidden="true" />;
  }
  return direction === "asc" ? (
    <ArrowUp className="h-3 w-3 text-[var(--vl-brand-crimson-text)]" aria-hidden="true" />
  ) : (
    <ArrowDown className="h-3 w-3 text-[var(--vl-brand-crimson-text)]" aria-hidden="true" />
  );
}

export function ProfileTable({
  rows,
  totalRowsCount,
  players,
  counts,
  filter,
  sortKey,
  sortDir,
  selectedProfileKey,
  onChangeFilter,
  onChangeSort,
  onSelectProfile,
  onOpenInLab,
}: ProfileTableProps) {
  const filterOptions: ReadonlyArray<{ id: ProfileFilterMode; label: string; count: number }> = [
    { id: "all", label: "All Profiles", count: counts.all },
    { id: "nash", label: "Pure NE Only", count: counts.nash },
    { id: "strict", label: "Strict NE", count: counts.strict },
    { id: "weak", label: "Weak NE", count: counts.weak },
    { id: "non_eq", label: "Non-Equilibria", count: counts.nonEq },
  ];

  const sortSelectOptions = [
    { value: "profile", label: "Profile tuple" },
    { value: "social_cost", label: "Expected social cost" },
    { value: "eq_status", label: "Equilibrium status" },
    ...players.map((p, idx) => ({
      value: `player_${idx}` as ProfileSortKey,
      label: `Utility EU(${p})`,
    })),
  ];

  return (
    <Card variant="default" className="min-w-0" data-testid="profile-table-card">
      <CardHeader className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Strategy Profile Payoffs ({totalRowsCount} Profiles)</CardTitle>
            <CardDescription>
              Full discrete game outcome table over{" "}
              <code className="font-mono">{players.join(", ")}</code>. Nash equilibria and best
              responses are sourced directly from backend payoffs and{" "}
              <code className="font-mono">EquilibriumRecord</code>.
            </CardDescription>
          </div>
          <Badge variant="neutral" size="sm">
            Showing {rows.length} of {totalRowsCount}
          </Badge>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div
            role="group"
            aria-label="Filter strategy profiles"
            className="flex flex-wrap items-center gap-1.5"
          >
            {filterOptions.map((opt) => {
              const active = filter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeFilter(opt.id)}
                  data-testid={`profile-filter-${opt.id}`}
                  className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)] ${
                    active
                      ? "border-[var(--vl-brand-crimson)] bg-[var(--vl-brand-crimson)] text-[var(--vl-ink-inverse)]"
                      : "border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] text-[var(--vl-ink-primary)] hover:border-[var(--vl-brand-crimson)]"
                  }`}
                >
                  {opt.label} ({opt.count})
                </button>
              );
            })}
          </div>

          <div className="w-full sm:w-56">
            <Select
              label="Sort profiles by"
              aria-label="Sort strategy profiles"
              value={sortKey}
              options={sortSelectOptions}
              onChange={(e) => onChangeSort(e.target.value as ProfileSortKey)}
              data-testid="profile-sort-select"
            />
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {rows.length === 0 ? (
          <EmptyState
            title="No profiles match this filter"
            description="Adjust the equilibrium filter above to inspect other evaluated strategy profiles."
            action={
              <Button variant="secondary" size="sm" onClick={() => onChangeFilter("all")}>
                Show all {totalRowsCount} profiles
              </Button>
            }
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block">
              <Table caption="Evaluated strategy profiles, hospital expected utilities, social cost, and equilibrium status" containerClassName="relative" className="text-xs">
                <TableHead>
                  <TableRow>
                    <TableHeaderCell className="px-2 py-2">
                      <button
                        type="button"
                        onClick={() => onChangeSort("profile")}
                        className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--vl-ink-primary)]"
                      >
                        <span>Profile</span>
                        <SortIcon columnKey="profile" activeKey={sortKey} direction={sortDir} />
                      </button>
                    </TableHeaderCell>

                    {players.map((player, idx) => {
                      const colKey = `player_${idx}` as ProfileSortKey;
                      return (
                        <TableHeaderCell key={player} align="right" className="px-2 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => onChangeSort(colKey)}
                            className="inline-flex cursor-pointer items-center justify-end gap-1 hover:text-[var(--vl-ink-primary)]"
                          >
                            <span>{player}</span>
                            <SortIcon columnKey={colKey} activeKey={sortKey} direction={sortDir} />
                          </button>
                        </TableHeaderCell>
                      );
                    })}

                    <TableHeaderCell align="right" className="px-2 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => onChangeSort("social_cost")}
                        data-testid="sort-social-cost-btn"
                        className="inline-flex cursor-pointer items-center justify-end gap-1 hover:text-[var(--vl-ink-primary)]"
                      >
                        <span>Cost S̄</span>
                        <SortIcon columnKey="social_cost" activeKey={sortKey} direction={sortDir} />
                      </button>
                    </TableHeaderCell>

                    <TableHeaderCell className="px-2 py-2">
                      <button
                        type="button"
                        onClick={() => onChangeSort("eq_status")}
                        className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--vl-ink-primary)]"
                      >
                        <span>Status</span>
                        <SortIcon columnKey="eq_status" activeKey={sortKey} direction={sortDir} />
                      </button>
                    </TableHeaderCell>

                    <TableHeaderCell align="right" className="px-2 py-2 text-right">
                      Action
                    </TableHeaderCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {rows.map((row) => {
                    const rowKey = normalizeNumericKey(row.profile);
                    const isSelected = selectedProfileKey === rowKey;
                    const bgClass = isSelected
                      ? "bg-[var(--vl-bg-accent)] ring-1 ring-inset ring-[var(--vl-brand-crimson)]"
                      : row.isNashEquilibrium
                        ? "bg-[var(--vl-bg-accent-subtle)]"
                        : undefined;

                    return (
                      <TableRow
                        key={rowKey}
                        data-testid={`profile-row-${rowKey}`}
                        data-nash={row.isNashEquilibrium ? "true" : "false"}
                        data-strict={row.isStrictEquilibrium ? "true" : "false"}
                        className={bgClass}
                      >
                        <TableCell className="px-2 py-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onSelectProfile(row)}
                            aria-pressed={isSelected}
                            className="cursor-pointer bg-transparent font-mono text-xs font-semibold text-[var(--vl-ink-primary)] hover:text-[var(--vl-brand-crimson-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)] rounded-[var(--vl-radius-sm)]"
                          >
                            {row.tupleLabel}
                          </button>
                        </TableCell>

                        {players.map((player, idx) => {
                          const br = row.playerBestResponses[idx];
                          const strat = formatStrategyLevel(row.profile[idx] ?? 0);
                          const payoff = formatPayoffValue(row.payoffs[player], 2);

                          return (
                            <TableCell
                              key={player}
                              align="right"
                              className="px-2 py-1.5 text-right font-mono text-xs tabular-nums whitespace-nowrap"
                            >
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <span className="text-[var(--vl-ink-secondary)]">a={strat}</span>
                                <span className="font-semibold text-[var(--vl-ink-primary)]">
                                  {payoff}
                                </span>
                                {br && (
                                  <Tooltip
                                    content={
                                      br.isBestResponse
                                        ? `${player} plays a best response here (${br.isStrictlyBestResponse ? "strictly best" : "tied best"}).`
                                        : `${player} can improve by deviating to ${br.profitableAlternatives.map((d) => `a=${formatStrategyLevel(d.strategy)} (+${formatPayoffValue(d.delta, 2)})`).join(", ")}.`
                                    }
                                  >
                                    <span
                                      aria-label={
                                        br.isBestResponse
                                          ? `${player} best response`
                                          : `${player} has profitable deviation`
                                      }
                                      className={`inline-flex items-center rounded px-1 py-0.5 text-[10px] font-semibold ${
                                        br.isBestResponse
                                          ? "bg-[var(--vl-success-bg)] text-[var(--vl-success-fg)]"
                                          : "bg-[var(--vl-neutral-bg)] text-[var(--vl-neutral-fg)]"
                                      }`}
                                    >
                                      {br.isBestResponse ? (
                                        <>
                                          <Check className="mr-0.5 h-2.5 w-2.5" aria-hidden="true" />
                                          BR
                                        </>
                                      ) : (
                                        `Δ→${formatStrategyLevel(br.profitableAlternatives[0]?.strategy ?? br.currentStrategy)}`
                                      )}
                                    </span>
                                  </Tooltip>
                                )}
                              </div>
                            </TableCell>
                          );
                        })}

                        <TableCell align="right" className="px-2 py-1.5 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                          {formatPayoffValue(row.expectedSocialCost, 2)}
                        </TableCell>

                        <TableCell className="px-2 py-1.5">
                          <StatusBadges row={row} />
                        </TableCell>

                        <TableCell align="right" className="px-2 py-1.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              type="button"
                              variant={isSelected ? "primary" : "ghost"}
                              size="sm"
                              onClick={() => onSelectProfile(row)}
                            >
                              {isSelected ? "Selected" : "Inspect"}
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => onOpenInLab(row)}
                              title={`Open ${row.tupleLabel} in Scenario Lab`}
                            >
                              Lab
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Mobile compact profile cards (< 768px) */}
            <div className="flex flex-col gap-2.5 md:hidden" data-testid="mobile-profile-cards">
              {rows.map((row) => {
                const rowKey = normalizeNumericKey(row.profile);
                const isSelected = selectedProfileKey === rowKey;
                return (
                  <div
                    key={rowKey}
                    className={`rounded-[var(--vl-radius-md)] border p-3 transition-colors ${
                      isSelected
                        ? "border-[var(--vl-brand-crimson)] bg-[var(--vl-bg-accent)]"
                        : row.isNashEquilibrium
                          ? "border-[var(--vl-brand-crimson)]/40 bg-[var(--vl-bg-accent-subtle)]"
                          : "border-[var(--vl-border)] bg-[var(--vl-bg-surface)]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectProfile(row)}
                        className="cursor-pointer bg-transparent font-mono text-sm font-semibold text-[var(--vl-ink-primary)]"
                      >
                        {row.tupleLabel}
                      </button>
                      <span className="font-mono text-xs font-semibold text-[var(--vl-ink-primary)]">
                        S̄ = {formatPayoffValue(row.expectedSocialCost, 2)}
                      </span>
                    </div>

                    <div className="mt-2">
                      <StatusBadges row={row} />
                    </div>

                    <div className="mt-2.5 grid grid-cols-1 gap-1 border-t border-[var(--vl-divider)] pt-2 text-xs font-mono">
                      {players.map((player, idx) => {
                        const br = row.playerBestResponses[idx];
                        return (
                          <div key={player} className="flex items-center justify-between">
                            <span>
                              {player} (a={formatStrategyLevel(row.profile[idx] ?? 0)})
                            </span>
                            <span className="flex items-center gap-1.5">
                              <span>{formatPayoffValue(row.payoffs[player], 2)}</span>
                              {br && (
                                <Badge variant={br.isBestResponse ? "success" : "neutral"} size="sm">
                                  {br.isBestResponse
                                    ? "BR"
                                    : `Δ→${formatStrategyLevel(br.profitableAlternatives[0]?.strategy ?? br.currentStrategy)}`}
                                </Badge>
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-2.5 flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        variant={isSelected ? "primary" : "secondary"}
                        size="sm"
                        onClick={() => onSelectProfile(row)}
                      >
                        {isSelected ? "Selected" : "Inspect"}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        leftIcon={<Sparkles className="h-3 w-3" aria-hidden="true" />}
                        onClick={() => onOpenInLab(row)}
                      >
                        Open in Lab
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
