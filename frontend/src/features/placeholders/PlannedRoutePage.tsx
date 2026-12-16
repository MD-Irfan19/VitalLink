import { ArrowLeft, Construction } from "lucide-react";
import { Link } from "react-router";

import type { NavRouteSpec } from "@/app/routes";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  PageHeader,
} from "@/design/primitives";

export interface PlannedRoutePageProps {
  route: NavRouteSpec;
}

export function PlannedRoutePage({ route }: PlannedRoutePageProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Phase ${route.stage} · Planned Workspace`}
        title={route.label}
        description={route.description}
        actions={
          <Badge variant="warning" dot>
            Under Development ({route.stage})
          </Badge>
        }
      />

      <EmptyState
        title={`${route.label} will be implemented in Phase ${route.stage}`}
        description="Per the Phase 8A scope boundary, interactive solvers, charts, and fabricated placeholder metrics are intentionally omitted until backend integration is wired in this stage."
        action={
          <Link to="/">
            <Button
              variant="secondary"
              leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
            >
              Return to Overview
            </Button>
          </Link>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--vl-ink-secondary)]">
              <Construction className="h-4 w-4 text-[var(--vl-brand-crimson-text)]" aria-hidden="true" />
              <span>Integration Target</span>
            </div>
            <CardTitle>Planned Data Path</CardTitle>
            <CardDescription>{route.dataPath}</CardDescription>
          </CardHeader>
          <CardContent className="text-xs font-mono text-[var(--vl-ink-secondary)]">
            {route.plannedEndpoints}
          </CardContent>
        </Card>

        <Card variant="subtle">
          <CardHeader>
            <CardTitle>Design &amp; Correctness Guarantee</CardTitle>
            <CardDescription>
              All outputs rendered here in Phase {route.stage} will trace directly to generated
              OpenAPI schemas or published experiment bundles—zero client-side math duplication.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}
