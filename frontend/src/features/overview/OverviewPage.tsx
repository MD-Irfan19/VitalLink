import { ArrowRight, CheckCircle2, Info, Layers, Network, Scale, ShieldAlert } from "lucide-react";
import { Link } from "react-router";

import { formatErrorDetail } from "@/api/client";
import { MAX_SAFE_GET_RETRIES, useBackendHealthQuery } from "@/api/queries";
import { APP_ROUTES } from "@/app/routes";
import {
  BackendWakingState,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Divider,
  ErrorState,
  LoadingIndicator,
  SectionHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tabs,
  Tooltip,
} from "@/design/primitives";
import { RbcHeroAnimation } from "./components/RbcHeroAnimation";

const MATHEMATICAL_PILLARS = [
  {
    id: "logic",
    label: "1. Predicate Logic",
    badge: <Badge variant="accent">Model 1</Badge>,
    content: (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-[var(--vl-ink-primary)]">
            Antigen-Subset Compatibility Derivation
          </h4>
          <p className="text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
            Each of the eight PRBC blood groups is represented formally as a finite subset of
            antigens <code className="font-mono text-xs">{"{A, B, RhD}"}</code>. Donor group{" "}
            <code className="font-mono text-xs">g</code> is compatible with recipient{" "}
            <code className="font-mono text-xs">r</code> if and only if{" "}
            <code className="font-mono text-xs">Ant(g) ⊆ Ant(r)</code>.
          </p>
          <p className="text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
            Substitution penalties scale with additional recipient antigens to discourage
            unnecessary allocation of flexible universal donor stock when exact matches exist.
          </p>
        </div>
        <div className="rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-4 text-sm space-y-2">
          <div className="font-semibold text-[var(--vl-ink-primary)]">
            Interactive Inspection (Phase 8B)
          </div>
          <p className="text-[var(--vl-ink-secondary)] leading-relaxed">
            The Logic Explorer will render the derived compatibility matrix from{" "}
            <code className="font-mono text-xs">GET /api/compat</code>, antigen-set derivation
            traces, Hasse partial-order structure, and formal theorem verifications.
          </p>
        </div>
      </div>
    ),
  },
  {
    id: "optimization",
    label: "2. Min-Cost Flow Clearing",
    badge: <Badge variant="info">Model 2</Badge>,
    content: (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-[var(--vl-ink-primary)]">
            Local-First Matching &amp; Constrained Network Clearing
          </h4>
          <p className="text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
            After synthetic demand reveals, hospitals satisfy identical-group local demand
            first. Remaining surplus above protected reserves enters a min-cost flow network
            bounded by hospital export commitments and mechanism access rules{" "}
            <code className="font-mono text-xs">M0–M3</code>.
          </p>
          <p className="text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
            All optimizations execute strictly on the Python backend using integer-scaled
            OR-Tools min-cost flow cross-checked against an independent MILP oracle.
          </p>
        </div>
        <div className="rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-4 text-sm space-y-2">
          <div className="font-semibold text-[var(--vl-ink-primary)]">
            Live Single-Scenario Clearing (Phase 8C)
          </div>
          <p className="text-[var(--vl-ink-secondary)] leading-relaxed">
            The Scenario Lab will invoke <code className="font-mono text-xs">POST /api/clear</code>{" "}
            and <code className="font-mono text-xs">POST /api/scenarios/generate</code> to display
            inter-hospital transfers, unmet demand, and hospital cost attribution.
          </p>
        </div>
      </div>
    ),
  },
  {
    id: "games",
    label: "3. Strategic & Repeated Games",
    badge: <Badge variant="warning">Models 3–5</Badge>,
    content: (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-[var(--vl-ink-primary)]">
            Free-Riding Tension, Nash Equilibria &amp; Cooperation Thresholds
          </h4>
          <p className="text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
            Before demand is known, each hospital chooses how much surplus above reserve to commit
            (<code className="font-mono text-xs">{"{0, 0.5, 1}"}</code>). Giving away stock today
            raises next-period future exposure{" "}
            <code className="font-mono text-xs">F_i</code>, creating a potential social dilemma
            between local protection and network efficiency.
          </p>
          <p className="text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
            VitalLink measures equilibria, Price of Anarchy, Price of Stability, and Grim Trigger
            discount thresholds needed to sustain voluntary cooperation.
          </p>
        </div>
        <div className="rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-4 text-sm space-y-2">
          <div className="font-semibold text-[var(--vl-ink-primary)]">
            Equilibria &amp; Offline Experiments (Phases 8D–8E)
          </div>
          <p className="text-[var(--vl-ink-secondary)] leading-relaxed">
            Game Explorer and Results will consume{" "}
            <code className="font-mono text-xs">POST /api/game/solve</code>,{" "}
            <code className="font-mono text-xs">POST /api/repeated</code>, and published Monte
            Carlo experiment bundles.
          </p>
        </div>
      </div>
    ),
  },
];

export function OverviewPage() {
  const { query: healthQuery, isPotentiallyWaking } = useBackendHealthQuery();
  const plannedModules = APP_ROUTES.filter((r) => r.id !== "overview");

  return (
    <div className="space-y-8">
      {/* Structured Clinical & Biological Overview Hero */}
      <Card variant="elevated" className="overflow-hidden">
        <div className="grid lg:grid-cols-[minmax(0,1.35fr)_minmax(320px,1fr)] lg:items-stretch">
          <header className="flex flex-col justify-between gap-6 p-6 sm:p-8">
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--vl-brand-crimson-text)]">
                  Phase 8A · Platform Foundation
                </span>
                <Badge variant="neutral">Synthetic Simulation</Badge>
              </div>
              <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[var(--vl-ink-primary)] sm:text-[2rem] sm:leading-[1.18]">
                Strategic Inter-Hospital Blood Inventory Sharing
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[var(--vl-ink-secondary)] sm:text-[0.95rem]">
                VitalLink models how independent hospitals balance protected blood reserves
                against cooperative inter-hospital transfers under ABO/Rh compatibility constraints
                and uncertain demand—combining min-cost flow clearing with strategic game theory.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/lab">
                <Button
                  variant="primary"
                  size="lg"
                  rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
                >
                  Inspect Planned Lab
                </Button>
              </Link>
              <Link to="/methodology">
                <Button variant="secondary" size="lg">
                  Methodology Roadmap
                </Button>
              </Link>
            </div>
          </header>

          <div className="flex items-center border-t border-[var(--vl-divider)] bg-[var(--vl-bg-subtle)]/55 p-4 sm:p-5 lg:border-l lg:border-t-0">
            <RbcHeroAnimation />
          </div>
        </div>
      </Card>

      {/* Live API status card — communicates cold-start uncertainty honestly */}
      <section aria-labelledby="api-status-heading" className="space-y-3">
        <SectionHeader
          title={<span id="api-status-heading">Backend Service Status</span>}
          description="Live interactive routes call the FastAPI mathematical wrapper over vitallink_core; static architecture views stay available independently."
          actions={
            <Tooltip content="Checks GET /health with conservative retries only on transient network or wake delays. Computational POST routes never auto-retry.">
              <span
                tabIndex={0}
                className="inline-flex items-center gap-1.5 rounded-[var(--vl-radius-sm)] px-2 py-1 text-xs font-medium text-[var(--vl-ink-secondary)] hover:text-[var(--vl-ink-primary)]"
              >
                <Info className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry policy</span>
              </span>
            </Tooltip>
          }
        />

        {healthQuery.isSuccess ? (
          <Card variant="default">
            <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--vl-success-fg)]"
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--vl-ink-primary)]">
                      VitalLink API Connected
                    </span>
                    <Badge variant="success" dot>
                      core v{healthQuery.data.core_version}
                    </Badge>
                  </div>
                  <p className="text-sm text-[var(--vl-ink-secondary)]">
                    Health probe succeeded. Interactive solver endpoints will execute live against{" "}
                    <code className="font-mono text-xs">vitallink_core</code> in Phases 8B–8E.
                  </p>
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => void healthQuery.refetch()}>
                Re-check status
              </Button>
            </CardContent>
          </Card>
        ) : isPotentiallyWaking ? (
          <BackendWakingState
            attemptCount={healthQuery.failureCount}
            maxRetries={MAX_SAFE_GET_RETRIES}
            onRetry={() => void healthQuery.refetch()}
          />
        ) : healthQuery.isPending ? (
          <Card variant="default">
            <CardContent className="pt-5">
              <LoadingIndicator label="Checking VitalLink backend availability…" />
            </CardContent>
          </Card>
        ) : (
          <ErrorState
            title="VitalLink API is currently unreachable"
            message={`${formatErrorDetail(healthQuery.error?.detail ?? healthQuery.error?.message ?? null)} Static overview and planned module documentation remain accessible without a live backend connection.`}
            onRetry={() => void healthQuery.refetch()}
            retryLabel="Retry health check"
          />
        )}
      </section>

      {/* Why sharing fails & core pillars */}
      <section aria-labelledby="conflict-heading" className="space-y-4">
        <SectionHeader
          title={
            <span id="conflict-heading">
              Why Inventory Sharing Is Both an Optimization and Game-Theoretic Problem
            </span>
          }
          description="Central optimization shows what transfers are feasible; game theory explains why self-interested hospitals may withhold stock anyway."
        />

        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--vl-radius-sm)] bg-[var(--vl-bg-subtle)] text-[var(--vl-ink-primary)]">
                  <Network className="h-4 w-4" aria-hidden="true" />
                </span>
                <Badge variant="neutral">Medical Constraints</Badge>
              </div>
              <CardTitle>Asymmetric Compatibility</CardTitle>
              <CardDescription>
                Flexible donor units such as O− can serve any group, creating substitution trade-offs
                when preserved versus spent immediately.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--vl-radius-sm)] bg-[var(--vl-bg-subtle)] text-[var(--vl-ink-primary)]">
                  <Layers className="h-4 w-4" aria-hidden="true" />
                </span>
                <Badge variant="neutral">Combinatorial Clearing</Badge>
              </div>
              <CardTitle>Shortage-First Allocation</CardTitle>
              <CardDescription>
                Min-cost flow clears multi-hospital transfers only within ex-ante export commitments
                and mechanism inflow gates.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--vl-radius-sm)] bg-[var(--vl-bg-subtle)] text-[var(--vl-ink-primary)]">
                  <Scale className="h-4 w-4" aria-hidden="true" />
                </span>
                <Badge variant="neutral">Incentive Alignment</Badge>
              </div>
              <CardTitle>Retain vs. Share Dilemma</CardTitle>
              <CardDescription>
                Exported stock reduces a donor hospital&apos;s buffer against tomorrow&apos;s
                uncertain demand, motivating mechanisms like reciprocity and repeated play.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>

        <Card variant="elevated">
          <CardContent className="pt-5">
            <Tabs ariaLabel="Mathematical architecture layers" items={MATHEMATICAL_PILLARS} />
          </CardContent>
        </Card>
      </section>

      <Divider label="Platform Roadmap" />

      {/* Workspace module pathway table */}
      <section aria-labelledby="roadmap-heading" className="space-y-4">
        <SectionHeader
          title={<span id="roadmap-heading">Analytical Workspaces (Phases 8A–8F)</span>}
          description="Only the Overview foundation is active in Phase 8A. All upcoming modules have dedicated routes and server contracts ready."
        />

        <Table caption="VitalLink frontend modules and data integration paths">
          <TableHead>
            <TableRow>
              <TableHeaderCell>Workspace</TableHeaderCell>
              <TableHeaderCell>Stage</TableHeaderCell>
              <TableHeaderCell>Data Path</TableHeaderCell>
              <TableHeaderCell>Backend Contract</TableHeaderCell>
              <TableHeaderCell className="text-right">Action</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {plannedModules.map((mod) => (
              <TableRow key={mod.id}>
                <TableCell className="font-medium text-[var(--vl-ink-primary)]">
                  <div>{mod.label}</div>
                  <div className="mt-0.5 max-w-md text-xs font-normal text-[var(--vl-ink-secondary)]">
                    {mod.description}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="neutral">Phase {mod.stage}</Badge>
                </TableCell>
                <TableCell className="text-xs text-[var(--vl-ink-secondary)]">
                  {mod.dataPath}
                </TableCell>
                <TableCell className="font-mono text-xs text-[var(--vl-ink-secondary)]">
                  {mod.plannedEndpoints}
                </TableCell>
                <TableCell className="text-right">
                  <Link to={mod.path}>
                    <Button variant="ghost" size="sm">
                      Open route
                    </Button>
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      {/* Synthetic & clinical safety boundary */}
      <Card variant="subtle" className="border-[var(--vl-border-strong)]">
        <CardContent className="flex items-start gap-3 pt-5">
          <ShieldAlert
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--vl-brand-crimson-text)]"
            aria-hidden="true"
          />
          <div className="space-y-1 text-sm">
            <div className="font-semibold text-[var(--vl-ink-primary)]">
              Synthetic Simulation Boundary &amp; Server Source of Truth
            </div>
            <p className="text-[var(--vl-ink-secondary)] leading-relaxed">
              VitalLink operates exclusively on synthetic PRBC inventories, reserves, and demand
              scenarios. The browser never computes allocations, Nash equilibria, or experiment
              statistics independently—all quantitative results displayed in Phases 8B–8F come
              directly from verified <code className="font-mono text-xs">vitallink_core</code>{" "}
              API responses or published experiment bundles. This software is not a clinical
              transfusion authorization system.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
