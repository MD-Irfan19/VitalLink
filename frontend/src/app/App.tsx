import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { Suspense, lazy, useState } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router";

import { createVitalLinkQueryClient } from "@/api/queries";
import { Button, Card, CardContent, EmptyState, LoadingIndicator } from "@/design/primitives";
import { OverviewPage } from "@/features/overview/OverviewPage";
import { PlannedRoutePage } from "@/features/placeholders/PlannedRoutePage";
import { AppShell } from "./AppShell";
import { APP_ROUTES } from "./routes";
import { ThemeProvider } from "./theme";
import type { ThemeMode } from "./themeContext";

const LogicExplorerPage = lazy(
  () => import("@/features/logic-explorer/LogicExplorerPage"),
);
const ScenarioLabPage = lazy(
  () => import("@/features/scenario-lab/ScenarioLabPage"),
);
const GameExplorerPage = lazy(
  () => import("@/features/game-explorer/GameExplorerPage"),
);
const ResultsPage = lazy(
  () => import("@/features/results/ResultsPage"),
);

export interface AppProvidersProps {
  queryClient?: QueryClient;
  initialTheme?: ThemeMode;
}

export function AppRoutes() {
  const plannedRoutes = APP_ROUTES.filter(
    (r) =>
      r.id !== "overview" &&
      r.id !== "logic" &&
      r.id !== "lab" &&
      r.id !== "game" &&
      r.id !== "results",
  );

  return (
    <AppShell>
      <Suspense
        fallback={
          <Card>
            <CardContent className="pt-5">
              <LoadingIndicator label="Loading workspace…" />
            </CardContent>
          </Card>
        }
      >
        <Routes>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/logic" element={<LogicExplorerPage />} />
          <Route path="/lab" element={<ScenarioLabPage />} />
          <Route path="/game" element={<GameExplorerPage />} />
          <Route path="/results" element={<ResultsPage />} />
          {plannedRoutes.map((route) => (
            <Route
              key={route.id}
              path={route.path}
              element={<PlannedRoutePage route={route} />}
            />
          ))}
          <Route
            path="*"
            element={
              <EmptyState
                title="Route not found"
                description="The requested VitalLink workspace path does not exist."
                action={
                  <Link to="/">
                    <Button variant="primary">Go to Overview</Button>
                  </Link>
                }
              />
            }
          />
        </Routes>
      </Suspense>
    </AppShell>
  );
}

export function App({ queryClient: injectedClient, initialTheme }: AppProvidersProps) {
  const [queryClient] = useState(() => injectedClient ?? createVitalLinkQueryClient());

  return (
    <ThemeProvider initialTheme={initialTheme}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
