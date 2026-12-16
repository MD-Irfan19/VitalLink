import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import {
  BackendWakingState,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Dialog,
  Divider,
  EmptyState,
  ErrorState,
  Input,
  LoadingIndicator,
  PageHeader,
  SectionHeader,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tabs,
  ToggleGroup,
  Tooltip,
} from "@/design/primitives";

describe("VitalLink design system primitives", () => {
  it("renders Button variants, disabled/loading states, and handles keyboard activation", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <div>
        <Button variant="primary" onClick={onClick}>
          Execute clear
        </Button>
        <Button variant="secondary" disabled onClick={onClick}>
          Disabled action
        </Button>
        <Button variant="accent" loading>
          Solving
        </Button>
      </div>,
    );

    const activeBtn = screen.getByRole("button", { name: "Execute clear" });
    activeBtn.focus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(2);

    const disabledBtn = screen.getByRole("button", { name: "Disabled action" });
    expect(disabledBtn).toBeDisabled();

    const loadingBtn = screen.getByRole("button", { name: "Solving" });
    expect(loadingBtn).toBeDisabled();
    expect(loadingBtn).toHaveAttribute("aria-busy", "true");
  });

  it("renders ToggleGroup and supports arrow/home/end keyboard selection", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <ToggleGroup
        ariaLabel="Hospital H1 sharing strategy"
        defaultValue={0}
        onValueChange={onChange}
        options={[
          { value: 0, label: "0 (Retain)" },
          { value: 0.5, label: "0.5 (Half)" },
          { value: 1, label: "1 (Share)" },
        ]}
      />,
    );

    const radios = screen.getAllByRole("radio");
    expect(radios[0]).toHaveAttribute("aria-checked", "true");
    radios[0]?.focus();

    await user.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenLastCalledWith(0.5);
    expect(radios[1]).toHaveAttribute("aria-checked", "true");
    expect(radios[1]).toHaveFocus();

    await user.keyboard("{End}");
    expect(onChange).toHaveBeenLastCalledWith(1);
    expect(radios[2]).toHaveAttribute("aria-checked", "true");

    await user.keyboard("{Home}");
    expect(onChange).toHaveBeenLastCalledWith(0);
    expect(radios[0]).toHaveAttribute("aria-checked", "true");
  });

  it("renders Tabs and switches panels with keyboard arrows", async () => {
    const user = userEvent.setup();

    render(
      <Tabs
        ariaLabel="Model layers"
        items={[
          { id: "m1", label: "Logic", content: <p>Antigen subsets</p> },
          { id: "m2", label: "Flow", content: <p>Min-cost flow</p> },
          { id: "m3", label: "Game", content: <p>Nash equilibrium</p> },
        ]}
      />,
    );

    expect(screen.getByText("Antigen subsets")).toBeInTheDocument();
    const firstTab = screen.getByRole("tab", { name: "Logic" });
    firstTab.focus();

    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Flow" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Min-cost flow")).toBeInTheDocument();
  });

  it("renders Card, Badge, Tooltip, Table, Headers, Inputs, Feedback states, and Dialog", async () => {
    const user = userEvent.setup();

    function DialogHarness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Button onClick={() => setOpen(true)}>Open notes</Button>
          <Dialog
            open={open}
            onClose={() => setOpen(false)}
            title="Synthetic Modeling Boundary"
            description="Scope statement"
          >
            <p>Synthetic PRBC simulation only.</p>
          </Dialog>
        </>
      );
    }

    render(
      <div>
        <PageHeader
          eyebrow="Foundation"
          title="Sample Workspace"
          description="Header description"
          actions={<Badge variant="accent" dot>Active</Badge>}
        />
        <SectionHeader title="Core Card" description="Card summary" />
        <Divider label="Section" />

        <Card>
          <CardHeader>
            <CardTitle>Network Status</CardTitle>
            <CardDescription>Three hospitals</CardDescription>
          </CardHeader>
          <CardContent>
            <Tooltip content="Protected reserve units">
              <button type="button">Reserve info</button>
            </Tooltip>
          </CardContent>
          <CardFooter>
            <span>Ready</span>
          </CardFooter>
        </Card>

        <Table caption="Hospitals">
          <TableHead>
            <TableRow>
              <TableHeaderCell>Hospital</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow>
              <TableCell>H1</TableCell>
              <TableCell>
                <Badge variant="success">Configured</Badge>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>

        <Input label="Scenario name" defaultValue="baseline" hint="Synthetic label" />
        <Input label="Reserve" error="Reserve cannot be negative" defaultValue="-1" />
        <Select
          label="Mechanism"
          defaultValue="M1"
          options={[
            { value: "M0", label: "M0 Retain" },
            { value: "M1", label: "M1 Open Access" },
          ]}
        />

        <LoadingIndicator label="Checking health" />
        <Skeleton className="h-4 w-24" />
        <EmptyState title="No runs" description="Nothing generated yet." />
        <ErrorState message="Request timed out" onRetry={() => undefined} />
        <BackendWakingState attemptCount={1} maxRetries={3} onRetry={() => undefined} />
        <DialogHarness />
      </div>,
    );

    const tooltipTrigger = screen.getByRole("button", { name: "Reserve info" });
    await user.hover(tooltipTrigger);
    expect(screen.getByRole("tooltip")).toHaveTextContent("Protected reserve units");
    await user.unhover(tooltipTrigger);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

    await user.click(tooltipTrigger);
    expect(screen.getByRole("tooltip")).toHaveTextContent("Protected reserve units");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByLabelText("Scenario name")).toHaveValue("baseline");
    expect(screen.getByLabelText("Reserve")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Mechanism")).toHaveValue("M1");

    await user.click(screen.getByRole("button", { name: "Open notes" }));
    expect(screen.getByRole("dialog", { name: "Synthetic Modeling Boundary" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
