import {
  ArrowRight,
  BarChart3,
  GitBranch,
  Grid2x2,
  ShieldAlert,
  SlidersHorizontal,
} from "lucide-react";
import { Link } from "react-router";

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Divider,
  PageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/design/primitives";
import { GrimTriggerDiagram } from "@/features/repeated-game/components/GrimTriggerDiagram";
import { MathFormula } from "./components/MathFormula";
import {
  LocalFirstFlowDiagram,
  MechanismsComparisonDiagram,
  SystemPipelineDiagram,
} from "./components/MethodologyDiagrams";

const SECTION_LINKS = [
  { href: "#sec-problem", label: "1. Formulation" },
  { href: "#sec-compatibility", label: "2. Compatibility" },
  { href: "#sec-optimization", label: "3. Optimization" },
  { href: "#sec-mechanisms", label: "4. Mechanisms" },
  { href: "#sec-game", label: "5. Strategic Game" },
  { href: "#sec-repeated", label: "6. Repeated Game" },
  { href: "#sec-evaluation", label: "7. Evaluation" },
  { href: "#sec-limitations", label: "8. Limitations" },
] as const;

const BLOOD_GROUPS_TABLE = [
  { group: "O−", antigens: "∅", count: 0, donorsOut: 8 },
  { group: "O+", antigens: "{RhD}", count: 1, donorsOut: 4 },
  { group: "A−", antigens: "{A}", count: 1, donorsOut: 4 },
  { group: "A+", antigens: "{A, RhD}", count: 2, donorsOut: 2 },
  { group: "B−", antigens: "{B}", count: 1, donorsOut: 4 },
  { group: "B+", antigens: "{B, RhD}", count: 2, donorsOut: 2 },
  { group: "AB−", antigens: "{A, B}", count: 2, donorsOut: 2 },
  { group: "AB+", antigens: "{A, B, RhD}", count: 3, donorsOut: 1 },
] as const;

const MODEL_LIMITATIONS = [
  "Synthetic data only: hospital stocks, reserves, distances, and demand scenarios are synthetic research fixtures.",
  "Simplified ABO/Rh compatibility: models only {A, B, RhD} antigen-set inclusion on PRBC units.",
  "No antibody screening or crossmatching: omits minor antigens, Kell/Duffy systems, and lab compatibility tests.",
  "No real hospital inventory integration: operates independently of electronic health records or blood-bank ERPs.",
  "No patient-specific clinical decisions: aggregates group demand rather than patient case urgency or dosing.",
  "No expiry or unit aging model: assumes single-period clearing with one-step future-exposure lookahead.",
  "No platelets or plasma: covers red blood cell (PRBC) substitution rules exclusively.",
  "Simplified demand uncertainty: evaluates finite named scenario sets Ω or independent Poisson draws over Ω.",
  "Pure-strategy equilibrium analysis only: enumerates discrete sharing levels {0, 0.5, 1} without solving mixed Nash equilibria (uses deterministic min-regret fallback if pure NE is absent).",
  "Academic evaluation rather than clinical validation: measures mathematical efficiency and incentive alignment only.",
] as const;

export function MethodologyPage() {
  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        eyebrow="Models 1–5 · Authoritative Mathematical Specification"
        title="Methodology"
        description="Complete formulation connecting ABO/Rh compatibility logic, min-cost flow clearing, non-cooperative Nash analysis, Grim Trigger thresholds, and reproducible Monte Carlo evaluation."
        actions={
          <Badge variant="neutral" size="sm">
            Source: PROJECT_OVERVIEW.md
          </Badge>
        }
      />

      {/* Mandatory Clinical Boundary — positioned immediately above the fold on desktop & mobile */}
      <div
        role="alert"
        data-testid="methodology-clinical-boundary"
        className="rounded-[var(--vl-radius-md)] border border-[var(--vl-warning-border)] bg-[var(--vl-warning-bg)] px-4 py-3 text-[var(--vl-warning-fg)] shadow-[var(--vl-shadow-xs)]"
      >
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-[0.06em]">
              Clinical Boundary &amp; Synthetic Simulation Notice
            </p>
            <p className="text-xs leading-relaxed sm:text-sm">
              VitalLink is an academic prototype using synthetic data and a simplified ABO/Rh
              compatibility model. It is not a clinical decision-support system and does not
              authorize transfusions. Actual transfusion decisions require blood-bank verification,
              antibody screening, and crossmatching.
            </p>
          </div>
        </div>
      </div>

      {/* Section jump navigation */}
      <nav aria-label="Methodology sections" className="flex flex-wrap gap-1.5">
        {SECTION_LINKS.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--vl-ink-secondary)] transition-colors hover:border-[var(--vl-border-strong)] hover:text-[var(--vl-ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)]"
          >
            {item.label}
          </a>
        ))}
      </nav>

      <SystemPipelineDiagram />

      {/* Section 1: Problem Formulation */}
      <section id="sec-problem" aria-labelledby="sec-problem-heading" className="scroll-mt-16">
        <Card variant="default">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle as="h2">
                <span id="sec-problem-heading">1. Problem Formulation</span>
              </CardTitle>
              <Badge variant="neutral" size="sm">PROJECT_OVERVIEW §1 &amp; §6</Badge>
            </div>
            <CardDescription>
              Hospitals choose sharing commitments ex ante under demand uncertainty; the central
              clearing engine solves network flows ex post strictly within compatibility and reserve rules.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
            <p>
              Consider a network of independent hospitals{" "}
              <MathFormula tex="H" label="set of hospitals H" /> (<MathFormula tex="3 \le n \le 5" label="3 to 5 hospitals" />
              ) managing the eight ABO/Rh packed red blood cell (PRBC) groups{" "}
              <MathFormula tex="\mathcal{G}" label="set of 8 blood groups G" />. Each hospital{" "}
              <MathFormula tex="i \in H" label="hospital i in H" /> starts with initial stock{" "}
              <MathFormula tex="I_{ig}" label="initial inventory I_{ig}" /> and a protected reserve{" "}
              <MathFormula tex="M_{ig}" label="protected reserve M_{ig}" /> per blood group{" "}
              <MathFormula tex="g" label="donor group g" />.
            </p>
            <p>
              Demand <MathFormula tex="q^{\omega}_{ir}" label="demand q omega i r" /> arrives across
              a finite scenario ensemble <MathFormula tex="\Omega" label="scenario set Omega" /> with
              probabilities <MathFormula tex="P(\omega)" label="scenario probability P of omega" />.
              Inter-hospital transport incurs per-unit distance cost{" "}
              <MathFormula tex="c_{ij}" label="transport cost c_{ij}" />, and cross-group
              compatibility substitution incurs penalty{" "}
              <MathFormula tex="p_{gr}" label="substitution penalty p_{gr}" />. Whereas clinical
              blood banks verify minor antibodies and perform physical crossmatches for every patient,
              this model isolates structural inventory incentives over deterministic integer PRBC flows.
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Section 2: Blood Compatibility */}
      <section id="sec-compatibility" aria-labelledby="sec-compatibility-heading" className="scroll-mt-16">
        <Card variant="default">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle as="h2">
                <span id="sec-compatibility-heading">2. Predicate Logic for ABO/Rh Compatibility (Model 1)</span>
              </CardTitle>
              <Badge variant="accent" size="sm">vitallink_core/logic/compatibility.py</Badge>
            </div>
            <CardDescription>
              Derived algebraically from subset inclusion over antigen universe{" "}
              <MathFormula tex="U = \{A, B, \mathrm{RhD}\}" label="U equals A, B, RhD" /> rather
              than a handwritten lookup table.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <MathFormula
              display
              label="Compatibility predicate: donor g is compatible with recipient r if and only if for all antigens a, a in Ant(g) implies a in Ant(r), equivalently Ant(g) is a subset of Ant(r)."
              tex="\mathrm{Compat}(g, r) \;\iff\; \forall a\,\big[\, a \in \mathrm{Ant}(g) \Rightarrow a \in \mathrm{Ant}(r) \,\big] \;\iff\; \mathrm{Ant}(g) \subseteq \mathrm{Ant}(r)"
            />

            <p className="text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
              Subset inclusion induces a partial order (reflexive, antisymmetric, transitive) on the
              eight groups. Compatibility is asymmetric: an <MathFormula tex="\mathrm{O}^-" label="O negative" />{" "}
              unit lacks all three surface antigens and can donate to all 8 groups, whereas an{" "}
              <MathFormula tex="\mathrm{AB}^+" label="AB positive" /> donor can donate only to{" "}
              <MathFormula tex="\mathrm{AB}^+" label="AB positive" />. Across the 64 ordered pairs,
              counting supersets yields exactly <strong className="font-mono">27</strong> compatible pairs
              (Theorems T1–T7). When compatible (<MathFormula tex="g \neq r" label="g not equal r" />),
              substitution penalty scales with lost donor flexibility:
            </p>

            <MathFormula
              display
              label="Substitution penalty p_{gr} equals kappa times (n(Ant(r)) minus n(Ant(g))) for compatible non-identical pairs, 0 when g equals r, and undefined if incompatible."
              tex="p_{gr} = \kappa\,\big(n(\mathrm{Ant}(r)) - n(\mathrm{Ant}(g))\big) > 0 \quad (g \ne r,\ \mathrm{Compat}(g,r)), \qquad p_{gg} = 0"
            />

            <div className="overflow-x-auto rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)]">
              <Table caption="Antigen subsets for all eight PRBC groups in Model 1">
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Blood Group</TableHeaderCell>
                    <TableHeaderCell>Antigen Set Ant(g)</TableHeaderCell>
                    <TableHeaderCell align="right">Antigen Count</TableHeaderCell>
                    <TableHeaderCell align="right">Compatible Recipients</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {BLOOD_GROUPS_TABLE.map((row) => (
                    <TableRow key={row.group}>
                      <TableCell className="font-mono text-xs font-semibold">{row.group}</TableCell>
                      <TableCell className="font-mono text-xs">{row.antigens}</TableCell>
                      <TableCell align="right" className="font-mono text-xs tabular-nums">
                        {row.count}
                      </TableCell>
                      <TableCell align="right" className="font-mono text-xs tabular-nums">
                        {row.donorsOut} / 8
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-xs text-[var(--vl-ink-muted)]">
                Explore interactive pair derivations, Hasse lattice covers, and T1–T7 proofs live or via canonical reference.
              </span>
              <Link to="/logic">
                <Button variant="secondary" size="sm" rightIcon={<Grid2x2 className="h-3.5 w-3.5" aria-hidden="true" />}>
                  Open Logic Explorer
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Section 3: Local-First & Min-Cost Flow */}
      <section id="sec-optimization" aria-labelledby="sec-optimization-heading" className="scroll-mt-16 space-y-4">
        <Card variant="default">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle as="h2">
                <span id="sec-optimization-heading">3. Local-First Allocation &amp; Min-Cost Flow (Model 2)</span>
              </CardTitle>
              <Badge variant="info" size="sm">vitallink_core/optimization/allocator.py</Badge>
            </div>
            <CardDescription>
              Two-stage deterministic clearing solved via integer-scaled OR-Tools min-cost flow and
              verified against an independent MILP oracle (Experiment E2).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
            <p>
              <strong>Step 0 (Local-first matching):</strong> Every hospital first serves its own
              identical-group demand <MathFormula tex="q^{\omega}_{ig}" label="demand q omega ig" />{" "}
              directly from <MathFormula tex="I_{ig}" label="inventory I_{ig}" /> so own patients are
              never sacrificed to fulfill exports:
            </p>
            <MathFormula
              display
              label="y^0_{ig} equals min(I_{ig}, q^omega_{ig}), residual inventory I_hat_{ig} equals I_{ig} - y^0_{ig}, and residual demand q_hat_{ig} equals q^omega_{ig} - y^0_{ig}."
              tex="y^0_{ig} = \min\big(I_{ig},\, q^{\omega}_{ig}\big), \qquad \hat{I}_{ig} = I_{ig} - y^0_{ig}, \qquad \hat{q}_{ig} = q^{\omega}_{ig} - y^0_{ig}"
            />

            <p>
              <strong>Step 1 (Commitment caps &amp; access rules):</strong> Protected reserves{" "}
              <MathFormula tex="M_{ig}" label="protected reserve M_{ig}" /> limit exports only,
              never local use. Floors keep every network capacity integral:
            </p>
            <MathFormula
              display
              label="Export cap E_{ig}(a_i) equals floor(a_i * max(0, I_hat_{ig} - M_{ig})). Inflow cap V_{jr}(a_j) equals q_hat_{jr} under open access M1, or floor(a_j * q_hat_{jr}) under reciprocity M2."
              tex="E_{ig}(a_i) = \Big\lfloor a_i \cdot \max\big(0,\; \hat{I}_{ig} - M_{ig}\big) \Big\rfloor, \qquad V_{jr}(a_j) = \begin{cases} \hat{q}_{jr} & \text{open access (M1)} \\ \big\lfloor a_j \cdot \hat{q}_{jr} \big\rfloor & \text{reciprocity (M2)} \end{cases}"
            />

            <p>
              <strong>Step 2 (Min-cost flow objective &amp; constraints):</strong> Non-negative integer
              variables <MathFormula tex="y_{igr}" label="local substitution y_{igr}" />,{" "}
              <MathFormula tex="x_{ijgr}" label="inter-hospital transfer x_{ijgr}" />, and{" "}
              <MathFormula tex="s_{ir}" label="unmet demand s_{ir}" /> minimize total weighted cost
              subject to stock balance (C1), demand balance (C2), compatibility (C3), export caps
              (C4), and inflow caps (C5):
            </p>
            <MathFormula
              display
              label="Minimize Z = lambda_s * sum s_{ir} + lambda_t * TC + lambda_p * SC, with TC = sum c_{ij} x_{ijgr} and SC = sum p_{gr} (y_{igr} + sum x_{ijgr})."
              tex="\min Z = \lambda_s \sum_{i,r} s_{ir} + \lambda_t\, TC + \lambda_p\, SC, \qquad TC = \sum_{i}\sum_{j \ne i}\sum_{g,r} c_{ij}\, x_{ijgr}, \qquad SC = \sum_{i,g,r} p_{gr}\Big( y_{igr} + \sum_{j \ne i} x_{ijgr} \Big)"
            />

            <MathFormula
              display
              label="Constraints C1 through C5: local plus export outflows bounded by residual stock; local plus inflow plus shortage equals residual demand; incompatible arcs are forbidden; total exports bounded by E_{ig}(a_i); total inflows bounded by V_{jr}(a_j)."
              tex="\sum_r y_{igr} + \sum_{j \ne i}\sum_r x_{ijgr} \le \hat{I}_{ig}, \quad \sum_g y_{igr} + \sum_{k \ne i}\sum_g x_{kigr} + s_{ir} = \hat{q}_{ir}, \quad \sum_{j \ne i}\sum_r x_{ijgr} \le E_{ig}(a_i), \quad \sum_{k \ne j}\sum_g x_{kjgr} \le V_{jr}(a_j)"
            />

            <p>
              <strong>Shortage-first hierarchy &amp; cost attribution:</strong> Choosing shortage
              penalty <MathFormula tex="\lambda_s > (\sum_{i,r} \hat{q}_{ir})(\lambda_t c_{\max} + \lambda_p p_{\max})" label="shortage-first inequality" />{" "}
              ensures saving one patient always beats any cost trade-off. Transport cost is split
              between sender (<MathFormula tex="\theta" label="sender share theta" />) and receiver
              (<MathFormula tex="1-\theta" label="receiver share 1 minus theta" />, baseline 0.5),
              while substitution penalties <MathFormula tex="SC_i" label="hospital substitution cost SC_i" />{" "}
              are borne by the hospital owning the donated or substituted unit (with deterministic
              arc-index cost perturbation to break optimal flow ties reproducibly):
            </p>
            <MathFormula
              display
              label="Hospital transport cost TC_i equals theta times outgoing transport plus (1 - theta) times incoming transport; substitution cost SC_i falls on unit owner i."
              tex="TC_i = \theta \sum_{j \ne i}\sum_{g,r} c_{ij}\,x_{ijgr} + (1-\theta)\sum_{k \ne i}\sum_{g,r} c_{ki}\,x_{kigr}, \qquad SC_i = \sum_{g,r} p_{gr}\Big( y_{igr} + \sum_{j \ne i} x_{ijgr} \Big)"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-xs text-[var(--vl-ink-muted)]">
                Test single-scenario M0–M3 clearing interactively in Scenario Lab.
              </span>
              <Link to="/lab">
                <Button variant="secondary" size="sm" rightIcon={<SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />}>
                  Open Scenario Lab
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        <LocalFirstFlowDiagram />
      </section>

      {/* Section 4: Mechanisms Compared */}
      <section id="sec-mechanisms" aria-labelledby="sec-mechanisms-heading" className="scroll-mt-16 space-y-4">
        <MechanismsComparisonDiagram />

        <Card variant="subtle">
          <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 text-xs leading-relaxed text-[var(--vl-ink-secondary)]">
              <h3 className="text-sm font-semibold text-[var(--vl-ink-primary)]" id="sec-mechanisms-heading">
                4. Strategic Mechanisms vs. Centralized Benchmarks
              </h3>
              <p>
                Only <code className="font-mono">M1</code> and <code className="font-mono">M2</code>{" "}
                are non-cooperative games solved over hospital strategies. <code className="font-mono">M0</code>{" "}
                (isolated baseline), <code className="font-mono">M3-pool</code> (full commitment benchmark),
                and <code className="font-mono">M3-opt</code> (system planner optimum over{" "}
                <MathFormula tex="\{0, 0.5, 1\}^n" label="strategy space zero, 0.5, 1 to the n" />) act as fixed reference mechanisms.
              </p>
            </div>
            <Link to="/results" className="shrink-0">
              <Button variant="secondary" size="sm" rightIcon={<BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />}>
                Compare in Results
              </Button>
            </Link>
          </CardContent>
        </Card>
      </section>

      {/* Section 5: Game-Theoretic Model */}
      <section id="sec-game" aria-labelledby="sec-game-heading" className="scroll-mt-16">
        <Card variant="default">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle as="h2">
                <span id="sec-game-heading">5. Strategic Sharing Game &amp; Future Exposure (Model 3)</span>
              </CardTitle>
              <Badge variant="warning" size="sm">vitallink_core/game_theory/</Badge>
            </div>
            <CardDescription>
              Exhaustive pure-strategy enumeration over{" "}
              <MathFormula tex="3^n" label="3 to the n profiles" /> discrete profiles (27 for 3 hospitals)
              using next-period future exposure as the endogenous retention incentive.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
            <p>
              After clearing, leftover stock is{" "}
              <MathFormula tex="L_{ig} = \hat{I}_{ig} - \sum_r y_{igr} - \sum_{j \ne i}\sum_r x_{ijgr} + \rho_{ig}" label="leftover stock L_{ig}" />.
              Because donating stock today shrinks <MathFormula tex="L_i" label="leftover vector L_i" />,
              future exposure <MathFormula tex="F_i(L_i)" label="future exposure F_i" /> measures
              expected next-period unmet demand if hospital <MathFormula tex="i" label="i" /> must
              serve period-2 demand alone:
            </p>
            <MathFormula
              display
              label="Future exposure F_i(L_i) equals sum over omega prime of P(omega prime) times unmet_i(L_i, omega prime). Cost C_i equals alpha_i shortage + beta_i TC_i + gamma_i SC_i + eta_i F_i(L_i), utility U_i = -C_i, and expected utility EU_i(a) = sum P(omega) U_i(a, omega)."
              tex="F_i(L_i) = \sum_{\omega' \in \Omega} P(\omega')\; \mathrm{unmet}_i\big(L_i,\, \omega'\big), \qquad C_i(a,\omega) = \alpha_i \sum_r s_{ir} + \beta_i\, TC_i + \gamma_i\, SC_i + \eta_i\, F_i(L_i), \qquad U_i(a,\omega) = -C_i(a,\omega)"
            />

            <MathFormula
              display
              label="Expected utility EU_i(a) equals sum over scenarios of P(omega) U_i(a, omega). Profile a* is a pure Nash equilibrium if EU_i(a_i*, a_{-i}*) >= EU_i(a_i, a_{-i}*) for all i and all a_i in {0, 0.5, 1}."
              tex="EU_i(a) = \sum_{\omega \in \Omega} P(\omega)\, U_i(a, \omega), \qquad EU_i(a_i^*, a_{-i}^*) \;\ge\; EU_i(a_i, a_{-i}^*) \quad \forall i,\ \forall a_i \in \{0, 0.5, 1\}"
            />

            <p>
              <strong>Pure Nash equilibria &amp; fallback:</strong> The game engine reports all
              pure-strategy Nash equilibria and flags <strong>strict</strong> equilibria (where
              every unilateral deviation strictly reduces <MathFormula tex="EU_i" label="EU_i" />)
              separately from <strong>weak</strong> equilibria (where at least one hospital is
              indifferent). Mixed strategies are intentionally out of scope in the current model;
              when no pure Nash equilibrium exists, <code className="font-mono">vitallink_core</code>{" "}
              deterministically reports the minimum maximum-regret fallback profile labeled clearly as
              a non-equilibrium fallback.
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-xs text-[var(--vl-ink-muted)]">
                Inspect all 27 profiles, backend best-response deviations, and 3×3 payoff slices.
              </span>
              <Link to="/game">
                <Button variant="secondary" size="sm" rightIcon={<GitBranch className="h-3.5 w-3.5" aria-hidden="true" />}>
                  Open Game Explorer
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Section 6: Repeated Game */}
      <section id="sec-repeated" aria-labelledby="sec-repeated-heading" className="scroll-mt-16 space-y-4">
        <Card variant="default">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle as="h2">
                <span id="sec-repeated-heading">6. Indefinitely Repeated Game &amp; Grim Trigger (Model 4)</span>
              </CardTitle>
              <Badge variant="accent" size="sm">vitallink_core/game_theory/repeated_game.py</Badge>
            </div>
            <CardDescription>
              Tests whether indefinite interaction sustains target profile a^C via permanent stage-Nash
              punishment a^P when continuation factor δ satisfies δ ≥ δ*.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
            <MathFormula
              display
              label="Infinite horizon discounted utility sum of delta^t u_i^t. Stage cooperation payoff u_i^C = EU_i(a^C), temptation u_i^T = max_{a_i} EU_i(a_i, a_{-i}^C), punishment u_i^P = EU_i(a^P), and sucker payoff u_i^S = EU_i(1, (0,...,0)_{-i})."
              tex="U_i^{\infty} = \sum_{t=0}^{\infty} \delta^t\, u_i^t, \qquad u_i^C = EU_i(a^C), \quad u_i^T = \max_{a_i}\, EU_i(a_i, a_{-i}^C), \quad u_i^P = EU_i(a^P), \quad u_i^S = EU_i\big(1, (0,\dots,0)_{-i}\big)"
            />

            <MathFormula
              display
              label="Grim Trigger sustains cooperation if and only if for every hospital, u_i^C / (1 - delta) >= u_i^T + delta * u_i^P / (1 - delta), equivalently delta >= delta_i* = (u_i^T - u_i^C) / (u_i^T - u_i^P), with system threshold delta* = max_i delta_i*."
              tex="\frac{u_i^C}{1-\delta} \;\ge\; u_i^T + \frac{\delta\, u_i^P}{1-\delta} \;\iff\; \delta \;\ge\; \delta_i^* = \frac{u_i^T - u_i^C}{u_i^T - u_i^P}, \qquad \delta^* = \max_i \delta_i^*"
            />

            <p>
              <strong>Validity requirements &amp; sucker vs. security distinction:</strong> Before
              accepting <MathFormula tex="\delta^*" label="delta star" />, Model 4 verifies Prisoner&apos;s
              Dilemma inequalities <MathFormula tex="u^T > u^C > u^P > u^S" label="temptation beats cooperation beats punishment beats sucker" />{" "}
              and mutual cooperation over alternating exploitation (<MathFormula tex="2u^C > u^T + u^S" label="2 u_C greater than u_T plus u_S" />),
              using the documented unilateral sharing payoff <MathFormula tex="u_i^S" label="sucker payoff u^S" />{" "}
              strictly separately from the pure-strategy maxmin security payoff{" "}
              <MathFormula tex="u_i^{\mathrm{security}}" label="security payoff" />. Notice that in
              the published baseline run, PD validity fails for hospitals where{" "}
              <MathFormula tex="u_i^T = u_i^P" label="temptation equals punishment" /> or{" "}
              <MathFormula tex="u_i^C < u_i^P" label="cooperation below punishment" />, so its threshold
              is honestly reported as <em>invalid/undefined</em>—kept completely separate from the
              textbook pedagogical illustration (<MathFormula tex="u^T=10, u^C=8, u^P=5 \Rightarrow \delta^*=0.4" label="teaching example delta star equals 0.4" />).
            </p>
          </CardContent>
        </Card>

        <GrimTriggerDiagram />
      </section>

      {/* Section 7: Experimental Evaluation */}
      <section id="sec-evaluation" aria-labelledby="sec-evaluation-heading" className="scroll-mt-16">
        <Card variant="default">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle as="h2">
                <span id="sec-evaluation-heading">7. Experimental Evaluation &amp; Metrics (Model 5, E1–E7)</span>
              </CardTitle>
              <Badge variant="success" size="sm">vitallink_core/simulation/experiments.py</Badge>
            </div>
            <CardDescription>
              Reproducible scenario ensembles, Common Random Numbers (CRN) Monte Carlo draws,
              system efficiency ratios, and archived Parquet/JSON verification.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
            <MathFormula
              display
              label="Social cost S(a, omega) using shared system weights equals lambda_s * sum s_{ir} + lambda_t * TC + lambda_p * SC + eta_bar * sum F_i(L_i). Expected social cost S_bar(a) equals sum P(omega) S(a, omega)."
              tex="\mathcal{S}(a,\omega) = \lambda_s \sum_{i,r} s_{ir} + \lambda_t\, TC + \lambda_p\, SC + \bar{\eta} \sum_i F_i(L_i), \qquad \bar{\mathcal{S}}(a) = \sum_{\omega \in \Omega} P(\omega)\,\mathcal{S}(a,\omega)"
            />

            <MathFormula
              display
              label="Price of Anarchy equals max_{a in NE} S_bar(a) / S_bar(a^{SO}); Price of Stability equals min_{a in NE} S_bar(a) / S_bar(a^{SO}). Demand fulfillment rate equals 100 * (sum q - sum s) / sum q; cooperation efficiency equals (UD_{M0} - UD_k) / (UD_{M0} - UD_{pool})."
              tex="\mathrm{PoA} = \frac{\max_{a \in \mathrm{NE}} \bar{\mathcal{S}}(a)}{\bar{\mathcal{S}}(a^{\mathrm{SO}})}, \qquad \mathrm{PoS} = \frac{\min_{a \in \mathrm{NE}} \bar{\mathcal{S}}(a)}{\bar{\mathcal{S}}(a^{\mathrm{SO}})}, \qquad \mathrm{DFR} = 100 \times \frac{\sum q - \sum s}{\sum q}, \qquad \mathrm{CE}_k = \frac{UD_{M0} - UD_k}{UD_{M0} - UD_{\text{pool}}}"
            />

            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-3.5 text-xs space-y-1.5">
                <p className="font-semibold text-[var(--vl-ink-primary)]">
                  Scenario Count |Ω| vs. Monte Carlo Replicates N
                </p>
                <p>
                  <strong>|Ω|</strong> is the finite configured scenario set (e.g., 3 synthetic
                  situations: normal, surge, and O− spike)—it is an experimental benchmark, not an
                  empirical population distribution. <strong>N</strong> is the number of independent
                  Poisson demand draws <MathFormula tex="q^{\omega}_{ir} \sim \mathrm{Poisson}(\mu_{ir}\xi^{\omega}_i)" label="Poisson demand draw" />{" "}
                  coupled via CRN (<code className="font-mono">N = 0</code> evaluates finite Ω
                  directly; <code className="font-mono">N ≥ 2</code> yields 95% confidence intervals).
                </p>
              </div>
              <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-3.5 text-xs space-y-1.5">
                <p className="font-semibold text-[var(--vl-ink-primary)]">
                  Published Suite (Experiments E1–E7)
                </p>
                <p>
                  <strong>E1:</strong> Matrix &amp; T1–T7 proofs · <strong>E2:</strong> MILP oracle
                  parity · <strong>E3/E4:</strong> M1 &amp; M2 equilibria · <strong>E5:</strong>{" "}
                  PoA/PoS efficiency · <strong>E6:</strong> Grim Trigger thresholds ·{" "}
                  <strong>E7:</strong> One-at-a-time &amp; 2D sensitivity sweeps across reserves,
                  θ, transport cost, surges, and <MathFormula tex="\bar{\eta}" label="eta bar" />.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-xs text-[var(--vl-ink-muted)]">
                Browse verified Parquet/JSON experiment outputs or inspect the shipped static archive.
              </span>
              <Link to="/results">
                <Button variant="primary" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}>
                  Open Results Explorer
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </section>

      <Divider label="Scope & Model Boundaries" />

      {/* Section 8 / Mandatory Limitations */}
      <section id="sec-limitations" aria-labelledby="sec-limitations-heading" className="scroll-mt-16">
        <Card variant="subtle" data-testid="methodology-limitations-card">
          <CardHeader>
            <CardTitle as="h2">
              <span id="sec-limitations-heading">8. Explicit Limitations &amp; Scope Boundaries</span>
            </CardTitle>
            <CardDescription>
              Deliberate abstractions defining what this framework evaluates and what remains out of scope.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-2 text-xs leading-relaxed text-[var(--vl-ink-secondary)] sm:grid-cols-2">
              {MODEL_LIMITATIONS.map((limitation) => (
                <li
                  key={limitation}
                  className="flex items-start gap-2 rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-surface)] px-3 py-2"
                >
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--vl-brand-crimson)]" aria-hidden="true" />
                  <span>{limitation}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

export default MethodologyPage;
