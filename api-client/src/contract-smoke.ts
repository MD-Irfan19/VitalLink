/**
 * Compile-time smoke verification of generated OpenAPI TypeScript contracts.
 *
 * Uses generated types strictly without manually duplicating API interfaces.
 */

import type { components, paths } from "./generated/openapi";

type Schemas = components["schemas"];

type AssertAssignable<TExpected, TActual extends TExpected> = TActual;
type AssertHasCoreVersion<T extends { core_version: string }> = T;

// Verify all 9 API routes exist with expected HTTP methods.
export type RouteContracts = {
  health: paths["/health"]["get"];
  compat: paths["/api/compat"]["get"];
  presets: paths["/api/presets"]["get"];
  clear: paths["/api/clear"]["post"];
  gameSolve: paths["/api/game/solve"]["post"];
  repeated: paths["/api/repeated"]["post"];
  scenariosGenerate: paths["/api/scenarios/generate"]["post"];
  experimentsList: paths["/api/experiments"]["get"];
  experimentsDetail: paths["/api/experiments/{run_id}"]["get"];
};

// Verify every response envelope carries core_version.
export type ResponseEnvelopes = [
  AssertHasCoreVersion<Schemas["HealthResponse"]>,
  AssertHasCoreVersion<Schemas["CompatResponse"]>,
  AssertHasCoreVersion<Schemas["PresetsResponse"]>,
  AssertHasCoreVersion<Schemas["ClearResponse"]>,
  AssertHasCoreVersion<Schemas["GameSolveResponse"]>,
  AssertHasCoreVersion<Schemas["RepeatedResponse"]>,
  AssertHasCoreVersion<Schemas["ScenarioGenerateResponse"]>,
  AssertHasCoreVersion<Schemas["ExperimentListResponse"]>,
  AssertHasCoreVersion<Schemas["ExperimentDetailResponse"]>,
  AssertHasCoreVersion<Schemas["ErrorResponse"]>,
];

// Verify mechanism literal subsets and nullable/optional response shapes.
export type ClearMechOk = AssertAssignable<"M0" | "M1" | "M2" | "M3-pool", Schemas["ClearRequest"]["mechanism"]>;
export type GameMechOk = AssertAssignable<"M1" | "M2", Schemas["GameSolveRequest"]["mechanism"]>;
export type ClearTransferShape = Schemas["ClearResponse"]["transfers"][number];
export type ClearAttributionShape = Schemas["ClearResponse"]["hospital_attributions"][number];
export type GameEpsilonNullable = AssertAssignable<
  Schemas["RegretRecord"] | null | undefined,
  Schemas["GameSolveResponse"]["epsilon_fallback"]
>;
export type ThresholdNullable = AssertAssignable<
  number | null | undefined,
  Schemas["GrimTriggerThresholdRecord"]["threshold"]
>;
export type ScenarioRequestContract = Schemas["ScenarioGenerateRequest"];
export type RepeatedRequestContract = Schemas["RepeatedRequest"];
export type ValidationDetailContract = Schemas["ValidationErrorDetail"];
export type ErrorResponse422 = paths["/api/clear"]["post"]["responses"][422]["content"]["application/json"];
export type ErrorResponse500 = paths["/api/clear"]["post"]["responses"][500]["content"]["application/json"];
export type ErrorResponse504 = paths["/api/clear"]["post"]["responses"][504]["content"]["application/json"];
