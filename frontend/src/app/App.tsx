import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { Suspense, lazy, useState } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router";

import { createVitalLinkQueryClient } from "@/api/queries";
import { Button, Card, CardContent, EmptyState, LoadingIndicator } from "@/design/primitives";
import { OverviewPage } from "@/features/overview/OverviewPage";
import { AppShell } from "./AppShell";
import { RouteMetadataSync } from "./metadata";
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
const MethodologyPage = lazy(
  () => import("@/features/methodology/MethodologyPage"),
);

export interface AppProvidersProps {
  queryClient?: QueryClient;
  initialTheme?: ThemeMode;
}

export function AppRoutes() {
  return (
    <AppShell>
      <RouteMetadataSync />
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
          <Route path="/methodology" element={<MethodologyPage />} />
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
