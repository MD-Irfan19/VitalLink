import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router";

import { createVitalLinkQueryClient } from "@/api/queries";
import { Button, EmptyState } from "@/design/primitives";
import { OverviewPage } from "@/features/overview/OverviewPage";
import { PlannedRoutePage } from "@/features/placeholders/PlannedRoutePage";
import { AppShell } from "./AppShell";
import { APP_ROUTES } from "./routes";
import { ThemeProvider } from "./theme";
import type { ThemeMode } from "./themeContext";

export interface AppProvidersProps {
  queryClient?: QueryClient;
  initialTheme?: ThemeMode;
}

export function AppRoutes() {
  const plannedRoutes = APP_ROUTES.filter((r) => r.id !== "overview");

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<OverviewPage />} />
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
