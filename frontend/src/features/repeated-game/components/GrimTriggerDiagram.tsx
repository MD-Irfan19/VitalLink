import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/design/primitives";

/**
 * Accessible SVG state-transition diagram for Model 4 Grim Trigger strategies.
 * Emphasizes the permanent, irreversible transition to stage-Nash punishment upon deviation.
 */
export function GrimTriggerDiagram() {
  return (
    <Card variant="default" data-testid="grim-trigger-diagram-card">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Grim Trigger Strategy Automaton</CardTitle>
          <Badge variant="neutral" size="sm">
            Irreversible Punishment Trigger
          </Badge>
        </div>
        <CardDescription>
          Once any hospital deviates from the cooperation target profile <code className="font-mono">a^C</code>, Grim Trigger switches permanently to stage-Nash punishment <code className="font-mono">a^P</code> for all subsequent periods.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="overflow-x-auto rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-3">
          <svg
            viewBox="0 0 760 220"
            role="img"
            aria-label="Grim Trigger strategy state machine: start in cooperation state, loop while all cooperate, transition permanently upon deviation to punishment state, and remain in punishment forever."
            className="h-auto w-full min-w-[520px]"
            data-testid="grim-trigger-svg"
          >
            <defs>
              <marker
                id="gt-arrow-coop"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--vl-success-fg)" />
              </marker>
              <marker
                id="gt-arrow-dev"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--vl-brand-crimson)" />
              </marker>
              <marker
                id="gt-arrow-ink"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--vl-ink-primary)" />
              </marker>
            </defs>

            {/* Start badge */}
            <text
              x="24"
              y="108"
              fontSize="11"
              fontWeight="600"
              fill="var(--vl-ink-secondary)"
            >
              t = 0
            </text>
            <line
              x1="56"
              y1="104"
              x2="112"
              y2="104"
              stroke="var(--vl-ink-primary)"
              strokeWidth="2"
              markerEnd="url(#gt-arrow-ink)"
            />

            {/* State 1: Cooperation */}
            <rect
              x="118"
              y="66"
              width="210"
              height="76"
              rx="10"
              fill="var(--vl-success-bg)"
              stroke="var(--vl-success-border)"
              strokeWidth="2"
            />
            <text
              x="223"
              y="95"
              textAnchor="middle"
              fontSize="13"
              fontWeight="700"
              fill="var(--vl-success-fg)"
            >
              1. Cooperate (a = a^C)
            </text>
            <text
              x="223"
              y="115"
              textAnchor="middle"
              fontSize="11"
              fill="var(--vl-ink-secondary)"
            >
              Stage payoff u_C per period
            </text>
            <text
              x="223"
              y="131"
              textAnchor="middle"
              fontSize="10"
              fill="var(--vl-ink-muted)"
            >
              Start in cooperation state
            </text>

            {/* Self-loop: no deviation */}
            <path
              d="M 185 66 C 185 20, 261 20, 261 66"
              fill="none"
              stroke="var(--vl-success-fg)"
              strokeWidth="2"
              markerEnd="url(#gt-arrow-coop)"
            />
            <text
              x="223"
              y="22"
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="600"
              fill="var(--vl-success-fg)"
            >
              No deviation detected (all play a^C)
            </text>

            {/* Irreversible transition: deviation triggers punishment */}
            <line
              x1="328"
              y1="104"
              x2="442"
              y2="104"
              stroke="var(--vl-brand-crimson)"
              strokeWidth="2.4"
              markerEnd="url(#gt-arrow-dev)"
            />
            <text
              x="385"
              y="90"
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="700"
              fill="var(--vl-brand-crimson-text)"
            >
              Deviation detected
            </text>
            <text
              x="385"
              y="122"
              textAnchor="middle"
              fontSize="10"
              fill="var(--vl-ink-secondary)"
            >
              Irreversible switch
            </text>

            {/* State 2: Permanent Punishment */}
            <rect
              x="448"
              y="66"
              width="236"
              height="76"
              rx="10"
              fill="var(--vl-bg-accent)"
              stroke="var(--vl-brand-crimson)"
              strokeWidth="2.2"
            />
            <text
              x="566"
              y="95"
              textAnchor="middle"
              fontSize="13"
              fontWeight="700"
              fill="var(--vl-brand-crimson-text)"
            >
              2. Punish Forever (a = a^P)
            </text>
            <text
              x="566"
              y="115"
              textAnchor="middle"
              fontSize="11"
              fill="var(--vl-ink-primary)"
            >
              Pure stage-Nash payoff u_P
            </text>
            <text
              x="566"
              y="131"
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="var(--vl-brand-crimson-text)"
            >
              Permanent · No forgiveness edge
            </text>

            {/* Absorbing loop: punishment continues forever */}
            <path
              d="M 526 142 C 526 190, 606 190, 606 142"
              fill="none"
              stroke="var(--vl-brand-crimson)"
              strokeWidth="2.2"
              markerEnd="url(#gt-arrow-dev)"
            />
            <text
              x="566"
              y="204"
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="600"
              fill="var(--vl-brand-crimson-text)"
            >
              All future periods τ &gt; t_dev (permanent)
            </text>
          </svg>
        </div>

        <ol className="grid grid-cols-1 gap-2 text-xs text-[var(--vl-ink-secondary)] sm:grid-cols-5">
          <li className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-surface)] p-2">
            <span className="font-semibold text-[var(--vl-ink-primary)]">1. Start:</span> Begin in cooperation (<code className="font-mono">a^C</code>).
          </li>
          <li className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-surface)] p-2">
            <span className="font-semibold text-[var(--vl-ink-primary)]">2. Sustain:</span> Continue <code className="font-mono">a^C</code> while zero deviations occur.
          </li>
          <li className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-surface)] p-2">
            <span className="font-semibold text-[var(--vl-ink-primary)]">3. Detect:</span> Any player deviating triggers retaliation.
          </li>
          <li className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-surface)] p-2">
            <span className="font-semibold text-[var(--vl-brand-crimson-text)]">4. Trigger:</span> Irreversible switch to punishment <code className="font-mono">a^P</code>.
          </li>
          <li className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-surface)] p-2">
            <span className="font-semibold text-[var(--vl-brand-crimson-text)]">5. Forever:</span> <code className="font-mono">a^P</code> repeats permanently without reset.
          </li>
        </ol>
      </CardContent>
    </Card>
  );
}
