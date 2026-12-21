import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  GitBranch,
  Grid2x2,
  Info,
  Layers,
  Network,
  Scale,
  ShieldAlert,
  SlidersHorizontal,
} from "lucide-react";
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

const APPROACH_LAYERS = [
  {
    id: "compatibility",
    label: "1. Compatibility",
    badge: <Badge variant="accent">Logic</Badge>,
    content: (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[var(--vl-ink-primary)]">
            Predicate Logic over ABO/Rh Antigens
          </h3>
          <p className="text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
            Each PRBC blood group maps to a subset of <code className="font-mono text-xs">{`{A, B, RhD}`}</code>.
            Donor group <code className="font-mono text-xs">g</code> can supply recipient group{" "}
            <code className="font-mono text-xs">r</code> if and only if{" "}
            <code className="font-mono text-xs">Ant(g) ⊆ Ant(r)</code>, deriving all 27 valid pairs
            and ordering substitution penalties by antigen loss.
          </p>
        </div>
        <div className="flex flex-col justify-between rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-4 text-sm">
          <p className="text-[var(--vl-ink-secondary)] leading-relaxed">
            Explore every antigen derivation, the Hasse subset lattice, and automated proofs of
            theorems T1–T7.
          </p>
          <div className="pt-3">
            <Link to="/logic">
              <Button variant="secondary" size="sm" rightIcon={<Grid2x2 className="h-3.5 w-3.5" aria-hidden="true" />}>
                Open Logic Explorer
              </Button>
            </Link>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "optimization",
    label: "2. Optimization",
    badge: <Badge variant="info">Flow Clearing</Badge>,
    content: (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[var(--vl-ink-primary)]">
            Local-First Allocation &amp; Min-Cost Flow
          </h3>
          <p className="text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
            Once synthetic demand is realized, hospitals fulfill identical-group own demand first.
            Residual stock above protected reserves enters a network min-cost flow that prioritizes
            eliminating shortages before minimizing transport and substitution penalties.
          </p>
        </div>
        <div className="flex flex-col justify-between rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-4 text-sm">
          <p className="text-[var(--vl-ink-secondary)] leading-relaxed">
            Adjust hospital inventories, reserves, and commitments live to inspect clearing flows and
            cost attribution.
          </p>
          <div className="pt-3">
            <Link to="/lab">
              <Button variant="secondary" size="sm" rightIcon={<SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />}>
                Open Scenario Lab
              </Button>
            </Link>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "game-theory",
    label: "3. Game Theory",
    badge: <Badge variant="warning">Nash &amp; Repeated</Badge>,
    content: (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[var(--vl-ink-primary)]">
            Ex-Ante Commitments, Free-Riding &amp; Reciprocity
          </h3>
          <p className="text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
            Hospitals choose commitments <code className="font-mono text-xs">{`{0, 0.5, 1}`}</code> before
            demand realizes, weighing today&apos;s costs against tomorrow&apos;s future exposure{" "}
            <code className="font-mono text-xs">F_i(L_i)</code>. VitalLink enumerates strict and weak
            pure Nash equilibria under Open Access (M1) and Reciprocity (M2).
          </p>
        </div>
        <div className="flex flex-col justify-between rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-4 text-sm">
          <p className="text-[var(--vl-ink-secondary)] leading-relaxed">
            Inspect all 27 three-hospital strategy profiles, best-response deviations, and Price of
            Anarchy / Stability.
          </p>
          <div className="pt-3">
            <Link to="/game">
              <Button variant="secondary" size="sm" rightIcon={<GitBranch className="h-3.5 w-3.5" aria-hidden="true" />}>
                Open Game Explorer
              </Button>
            </Link>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "simulation",
    label: "4. Simulation",
    badge: <Badge variant="success">Experiments E1–E7</Badge>,
    content: (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[var(--vl-ink-primary)]">
            Monte Carlo Evaluation &amp; Published Artifacts
          </h3>
          <p className="text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
            Reproducible common-random-number (CRN) experiments compare no-sharing (M0), strategic
            mechanisms (M1, M2), centralized pooling (M3-pool), and social optimum (M3-opt) across
            Poisson surge draws and sensitivity sweeps.
          </p>
        </div>
        <div className="flex flex-col justify-between rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-4 text-sm">
          <p className="text-[var(--vl-ink-secondary)] leading-relaxed">
            Explore verified offline Parquet/JSON bundles including confidence intervals and E7
            parameter heatmaps.
          </p>
          <div className="pt-3">
            <Link to="/results">
              <Button variant="secondary" size="sm" rightIcon={<BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />}>
                Open Results Explorer
              </Button>
            </Link>
          </div>
        </div>
      </div>
    ),
  },
];

export function OverviewPage() {
  const { query: healthQuery, isPotentiallyWaking } = useBackendHealthQuery();
  const workspaces = APP_ROUTES.filter((r) => r.id !== "overview");

  return (
    <div className="space-y-8">
      {/* Stage A Hero: Story & Conceptual Three-Hospital Network */}
      <Card variant="elevated" className="overflow-hidden">
        <div className="grid lg:grid-cols-[minmax(0,1.3fr)_minmax(340px,1fr)] lg:items-stretch">
          <header className="flex flex-col justify-between gap-6 p-6 sm:p-8">
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--vl-brand-crimson-text)]">
                  VitalLink Research Platform
                </span>
                <Badge variant="neutral">Academic Prototype</Badge>
                <Badge variant="warning">Synthetic Data Only</Badge>
              </div>
              <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[var(--vl-ink-primary)] sm:text-[2.05rem] sm:leading-[1.16]">
                When hospitals share blood inventory, cooperation becomes an optimization problem.
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[var(--vl-ink-secondary)] sm:text-[0.95rem]">
                Hospitals manage blood stock independently under uncertain demand. Shortages can hit
                one facility even while another holds compatible surplus—yet offering units today
                increases a donor hospital&apos;s own future shortage exposure. VitalLink couples
                ABO/Rh compatibility logic, min-cost flow clearing, and game-theoretic analysis to
                test when strategic sharing works.
              </p>
            </div>

            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <Link to="/methodology">
                  <Button
                    variant="primary"
                    size="lg"
                    rightIcon={<BookOpen className="h-4 w-4" aria-hidden="true" />}
                  >
                    Explore the Model
                  </Button>
                </Link>
                <Link to="/lab">
                  <Button
                    variant="secondary"
                    size="lg"
                    rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
                  >
                    Open the Scenario Lab
                  </Button>
                </Link>
              </div>
              <p className="text-xs text-[var(--vl-ink-muted)]">
                Academic optimization and game-theory prototype built strictly on synthetic PRBC
                data; not a clinical transfusion or hospital management system.
              </p>
            </div>
          </header>

          <div className="flex items-center border-t border-[var(--vl-divider)] bg-[var(--vl-bg-subtle)]/55 p-4 sm:p-5 lg:border-l lg:border-t-0">
            <RbcHeroAnimation />
          </div>
        </div>
      </Card>

      {/* Storytelling Sections 1–3: Problem, Opportunity, Challenge */}
      <section aria-labelledby="story-tension-heading" className="space-y-4">
        <SectionHeader
          title={
            <span id="story-tension-heading">
              The Core Conflict: Compatibility, Uncertainty, and Incentives
            </span>
          }
          description="What makes inter-hospital inventory sharing harder than simply shipping surplus?"
        />

        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--vl-radius-sm)] bg-[var(--vl-bg-subtle)] text-[var(--vl-ink-primary)]">
                  <Layers className="h-4 w-4" aria-hidden="true" />
                </span>
                <Badge variant="neutral">1 · The Problem</Badge>
              </div>
              <CardTitle>Independent Stock &amp; Uncertain Demand</CardTitle>
              <CardDescription>
                Each hospital holds its own eight-group blood inventory and protected reserves.
                Tomorrow&apos;s demand spikes arrive randomly, leaving local deficits and surpluses
                unevenly distributed across the region.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--vl-radius-sm)] bg-[var(--vl-bg-subtle)] text-[var(--vl-ink-primary)]">
                  <Network className="h-4 w-4" aria-hidden="true" />
                </span>
                <Badge variant="neutral">2 · The Opportunity</Badge>
              </div>
              <CardTitle>Compatible Surplus Can Bridge Deficits</CardTitle>
              <CardDescription>
                Through directional ABO/Rh compatibility, compatible units at a surplus hospital can
                satisfy shortage elsewhere once local exact-match demand is met and reserve rules
                are respected.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--vl-radius-sm)] bg-[var(--vl-bg-subtle)] text-[var(--vl-ink-primary)]">
                  <Scale className="h-4 w-4" aria-hidden="true" />
                </span>
                <Badge variant="neutral">3 · The Challenge</Badge>
              </div>
              <CardTitle>Costs, Penalties &amp; Strategic Free-Riding</CardTitle>
              <CardDescription>
                Transfers incur transport cost and substitution penalties, and donating today raises
                future shortage exposure. Under open access, hospitals face a temptation to keep
                their own stock while relying on neighbors.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>

      {/* Storytelling Section 4: The Approach */}
      <section aria-labelledby="approach-heading" className="space-y-4">
        <SectionHeader
          title={
            <span id="approach-heading">
              4 · The Approach: Compatibility → Optimization → Game Theory → Simulation
            </span>
          }
          description="Hospitals choose commitment strategies; the backend optimizer clears feasible transfers; game theory evaluates equilibrium efficiency."
        />

        <Card variant="elevated">
          <CardContent className="pt-5">
            <Tabs ariaLabel="VitalLink analytical pipeline" items={APPROACH_LAYERS} />
          </CardContent>
        </Card>
      </section>

      {/* Storytelling Section 5: The Evidence */}
      <section aria-labelledby="evidence-heading" className="space-y-4">
        <SectionHeader
          title={<span id="evidence-heading">5 · The Evidence: Reproducible Synthetic Benchmarks</span>}
          description="Inspect archived offline experiment bundles without recomputing in the browser."
        />

        <Card variant="default">
          <CardContent className="flex flex-col gap-4 pt-5 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="accent">Experiments E1–E7</Badge>
                <Badge variant="neutral">Static Archive Ready</Badge>
              </div>
              <p className="max-w-2xl text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
                Explore verified Parquet/JSON outputs comparing no-sharing (M0), open access (M1),
                reciprocity (M2), and centralized benchmarks (M3-pool / M3-opt), including Price of
                Anarchy, Price of Stability, sensitivity heatmaps, and Model 4 Grim Trigger tests.
              </p>
            </div>
            <Link to="/results" className="shrink-0">
              <Button
                variant="secondary"
                rightIcon={<BarChart3 className="h-4 w-4" aria-hidden="true" />}
              >
                Inspect Published Results
              </Button>
            </Link>
          </CardContent>
        </Card>
      </section>

      <Divider label="Exploration Path & Service Status" />

      {/* Storytelling Section 6: Exploration Path across all workspaces */}
      <section aria-labelledby="exploration-heading" className="space-y-4">
        <SectionHeader
          title={<span id="exploration-heading">6 · Exploration Path Across VitalLink</span>}
          description="Every route corresponds directly to a verified layer in vitallink_core and works cleanly online or in its documented offline state."
        />

        <Table caption="VitalLink analytical workspaces and data integration paths">
          <TableHead>
            <TableRow>
              <TableHeaderCell>Workspace</TableHeaderCell>
              <TableHeaderCell>Model Focus</TableHeaderCell>
              <TableHeaderCell>Data &amp; Offline Path</TableHeaderCell>
              <TableHeaderCell>API Contract</TableHeaderCell>
              <TableHeaderCell className="text-right">Action</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {workspaces.map((mod) => (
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

      {/* Live API status card — communicates cold-start uncertainty honestly */}
      <section aria-labelledby="api-status-heading" className="space-y-3">
        <SectionHeader
          title={<span id="api-status-heading">Backend Service Status</span>}
          description="Interactive clearing and game solvers call FastAPI over vitallink_core; Methodology and static archives remain usable offline."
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
                    Health probe succeeded. Interactive solver endpoints execute live against{" "}
                    <code className="font-mono text-xs">vitallink_core</code>.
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
            message={`${formatErrorDetail(healthQuery.error?.detail ?? healthQuery.error?.message ?? null)} Methodology, canonical Logic Explorer reference data, and the static Results archive remain available without a live backend connection.`}
            onRetry={() => void healthQuery.refetch()}
            retryLabel="Retry health check"
          />
        )}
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
              Clinical Boundary &amp; Synthetic Data Qualification
            </div>
            <p className="text-[var(--vl-ink-secondary)] leading-relaxed">
              VitalLink is an academic prototype using synthetic PRBC inventory and demand data
              under a simplified ABO/Rh compatibility model. It is not a clinical decision-support
              system and does not authorize transfusions. Real transfusion decisions require
              blood-bank verification, antibody screening, and crossmatching.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
