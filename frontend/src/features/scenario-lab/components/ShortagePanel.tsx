import type { ClearRequest, ClearResponse } from "@/api/types";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/design/primitives";
import {
  buildHospitalGroupBreakdown,
  formatBloodGroupDisplay,
  formatNumber,
  summarizeHospitalsFromClearResponse,
} from "../utils/scenarioPresentation";

export interface ShortagePanelProps {
  request: ClearRequest;
  response: ClearResponse;
  selectedHospitalId: string | null;
  onSelectHospital: (hospitalId: string) => void;
}

export function ShortagePanel({
  request,
  response,
  selectedHospitalId,
  onSelectHospital,
}: ShortagePanelProps) {
  const summaries = summarizeHospitalsFromClearResponse(request, response);
  const activeHospitalId =
    summaries.find((h) => h.hospitalId === selectedHospitalId)?.hospitalId ??
    summaries[0]?.hospitalId ??
    "";
  const activeSummary = summaries.find((h) => h.hospitalId === activeHospitalId);

  const activeRows = activeHospitalId
    ? buildHospitalGroupBreakdown(request, response, activeHospitalId).filter(
        (row) =>
          row.inventory > 0 ||
          row.demand > 0 ||
          row.reserve > 0 ||
          row.localFirst > 0 ||
          row.localSubsIn > 0 ||
          row.transfersIn > 0 ||
          row.transfersOut > 0 ||
          row.unmet > 0 ||
          row.leftover > 0,
      )
    : [];

  return (
    <Card variant="default" className="min-w-0">
      <CardHeader>
        <CardTitle>Hospital Allocation &amp; Shortage Breakdown</CardTitle>
        <CardDescription>
          Separates exact local matches, ABO/Rh substitutions, inter-hospital transfers,
          export/inflow caps, and unmet shortages per hospital.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {/* Hospital summary comparison table */}
        <Table caption="Per-hospital allocation summary" containerClassName="relative" className="text-xs">
          <TableHead>
            <TableRow>
              <TableHeaderCell className="px-2.5 py-2">Hospital</TableHeaderCell>
              <TableHeaderCell align="right" className="px-2 py-2 text-right">
                a_i
              </TableHeaderCell>
              <TableHeaderCell align="right" className="px-2 py-2 text-right">
                Exact
              </TableHeaderCell>
              <TableHeaderCell align="right" className="px-2 py-2 text-right">
                Sub
              </TableHeaderCell>
              <TableHeaderCell align="right" className="px-2 py-2 text-right">
                Recv / Sent
              </TableHeaderCell>
              <TableHeaderCell align="right" className="px-2 py-2 text-right">
                Exp Cap
              </TableHeaderCell>
              <TableHeaderCell align="right" className="px-2 py-2 text-right">
                Unmet
              </TableHeaderCell>
              <TableHeaderCell align="right" className="px-2.5 py-2 text-right">
                Left
              </TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {summaries.map((h) => {
              const isSelected = h.hospitalId === activeHospitalId;
              return (
                <TableRow
                  key={h.hospitalId}
                  className={isSelected ? "bg-[var(--vl-bg-accent-subtle)]" : undefined}
                  data-testid={`hospital-summary-row-${h.hospitalId}`}
                >
                  <TableCell className="px-2.5 py-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSelectHospital(h.hospitalId)}
                      className="cursor-pointer bg-transparent text-left font-medium text-[var(--vl-ink-primary)] hover:text-[var(--vl-brand-crimson-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)] rounded-[var(--vl-radius-sm)]"
                    >
                      <span className="font-mono font-semibold">{h.hospitalId}</span> ·{" "}
                      {h.hospitalName}
                    </button>
                  </TableCell>
                  <TableCell align="right" className="px-2 py-2 text-right font-mono tabular-nums">
                    {h.sharingLevel}
                  </TableCell>
                  <TableCell align="right" className="px-2 py-2 text-right font-mono tabular-nums">
                    {h.localFirstUnits}
                  </TableCell>
                  <TableCell align="right" className="px-2 py-2 text-right font-mono tabular-nums">
                    {h.localSubUnits}
                  </TableCell>
                  <TableCell align="right" className="px-2 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                    +{h.incomingTransferUnits} / −{h.outgoingTransferUnits}
                  </TableCell>
                  <TableCell align="right" className="px-2 py-2 text-right font-mono tabular-nums">
                    {h.exportCapUnits}
                  </TableCell>
                  <TableCell
                    align="right"
                    className="px-2 py-2 text-right font-mono tabular-nums"
                    data-testid={`hospital-unmet-${h.hospitalId}`}
                  >
                    <Badge variant={h.unmetUnits > 0 ? "danger" : "success"} size="sm">
                      {h.unmetUnits}
                    </Badge>
                  </TableCell>
                  <TableCell align="right" className="px-2.5 py-2 text-right font-mono tabular-nums">
                    {h.leftoverUnits}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        {/* Selected hospital blood-group drilldown */}
        {activeSummary && (
          <div className="flex flex-col gap-2.5 rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)]/50 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-[var(--vl-ink-primary)]">
                  {activeSummary.hospitalName} ({activeSummary.hospitalId}) Group Detail
                </h3>
                <span className="inline-flex max-w-full items-center rounded-[var(--vl-radius-sm)] border border-[var(--vl-neutral-border)] bg-[var(--vl-neutral-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--vl-neutral-fg)]">
                  Cost attribution: transport {formatNumber(activeSummary.attributionTransportCost)} ·
                  sub {formatNumber(activeSummary.attributionSubstitutionCost)}
                </span>
              </div>
              {activeSummary.inflowCapUnits !== null && (
                <Badge variant="info" size="sm">
                  {response.mechanism} inflow cap total: {activeSummary.inflowCapUnits}u
                </Badge>
              )}
            </div>

            {activeRows.length === 0 ? (
              <p className="text-xs text-[var(--vl-ink-secondary)]">
                All eight blood groups have zero stock, reserve, and demand at {activeSummary.hospitalId}.
              </p>
            ) : (
              <Table caption={`${activeSummary.hospitalName} allocation by blood group`} containerClassName="relative">
                <TableHead>
                  <TableRow>
                    <TableHeaderCell className="px-2.5 py-2">Group</TableHeaderCell>
                    <TableHeaderCell align="right" className="px-2 py-2 text-right">
                      Stock
                    </TableHeaderCell>
                    <TableHeaderCell align="right" className="px-2 py-2 text-right">
                      Demand
                    </TableHeaderCell>
                    <TableHeaderCell align="right" className="px-2 py-2 text-right">
                      Reserve
                    </TableHeaderCell>
                    <TableHeaderCell align="right" className="px-2 py-2 text-right">
                      Local Exact
                    </TableHeaderCell>
                    <TableHeaderCell align="right" className="px-2 py-2 text-right">
                      Local Sub
                    </TableHeaderCell>
                    <TableHeaderCell align="right" className="px-2 py-2 text-right">
                      Xfer In
                    </TableHeaderCell>
                    <TableHeaderCell align="right" className="px-2 py-2 text-right">
                      Xfer Out
                    </TableHeaderCell>
                    <TableHeaderCell align="right" className="px-2 py-2 text-right">
                      Unmet
                    </TableHeaderCell>
                    <TableHeaderCell align="right" className="px-2.5 py-2 text-right">
                      Leftover
                    </TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {activeRows.map((row) => (
                    <TableRow key={row.bloodGroup}>
                      <TableCell className="px-2.5 py-1.5 font-mono font-semibold tabular-nums">
                        {formatBloodGroupDisplay(row.bloodGroup)}
                      </TableCell>
                      <TableCell align="right" className="px-2 py-1.5 text-right font-mono tabular-nums">
                        {row.inventory}
                      </TableCell>
                      <TableCell align="right" className="px-2 py-1.5 text-right font-mono tabular-nums">
                        {row.demand}
                      </TableCell>
                      <TableCell align="right" className="px-2 py-1.5 text-right font-mono tabular-nums">
                        {row.reserve}
                      </TableCell>
                      <TableCell align="right" className="px-2 py-1.5 text-right font-mono tabular-nums">
                        {row.localFirst}
                      </TableCell>
                      <TableCell align="right" className="px-2 py-1.5 text-right font-mono tabular-nums">
                        {row.localSubsIn}
                      </TableCell>
                      <TableCell align="right" className="px-2 py-1.5 text-right font-mono tabular-nums">
                        {row.transfersIn}
                      </TableCell>
                      <TableCell align="right" className="px-2 py-1.5 text-right font-mono tabular-nums">
                        {row.transfersOut}
                      </TableCell>
                      <TableCell align="right" className="px-2 py-1.5 text-right font-mono tabular-nums">
                        {row.unmet > 0 ? (
                          <span className="font-semibold text-[var(--vl-danger-fg)]">
                            {row.unmet}
                          </span>
                        ) : (
                          "0"
                        )}
                      </TableCell>
                      <TableCell align="right" className="px-2.5 py-1.5 text-right font-mono tabular-nums">
                        {row.leftover}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
