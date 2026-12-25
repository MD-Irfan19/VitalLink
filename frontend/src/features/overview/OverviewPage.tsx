import { useRef, useState, type CSSProperties } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  GitBranch,
  Grid2x2,
  Info,
  Layers,
  Network,
  Pause,
  Play,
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
import { useAnimeEntrance } from "@/lib/useAnimeMotion";
import { useScrollReveal } from "@/lib/useScrollReveal";
import { RbcHeroAnimation } from "./components/RbcHeroAnimation";

const RESEARCH_STREAM_ITEMS = [
  {
    id: "q-ab",
    tag: "Model 1 · Logic",
    question: "Who can safely donate red cells to AB+ vs. O−?",
    to: "/logic",
  },
  {
    id: "q-hoard",
    tag: "Hypothesis H1",
    question: "What happens if every hospital withholds its surplus stock?",
    to: "/lab",
  },
  {
    id: "q-reciprocity",
    tag: "Mechanism M2",
    question: "Does reciprocal inflow capping shift the strategic equilibrium?",
    to: "/game",
  },
  {
    id: "q-anarchy",
    tag: "Hypothesis H3",
    question: "How large is the Price of Anarchy under severe demand spikes?",
    to: "/results",
  },
  {
    id: "q-repeated",
    tag: "Model 4 · δ*",
    question: "How patient must hospitals be for Grim Trigger cooperation to endure?",
    to: "/methodology",
  },
] as const;

const HERO_KPI_TILES = [
  { label: "Compatibility Space", value: "27 / 64", sub: "Valid ABO/Rh pairs", tone: "crimson" },
  { label: "MILP Cross-Check", value: "500 / 500", sub: "Exact flow matches", tone: "teal" },
  { label: "3-Hospital Profiles", value: "27 States", sub: "{0, 0.5, 1}^3 grid", tone: "crimson" },
  { label: "Allocation Policies", value: "M0 – M3", sub: "Autarky to optimal", tone: "teal" },
] as const;

const APPROACH_LAYERS = [
  {
    id: "logic",
    label: "1. Compatibility",
    badge: "Model 1 · 8×8",
    content: (
      <div className="grid gap-4 md:grid-cols-[1.5fr_1fr]">
        <div className="space-y-2 text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
          <p>
            VitalLink encodes exact packed red blood cell compatibility predicates over{" "}
            <strong className="font-semibold text-[var(--vl-ink-primary)]">A, B, and RhD</strong>{" "}
            surface antigens: a donor unit is compatible with a recipient if every antigen present
            in the donor is already present in the recipient, defining exactly{" "}
            <strong className="font-semibold text-[var(--vl-ink-primary)]">27 feasible pairs</strong>.
          </p>
          <p>
            O− sits as the universal donor row and AB+ as the universal recipient column inside the
            8×8 boolean compatibility lattice.
          </p>
        </div>
        <div className="flex flex-col justify-between rounded-xl border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-4 text-sm">
          <p className="leading-relaxed text-[var(--vl-ink-secondary)]">
            Inspect every pair derivation, Hasse dominance edge, and formal T1–T7 predicate proof
            directly in the Logic Explorer.
          </p>
          <div className="pt-3">
            <Link to="/logic">
              <Button variant="secondary" size="sm" pill rightIcon={<Grid2x2 className="h-3.5 w-3.5" aria-hidden="true" />}>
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
    label: "2. Flow Clearing",
    badge: "Model 2 · MCF",
    content: (
      <div className="grid gap-4 md:grid-cols-[1.5fr_1fr]">
        <div className="space-y-2 text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
          <p>
            Each hospital serves local demand first using exact and compatible own-inventory units
            before any unit becomes eligible for network exchange. Remaining pooled units enter a
            minimum-cost integer flow network solved by OR-Tools{" "}
            <code className="font-mono text-xs text-[var(--vl-ink-primary)]">SimpleMinCostFlow</code>.
          </p>
          <p>
            Transfers weigh transport distance, ABO substitution penalties, and mechanism allocation
            rules against 500 verified{" "}
            <code className="font-mono text-xs text-[var(--vl-ink-primary)]">scipy.optimize.milp</code>{" "}
            benchmarks.
          </p>
        </div>
        <div className="flex flex-col justify-between rounded-xl border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-4 text-sm">
          <p className="leading-relaxed text-[var(--vl-ink-secondary)]">
            Adjust hospital stock, demand, and sharing fractions in real time across M0, M1, and M2.
          </p>
          <div className="pt-3">
            <Link to="/lab">
              <Button variant="secondary" size="sm" pill rightIcon={<SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />}>
                Open Scenario Lab
              </Button>
            </Link>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "game",
    label: "3. Game Theory",
    badge: "Models 3 & 4",
    content: (
      <div className="grid gap-4 md:grid-cols-[1.5fr_1fr]">
        <div className="space-y-2 text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
          <p>
            When future demand is random, withholding inventory protects a hospital against local
            shortage penalties, whereas donating helps neighbors. Modeling each hospital&apos;s
            sharing fraction{" "}
            <code className="font-mono text-xs text-[var(--vl-ink-primary)]">
              cᵢ ∈ {"{0, 0.5, 1}"}
            </code>{" "}
            yields 27 strategic profiles in the 3-hospital network.
          </p>
          <p>
            Under open access (M1), hospitals face free-riding pressure. Adding reciprocity caps
            (M2) or repeated-game Grim Trigger incentives shifts equilibrium behavior.
          </p>
        </div>
        <div className="flex flex-col justify-between rounded-xl border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-4 text-sm">
          <p className="leading-relaxed text-[var(--vl-ink-secondary)]">
            Compute expected utilities, Nash equilibria, Price of Anarchy, and best-response slices.
          </p>
          <div className="pt-3">
            <Link to="/game">
              <Button variant="secondary" size="sm" pill rightIcon={<GitBranch className="h-3.5 w-3.5" aria-hidden="true" />}>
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
    label: "4. Monte Carlo",
    badge: "Model 5 · E1–E7",
    content: (
      <div className="grid gap-4 md:grid-cols-[1.5fr_1fr]">
        <div className="space-y-2 text-sm leading-relaxed text-[var(--vl-ink-secondary)]">
          <p>
            To evaluate policy behavior across full demand distributions without noise leakage,
            VitalLink simulates synthetic demand profiles using Common Random Numbers (CRN) across
            mechanisms M0, M1, M2, M3-pool, and M3-opt.
          </p>
          <p>
            Experiments E1–E7 report scarcity regimes, hospital scaling, asymmetric size effects,
            substitution sensitivity, and Student&apos;s t / Wilcoxon significance tests.
          </p>
        </div>
        <div className="flex flex-col justify-between rounded-xl border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-4 text-sm">
          <p className="leading-relaxed text-[var(--vl-ink-secondary)]">
            Explore verified offline Parquet/JSON bundles including confidence intervals and E7
            parameter heatmaps.
          </p>
          <div className="pt-3">
            <Link to="/results">
              <Button variant="secondary" size="sm" pill rightIcon={<BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />}>
                Open Results Explorer
              </Button>
            </Link>
          </div>
        </div>
      </div>
    ),
  },
];

function CardContourBackdrop() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 300 180"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-35 transition-opacity duration-300 group-hover:opacity-75"
    >
      <circle cx="260" cy="20" r="68" fill="none" stroke="var(--vl-border)" strokeWidth="1" />
      <circle cx="260" cy="20" r="108" fill="none" stroke="var(--vl-divider)" strokeWidth="1" />
      <circle
        cx="260"
        cy="20"
        r="148"
        fill="none"
        stroke="var(--vl-brand-crimson)"
        strokeOpacity="0.22"
        strokeWidth="1"
      />
    </svg>
  );
}

export function OverviewPage() {
  const { query: healthQuery, isPotentiallyWaking } = useBackendHealthQuery();
  const workspaces = APP_ROUTES.filter((r) => r.id !== "overview");
  const [streamPaused, setStreamPaused] = useState(false);
  const heroContainerRef = useRef<HTMLDivElement | null>(null);

  useAnimeEntrance(heroContainerRef, "[data-overview-hero]", {
    translateY: [14, 0],
    opacity: [0, 1],
    duration: 540,
  });

  const conflictReveal = useScrollReveal();
  const approachReveal = useScrollReveal();
  const evidenceReveal = useScrollReveal();
  const explorationReveal = useScrollReveal();

  return (
    <div ref={heroContainerRef} className="space-y-10">
      {/* Stage A Hero: ArcUI Dot-Matrix Bento Spotlight + Planes UI Telemetry Strip + Network Console */}
      <Card
        data-overview-hero
        variant="elevated"
        className="vl-dot-grid relative overflow-hidden rounded-3xl border-[var(--vl-border-strong)]/70 shadow-[var(--vl-shadow-md)]"
      >
        {/* Multi-layered ArcUI & Complementary Aura */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -right-20 -top-24 h-88 w-88 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--vl-brand-crimson)_18%,transparent)_0%,transparent_70%)] blur-2xl" />
          <div className="absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--vl-brand-teal)_16%,transparent)_0%,transparent_70%)] blur-2xl" />
          <svg
            viewBox="0 0 800 400"
            className="absolute inset-0 h-full w-full opacity-35"
            preserveAspectRatio="xMidYMid slice"
          >
            <g transform="translate(560 200) rotate(-12)">
              <ellipse
                cx="0"
                cy="0"
                rx="220"
                ry="88"
                fill="none"
                stroke="var(--vl-brand-crimson)"
                strokeOpacity="0.26"
                strokeWidth="1"
                className="vl-orbital-ring"
              />
              <ellipse
                cx="0"
                cy="0"
                rx="300"
                ry="124"
                fill="none"
                stroke="var(--vl-brand-teal)"
                strokeOpacity="0.22"
                strokeDasharray="4 6"
                strokeWidth="1"
                className="vl-orbital-ring-reverse"
              />
            </g>
          </svg>
        </div>

        <div className="relative grid lg:grid-cols-[minmax(0,1.3fr)_minmax(360px,1fr)] lg:items-stretch">
          <header className="flex flex-col justify-between gap-6 p-6 sm:p-9">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--vl-border-strong)] bg-[var(--vl-bg-surface)] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--vl-brand-crimson-text)] shadow-[var(--vl-shadow-xs)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--vl-brand-crimson)]" aria-hidden="true" />
                  <span>VitalLink Research Platform</span>
                </span>
                <Badge variant="neutral">Academic Prototype</Badge>
                <Badge variant="warning" dot>
                  Synthetic Data Only
                </Badge>
              </div>

              <h1 className="text-2xl font-bold tracking-[-0.035em] text-[var(--vl-ink-primary)] sm:text-[2.35rem] sm:leading-[1.1]">
                When hospitals share blood inventory, cooperation becomes an optimization problem.
              </h1>

              <p className="max-w-2xl text-sm leading-relaxed text-[var(--vl-ink-secondary)] sm:text-[0.95rem]">
                Hospitals manage blood stock independently under uncertain demand. Shortages can hit
                one facility even while another holds compatible surplus—yet offering units today
                increases a donor hospital&apos;s own future shortage exposure. VitalLink couples
                ABO/Rh compatibility logic, min-cost flow clearing, and game-theoretic analysis to
                test when strategic sharing works.
              </p>

              {/* Planes UI 4-Cell Micro Telemetry Strip */}
              <div className="grid grid-cols-2 gap-2.5 pt-2 sm:grid-cols-4">
                {HERO_KPI_TILES.map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-xl border border-[var(--vl-border)] bg-[var(--vl-bg-surface)]/90 px-3 py-2.5 shadow-[var(--vl-shadow-xs)] backdrop-blur-xs"
                  >
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--vl-ink-muted)]">
                      {kpi.label}
                    </div>
                    <div
                      className={`mt-1 font-mono text-sm font-bold tabular-nums ${
                        kpi.tone === "teal"
                          ? "text-[var(--vl-brand-teal)]"
                          : "text-[var(--vl-brand-crimson-text)]"
                      }`}
                    >
                      {kpi.value}
                    </div>
                    <div className="text-[11px] text-[var(--vl-ink-secondary)]">{kpi.sub}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-1">
              {/* Uiverse Kinetic Glow Pill + Orbiting Satellite Arrow CTA */}
              <div className="flex flex-wrap items-center gap-3">
                <Link to="/methodology" className="group inline-flex items-center gap-1.5">
                  <Button
                    variant="primary"
                    size="lg"
                    pill
                    className="vl-uiverse-pill-glow"
                    rightIcon={<BookOpen className="h-4 w-4" aria-hidden="true" />}
                  >
                    Explore the Model
                  </Button>
                  <span
                    aria-hidden="true"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-[var(--vl-brand-deep)] to-[var(--vl-brand-crimson)] text-[var(--vl-ink-on-deep)] shadow-[0_6px_16px_rgba(180,35,58,0.3)] ring-1 ring-white/20 transition-transform duration-200 group-hover:scale-105 group-hover:rotate-12"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </Link>

                <Link to="/lab">
                  <Button
                    variant="secondary"
                    size="lg"
                    pill
                    className="backdrop-blur-xs"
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

          {/* Right Instrumentation Console Frame around RBC Flow Hero Visual */}
          <div className="flex flex-col justify-between border-t border-[var(--vl-divider)] bg-[var(--vl-bg-surface)]/80 backdrop-blur-md lg:border-l lg:border-t-0">
            <div className="flex items-center justify-between border-b border-[var(--vl-divider)] px-5 py-3">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[var(--vl-brand-crimson)]" aria-hidden="true" />
                <span className="h-2 w-2 rounded-full bg-[var(--vl-brand-amber)]" aria-hidden="true" />
                <span className="h-2 w-2 rounded-full bg-[var(--vl-brand-teal)]" aria-hidden="true" />
                <span className="ml-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--vl-ink-muted)]">
                  Network Stream Console
                </span>
              </div>
              <Badge variant="neutral" size="sm">
                3-Hospital Loop
              </Badge>
            </div>
            <div className="flex flex-1 items-center p-4 sm:p-5">
              <RbcHeroAnimation />
            </div>
          </div>
        </div>
      </Card>

      {/* Uiverse / ArcUI Masked Kinetic Research Question Ticker */}
      <section aria-label="Research inquiry highlights" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--vl-brand-crimson)]" aria-hidden="true" />
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--vl-ink-muted)]">
              Live Research Inquiries
            </span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            pill
            aria-pressed={streamPaused}
            aria-label={streamPaused ? "Resume scrolling inquiries" : "Pause scrolling inquiries"}
            onClick={() => setStreamPaused((prev) => !prev)}
            leftIcon={
              streamPaused ? (
                <Play className="h-3 w-3 text-[var(--vl-brand-teal)]" aria-hidden="true" />
              ) : (
                <Pause className="h-3 w-3 text-[var(--vl-brand-crimson)]" aria-hidden="true" />
              )
            }
          >
            {streamPaused ? "Resume" : "Pause"}
          </Button>
        </div>

        <div
          data-paused={streamPaused ? "true" : "false"}
          className="vl-perspective-viewport relative overflow-hidden rounded-2xl border border-[var(--vl-border)] bg-[var(--vl-bg-surface)] py-3.5 shadow-[var(--vl-shadow-xs)] [mask-image:linear-gradient(to_right,transparent,black_3%,black_97%,transparent)]"
        >
          <div className="vl-perspective-track items-center gap-3 px-4">
            {[...RESEARCH_STREAM_ITEMS, ...RESEARCH_STREAM_ITEMS].map((item, idx) => {
              const isDup = idx >= RESEARCH_STREAM_ITEMS.length;
              return (
                <Link
                  key={`${item.id}-${idx}`}
                  to={item.to}
                  tabIndex={isDup ? -1 : undefined}
                  aria-hidden={isDup || undefined}
                  className="group inline-flex shrink-0 items-center gap-3 rounded-xl border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)]/90 px-4 py-2.5 text-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--vl-brand-crimson)]/60 hover:bg-[var(--vl-bg-accent)] hover:shadow-[var(--vl-shadow-xs)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)]"
                >
                  <span className="rounded-md border border-[var(--vl-border)] bg-[var(--vl-bg-surface)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--vl-brand-crimson-text)]">
                    {item.tag}
                  </span>
                  <span className="font-medium text-[var(--vl-ink-primary)]">{item.question}</span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 text-[var(--vl-ink-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--vl-brand-crimson-text)]"
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Storytelling Sections 1–3: Planes UI Architectural Bento Grid */}
      <section
        ref={conflictReveal.ref}
        data-visible={conflictReveal.visible ? "true" : "false"}
        aria-labelledby="story-tension-heading"
        className="vl-scroll-reveal space-y-4"
      >
        <SectionHeader
          title={
            <span id="story-tension-heading">
              The Core Conflict: Compatibility, Uncertainty, and Incentives
            </span>
          }
          description="What makes inter-hospital inventory sharing harder than simply shipping surplus?"
        />

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              key: "problem",
              step: "01",
              badge: "1 · The Problem",
              icon: Layers,
              stripe: "from-[var(--vl-brand-crimson)] to-[var(--vl-brand-deep)]",
              footerTag: "Uncertain stochastic demand",
              title: "Independent Stock & Uncertain Demand",
              description:
                "Each hospital holds its own eight-group blood inventory and protected reserves. Tomorrow's demand spikes arrive randomly, leaving local deficits and surpluses unevenly distributed across the region.",
            },
            {
              key: "opportunity",
              step: "02",
              badge: "2 · The Opportunity",
              icon: Network,
              stripe: "from-[var(--vl-brand-teal)] to-[var(--vl-success-fg)]",
              footerTag: "27 directed ABO/Rh channels",
              title: "Compatible Surplus Can Bridge Deficits",
              description:
                "Through directional ABO/Rh compatibility, compatible units at a surplus hospital can satisfy shortage elsewhere once local exact-match demand is met and reserve rules are respected.",
            },
            {
              key: "challenge",
              step: "03",
              badge: "3 · The Challenge",
              icon: Scale,
              stripe: "from-[var(--vl-brand-amber)] to-[var(--vl-brand-crimson)]",
              footerTag: "Incentive & withholding gap",
              title: "Costs, Penalties & Strategic Free-Riding",
              description:
                "Transfers incur transport cost and substitution penalties, and donating today raises future shortage exposure. Under open access, hospitals face a temptation to keep their own stock while relying on neighbors.",
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <Card
                key={item.key}
                style={{ "--vl-stagger-idx": idx } as CSSProperties}
                className="vl-stagger-card vl-uiverse-card group relative flex flex-col justify-between overflow-hidden rounded-2xl"
              >
                <div
                  aria-hidden="true"
                  className={`h-[3px] w-full bg-gradient-to-r ${item.stripe}`}
                />
                <CardContourBackdrop />
                <CardHeader className="relative flex-1">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--vl-border-strong)] bg-[var(--vl-bg-subtle)] text-[var(--vl-ink-primary)] shadow-[var(--vl-shadow-xs)] transition-all duration-200 group-hover:scale-105 group-hover:border-[var(--vl-brand-crimson)]/50 group-hover:bg-[var(--vl-bg-accent)] group-hover:text-[var(--vl-brand-crimson-text)]">
                      <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[var(--vl-ink-muted)]">
                        {item.step}
                      </span>
                      <Badge variant="neutral">{item.badge}</Badge>
                    </div>
                  </div>
                  <CardTitle className="text-[1.05rem]">{item.title}</CardTitle>
                  <CardDescription className="pt-1">{item.description}</CardDescription>
                </CardHeader>
                <div className="relative flex items-center justify-between border-t border-[var(--vl-divider)] bg-[var(--vl-bg-subtle)]/55 px-5 py-2.5 font-mono text-[11px] text-[var(--vl-ink-muted)]">
                  <span>{item.footerTag}</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--vl-brand-crimson)]/60" aria-hidden="true" />
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Storytelling Section 4: shadcn Analytical Pipeline Card */}
      <section
        ref={approachReveal.ref}
        data-visible={approachReveal.visible ? "true" : "false"}
        aria-labelledby="approach-heading"
        className="vl-scroll-reveal space-y-4"
      >
        <SectionHeader
          title={
            <span id="approach-heading">
              4 · The Approach: Compatibility → Optimization → Game Theory → Simulation
            </span>
          }
          description="Hospitals choose commitment strategies; the backend optimizer clears feasible transfers; game theory evaluates equilibrium efficiency."
        />

        <Card
          variant="elevated"
          className="overflow-hidden rounded-2xl border-[var(--vl-border-strong)]/65"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--vl-divider)] bg-[var(--vl-bg-subtle)]/65 px-5 py-3">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--vl-ink-muted)]">
              Analytical Solver Stack · 4 Coupled Modules
            </span>
            <Badge variant="info" size="sm">
              Deterministic + Stochastic CRN
            </Badge>
          </div>
          <CardContent className="pt-5">
            <Tabs ariaLabel="VitalLink analytical pipeline" items={APPROACH_LAYERS} />
          </CardContent>
        </Card>
      </section>

      {/* Storytelling Section 5: Complementary Emerald-Crimson Evidence Spotlight */}
      <section
        ref={evidenceReveal.ref}
        data-visible={evidenceReveal.visible ? "true" : "false"}
        aria-labelledby="evidence-heading"
        className="vl-scroll-reveal space-y-4"
      >
        <SectionHeader
          title={<span id="evidence-heading">5 · The Evidence: Reproducible Synthetic Benchmarks</span>}
          description="Inspect archived offline experiment bundles without recomputing in the browser."
        />

        <Card
          variant="default"
          className="vl-uiverse-card relative overflow-hidden rounded-2xl border-[color-mix(in_srgb,var(--vl-brand-teal)_35%,var(--vl-border))]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--vl-brand-teal)_16%,transparent)_0%,transparent_70%)] blur-xl"
          />
          <CardContent className="relative flex flex-col gap-5 pt-5 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="accent">Experiments E1–E7</Badge>
                <Badge variant="success" dot>
                  Static Archive Ready
                </Badge>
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
                size="lg"
                pill
                rightIcon={<BarChart3 className="h-4 w-4 text-[var(--vl-brand-teal)]" aria-hidden="true" />}
              >
                Inspect Published Results
              </Button>
            </Link>
          </CardContent>
        </Card>
      </section>

      <Divider label="Exploration Path & Service Status" />

      {/* Storytelling Section 6: Planes UI Workspace Directory Table */}
      <section
        ref={explorationReveal.ref}
        data-visible={explorationReveal.visible ? "true" : "false"}
        aria-labelledby="exploration-heading"
        className="vl-scroll-reveal space-y-4"
      >
        <SectionHeader
          title={<span id="exploration-heading">6 · Exploration Path Across VitalLink</span>}
          description="Every route corresponds directly to a verified layer in vitallink_core and works cleanly online or in its documented offline state."
        />

        <Table caption="VitalLink analytical workspaces and data integration paths" className="rounded-2xl shadow-[var(--vl-shadow-xs)]">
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
              <TableRow key={mod.id} className="transition-colors hover:bg-[var(--vl-bg-subtle)]/75">
                <TableCell className="font-semibold text-[var(--vl-ink-primary)]">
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
                <TableCell>
                  <code className="rounded-md border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] px-2 py-0.5 font-mono text-[11px] text-[var(--vl-ink-secondary)]">
                    {mod.plannedEndpoints}
                  </code>
                </TableCell>
                <TableCell className="text-right">
                  <Link to={mod.path}>
                    <Button variant="secondary" size="sm" pill>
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
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--vl-ink-secondary)] hover:text-[var(--vl-ink-primary)]"
              >
                <Info className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry policy</span>
              </span>
            </Tooltip>
          }
        />

        {healthQuery.isSuccess ? (
          <Card variant="default" className="rounded-2xl border-[var(--vl-success-border)]">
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
                    <Badge variant="success" dot pulse>
                      core v{healthQuery.data.core_version}
                    </Badge>
                  </div>
                  <p className="text-sm text-[var(--vl-ink-secondary)]">
                    Health probe succeeded. Interactive solver endpoints execute live against{" "}
                    <code className="font-mono text-xs">vitallink_core</code>.
                  </p>
                </div>
              </div>
              <Button variant="secondary" size="sm" pill onClick={() => void healthQuery.refetch()}>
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
          <Card variant="default" className="rounded-2xl">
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
      <Card variant="subtle" className="rounded-2xl border-[var(--vl-border-strong)] bg-[var(--vl-bg-accent)]/30">
        <CardContent className="flex items-start gap-3.5 pt-5">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[color-mix(in_srgb,var(--vl-brand-crimson)_35%,transparent)] bg-[var(--vl-bg-surface)] text-[var(--vl-brand-crimson-text)]">
            <ShieldAlert className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div className="space-y-1 text-sm">
            <div className="font-semibold text-[var(--vl-ink-primary)]">
              Clinical Boundary &amp; Synthetic Data Qualification
            </div>
            <p className="leading-relaxed text-[var(--vl-ink-secondary)]">
              VitalLink is an academic prototype using synthetic PRBC inventory and demand data
              under a simplified ABO/Rh compatibility model. It is not a clinical decision-support
              system, omits antibody screening and physical crossmatching, and must never guide
              patient transfusion care.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
