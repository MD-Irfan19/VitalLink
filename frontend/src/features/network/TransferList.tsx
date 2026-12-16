import { ArrowRight, ArrowRightLeft } from "lucide-react";

import type { TransferRecord } from "@/api/types";
import {
  Badge,
  Button,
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
import { formatBloodGroupDisplay } from "@/features/scenario-lab/utils/scenarioPresentation";

export interface TransferListProps {
  transfers: readonly TransferRecord[];
  mechanism: string;
  selectedTransferKey: string | null;
  onSelectTransferKey: (transferKey: string | null) => void;
}

export function TransferList({
  transfers,
  mechanism,
  selectedTransferKey,
  onSelectTransferKey,
}: TransferListProps) {
  const visibleTransfers = selectedTransferKey
    ? transfers.filter(
        (t) => `${t.from_hospital}->${t.to_hospital}` === selectedTransferKey,
      )
    : transfers;

  return (
    <Card variant="default" className="min-w-0">
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <ArrowRightLeft className="h-4 w-4 text-[var(--vl-brand-crimson-text)]" aria-hidden="true" />
            <span>Directed Transfer Schedule</span>
          </CardTitle>
          <CardDescription>
            {selectedTransferKey
              ? `Filtered to corridor ${selectedTransferKey.replace("->", " → ")}.`
              : "Exact inter-hospital donor-to-recipient blood shipments from ClearResponse.transfers."}
          </CardDescription>
        </div>
        {selectedTransferKey && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => onSelectTransferKey(null)}
          >
            Show all transfers
          </Button>
        )}
      </CardHeader>

      <CardContent>
        {transfers.length === 0 ? (
          <div
            role="status"
            data-testid="transfer-list-empty"
            className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] px-4 py-3 text-sm text-[var(--vl-ink-secondary)]"
          >
            No inter-hospital transfers under <code className="font-mono">{mechanism}</code> and
            current sharing commitments. Demand was handled locally or remains unmet.
          </div>
        ) : (
          <div data-testid="transfer-list-table">
            <Table caption="Inter-hospital blood unit transfers" containerClassName="relative">
              <TableHead>
                <TableRow>
                  <TableHeaderCell className="px-3 py-2">Corridor</TableHeaderCell>
                  <TableHeaderCell className="px-3 py-2">Donor Group</TableHeaderCell>
                  <TableHeaderCell className="px-3 py-2">Recipient Group</TableHeaderCell>
                  <TableHeaderCell align="right" className="px-3 py-2 text-right">
                    Units
                  </TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {visibleTransfers.map((record) => {
                  const key = `${record.from_hospital}->${record.to_hospital}`;
                  const isMatch = record.donor_group === record.recipient_group;
                  const isHighlighted = selectedTransferKey === key;

                  return (
                    <TableRow
                      key={`${key}-${record.donor_group}-${record.recipient_group}`}
                      className={isHighlighted ? "bg-[var(--vl-bg-accent-subtle)]" : undefined}
                    >
                      <TableCell className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() =>
                            onSelectTransferKey(isHighlighted ? null : key)
                          }
                          className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-xs font-semibold text-[var(--vl-ink-primary)] hover:text-[var(--vl-brand-crimson-text)]"
                        >
                          <span>{record.from_hospital}</span>
                          <ArrowRight className="h-3 w-3 text-[var(--vl-ink-muted)]" aria-hidden="true" />
                          <span>{record.to_hospital}</span>
                        </button>
                      </TableCell>
                      <TableCell className="px-3 py-2 font-mono tabular-nums">
                        {formatBloodGroupDisplay(record.donor_group)}
                      </TableCell>
                      <TableCell className="px-3 py-2 font-mono tabular-nums">
                        <div className="inline-flex items-center gap-1.5">
                          <span>{formatBloodGroupDisplay(record.recipient_group)}</span>
                          {!isMatch && (
                            <Badge variant="warning" size="sm">
                              Sub
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell align="right" className="px-3 py-2 text-right font-mono tabular-nums">
                        <Badge variant="accent" size="sm">
                          {record.units}u
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
