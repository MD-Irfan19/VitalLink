import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/design/primitives";

/**
 * 1. End-to-End System Pipeline Diagram matching PROJECT_OVERVIEW §5.1–5.2.
 */
export function SystemPipelineDiagram() {
  return (
    <Card variant="default" data-testid="diagram-system-pipeline">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle as="h2">System Architecture &amp; Information Timing (§5.1–5.2)</CardTitle>
          <Badge variant="neutral" size="sm">Ex-Ante Strategies → Ex-Post Clearing</Badge>
        </div>
        <CardDescription>
          Hospitals select sharing commitments before demand scenario ω is revealed; local-first
          matching and min-cost flow clear transfers strictly within compatible pairs.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="overflow-x-auto rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-3">
          <svg
            viewBox="0 0 780 156"
            role="img"
            aria-label="VitalLink pipeline: Inputs and Model 1 Compatibility feed ex-ante commitments a_i, followed by scenario omega reveal, local-first matching, Model 2 min-cost flow, Model 3 Nash equilibria, and Model 4 and Model 5 evaluations."
            className="h-auto w-full min-w-[540px]"
          >
            <defs>
              <marker
                id="pipe-arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--vl-brand-crimson)" />
              </marker>
            </defs>

            {[
              { x: 12, title: "1. Inputs + Logic", sub: "Ant(g) ⊆ Ant(r)", tag: "Model 1" },
              { x: 164, title: "2. Commit a_i", sub: "{0, 0.5, 1} ex ante", tag: "Strategies" },
              { x: 316, title: "3. Reveal ω", sub: "Scenario + Poisson", tag: "Uncertainty" },
              { x: 468, title: "4. Clear Stock", sub: "Local-first + MCF", tag: "Model 2" },
              { x: 620, title: "5. Evaluate", sub: "NE, PoA/PoS, δ*", tag: "Models 3–5" },
            ].map((step, idx, arr) => (
              <g key={step.title}>
                <rect
                  x={step.x}
                  y={32}
                  width={136}
                  height={88}
                  rx={8}
                  fill="var(--vl-bg-surface)"
                  stroke={idx === 3 ? "var(--vl-brand-crimson)" : "var(--vl-border-strong)"}
                  strokeWidth={idx === 3 ? 2 : 1.4}
                />
                <text
                  x={step.x + 68}
                  y={52}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fill="var(--vl-brand-crimson-text)"
                >
                  {step.tag}
                </text>
                <text
                  x={step.x + 68}
                  y={76}
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight="700"
                  fill="var(--vl-ink-primary)"
                >
                  {step.title}
                </text>
                <text
                  x={step.x + 68}
                  y={97}
                  textAnchor="middle"
                  fontSize="10"
                  fontFamily="var(--vl-font-mono)"
                  fill="var(--vl-ink-secondary)"
                >
                  {step.sub}
                </text>
                {idx < arr.length - 1 && (
                  <line
                    x1={step.x + 136}
                    y1={76}
                    x2={step.x + 162}
                    y2={76}
                    stroke="var(--vl-brand-crimson)"
                    strokeWidth="1.8"
                    markerEnd="url(#pipe-arrow)"
                  />
                )}
              </g>
            ))}
          </svg>
        </div>
        <p className="text-xs leading-relaxed text-[var(--vl-ink-secondary)]">
          Because commitments are chosen before <code className="font-mono">ω</code> is realized,
          each hospital evaluates expected utility <code className="font-mono">EU_i(a)</code> across
          scenarios rather than knowing tomorrow&apos;s shortage in advance.
        </p>
      </CardContent>
    </Card>
  );
}

/**
 * 2. Two-Stage Clearing Diagram: Step 0 Local-First followed by Step 2 Min-Cost Flow Network.
 */
export function LocalFirstFlowDiagram() {
  return (
    <Card variant="default" data-testid="diagram-local-first-mcf">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Two-Stage Clearing: Local-First + Constrained Min-Cost Flow (§5.3 &amp; §7)</CardTitle>
          <Badge variant="info" size="sm">Shortage-First Hierarchy</Badge>
        </div>
        <CardDescription>
          Identical-group local matching always precedes residual compatible substitution and
          export-hub / inflow-gate network clearing.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="overflow-x-auto rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-3">
          <svg
            viewBox="0 0 760 220"
            role="img"
            aria-label="Two-stage flow network: initial inventory and demand enter Step 0 local-first matching producing residual stock and residual demand, which enter Step 2 OR-Tools min-cost flow through export caps E_ig, compatible group arcs, inflow gates V_jr, shortage source Z, and retained sink W."
            className="h-auto w-full min-w-[540px]"
          >
            <defs>
              <marker
                id="mcf-arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--vl-brand-crimson)" />
              </marker>
              <marker
                id="mcf-arrow-muted"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--vl-ink-secondary)" />
              </marker>
            </defs>

            {/* Step 0 Box */}
            <rect
              x={16}
              y={52}
              width={186}
              height={112}
              rx={8}
              fill="var(--vl-bg-surface)"
              stroke="var(--vl-success-border)"
              strokeWidth={1.8}
            />
            <text x={109} y={76} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--vl-success-fg)">
              Step 0: Local-First
            </text>
            <text x={109} y={97} textAnchor="middle" fontSize="10" fontFamily="var(--vl-font-mono)" fill="var(--vl-ink-primary)">
              y^0_ig = min(I_ig, q^ω_ig)
            </text>
            <text x={109} y={118} textAnchor="middle" fontSize="9.8" fill="var(--vl-ink-secondary)">
              Own identical stock never
            </text>
            <text x={109} y={133} textAnchor="middle" fontSize="9.8" fill="var(--vl-ink-secondary)">
              sacrificed for exports.
            </text>
            <text x={109} y={152} textAnchor="middle" fontSize="9.5" fontFamily="var(--vl-font-mono)" fill="var(--vl-ink-muted)">
              → residual Î_ig, q̂_ir
            </text>

            {/* Residual Stock node */}
            <rect
              x={248}
              y={26}
              width={136}
              height={62}
              rx={8}
              fill="var(--vl-bg-surface)"
              stroke="var(--vl-border-strong)"
              strokeWidth={1.4}
            />
            <text x={316} y={51} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--vl-ink-primary)">
              Supply S_ig (Î_ig)
            </text>
            <text x={316} y={71} textAnchor="middle" fontSize="9.5" fontFamily="var(--vl-font-mono)" fill="var(--vl-ink-secondary)">
              Local sub y_igr / Sink W
            </text>

            {/* Export Hub X_ig */}
            <rect
              x={434}
              y={26}
              width={140}
              height={62}
              rx={8}
              fill="var(--vl-bg-accent)"
              stroke="var(--vl-brand-crimson)"
              strokeWidth={1.6}
            />
            <text x={504} y={51} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--vl-brand-crimson-text)">
              Export Hub X_ig
            </text>
            <text x={504} y={71} textAnchor="middle" fontSize="9.5" fontFamily="var(--vl-font-mono)" fill="var(--vl-ink-primary)">
              Cap ≤ E_ig(a_i)
            </text>

            {/* Inflow Gate T_jr */}
            <rect
              x={434}
              y={132}
              width={140}
              height={62}
              rx={8}
              fill="var(--vl-bg-surface)"
              stroke="var(--vl-warning-border)"
              strokeWidth={1.6}
            />
            <text x={504} y={157} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--vl-warning-fg)">
              Inflow Gate T_jr
            </text>
            <text x={504} y={177} textAnchor="middle" fontSize="9.5" fontFamily="var(--vl-font-mono)" fill="var(--vl-ink-primary)">
              Cap ≤ V_jr(a_j)
            </text>

            {/* Demand Dem_jr + Shortage Z */}
            <rect
              x={612}
              y={132}
              width={132}
              height={62}
              rx={8}
              fill="var(--vl-bg-surface)"
              stroke="var(--vl-border-strong)"
              strokeWidth={1.4}
            />
            <text x={678} y={157} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--vl-ink-primary)">
              Demand Dem_jr
            </text>
            <text x={678} y={177} textAnchor="middle" fontSize="9.5" fontFamily="var(--vl-font-mono)" fill="var(--vl-ink-secondary)">
              Slack Z → s_jr (λ_s)
            </text>

            {/* Arrows */}
            <line x1={202} y1={84} x2={246} y2={62} stroke="var(--vl-ink-secondary)" strokeWidth={1.6} markerEnd="url(#mcf-arrow-muted)" />
            <line x1={384} y1={57} x2={432} y2={57} stroke="var(--vl-brand-crimson)" strokeWidth={1.8} markerEnd="url(#mcf-arrow)" />
            <line x1={504} y1={88} x2={504} y2={130} stroke="var(--vl-brand-crimson)" strokeWidth={1.8} markerEnd="url(#mcf-arrow)" />
            <text x={582} y={113} textAnchor="middle" fontSize="9.3" fontFamily="var(--vl-font-mono)" fill="var(--vl-brand-crimson-text)">
              Compat(g,r): λ_t·c_ij + λ_p·p_gr
            </text>
            <line x1={574} y1={163} x2={610} y2={163} stroke="var(--vl-ink-secondary)" strokeWidth={1.6} markerEnd="url(#mcf-arrow-muted)" />
            <path
              d="M 316 88 L 316 163 L 432 163"
              fill="none"
              stroke="var(--vl-ink-secondary)"
              strokeWidth={1.3}
              strokeDasharray="4 4"
            />
            <text x={324} y={148} fontSize="9.2" fontFamily="var(--vl-font-mono)" fill="var(--vl-ink-muted)">
              or local sub y_igr (λ_p·p_gr)
            </text>
          </svg>
        </div>
        <p className="text-xs leading-relaxed text-[var(--vl-ink-secondary)]">
          Arcs exist exclusively where <code className="font-mono">Compat(g, r) = True</code>.
          Integer capacities and scaled integer costs guarantee integer flows with deterministic
          tie-breaking.
        </p>
      </CardContent>
    </Card>
  );
}

/**
 * 3. Strategic Mechanism Matrix Diagram contrasting M0, M1, M2, M3-pool, and M3-opt.
 */
export function MechanismsComparisonDiagram() {
  const specs = [
    {
      code: "M0",
      role: "Baseline",
      strategy: "No transfers",
      inflow: "0",
      badge: "neutral" as const,
      desc: "All inter-hospital export arcs removed; hospitals act in isolation.",
    },
    {
      code: "M1",
      role: "Strategic Game",
      strategy: "Nash eq. a*",
      inflow: "q̂_jr (Open)",
      badge: "warning" as const,
      desc: "Free-riding permitted: a_j = 0 hospitals may still receive inflows.",
    },
    {
      code: "M2",
      role: "Strategic Game",
      strategy: "Nash eq. a*",
      inflow: "⌊a_j · q̂_jr⌋",
      badge: "accent" as const,
      desc: "Reciprocity lever: inflow access scales directly with ex-ante offer a_j.",
    },
    {
      code: "M3-pool",
      role: "Benchmark",
      strategy: "Fixed (1,…,1)",
      inflow: "q̂_jr (Open)",
      badge: "info" as const,
      desc: "Full cooperative offer profile above reserves without strategic withholding.",
    },
    {
      code: "M3-opt",
      role: "Social Optimum",
      strategy: "a^SO = argmin S̄",
      inflow: "q̂_jr (Open)",
      badge: "success" as const,
      desc: "Centralized optimum over {0,0.5,1}^n defining PoA and PoS denominators.",
    },
  ];

  return (
    <Card variant="default" data-testid="diagram-mechanisms-comparison">
      <CardHeader>
        <CardTitle as="h2">Mechanism Comparison Structure (§8)</CardTitle>
        <CardDescription>
          Distinguishes non-cooperative equilibria (M1, M2) from fixed baselines (M0, M3-pool) and
          the centralized PoA/PoS benchmark (M3-opt).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {specs.map((item) => (
            <div
              key={item.code}
              className="flex flex-col justify-between rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-3 text-xs"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-mono text-sm font-semibold text-[var(--vl-ink-primary)]">
                    {item.code}
                  </span>
                  <Badge variant={item.badge} size="sm">
                    {item.role}
                  </Badge>
                </div>
                <p className="text-[var(--vl-ink-secondary)] leading-relaxed">{item.desc}</p>
              </div>
              <div className="mt-3 space-y-1 border-t border-[var(--vl-divider)] pt-2 font-mono text-[11px]">
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--vl-ink-muted)]">Choice:</span>
                  <span className="text-[var(--vl-ink-primary)]">{item.strategy}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--vl-ink-muted)]">Inflow V:</span>
                  <span className="text-[var(--vl-ink-primary)]">{item.inflow}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
