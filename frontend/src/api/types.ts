/**
 * Authoritative API contract types re-exported directly from the generated OpenAPI module.
 *
 * Never duplicate backend Pydantic models, enums, or response envelopes manually here.
 */
import type { components, operations, paths } from "@vitallink/api-types";

export type { components, operations, paths };

export type ApiSchemas = components["schemas"];

export type HealthResponse = ApiSchemas["HealthResponse"];
export type CompatResponse = ApiSchemas["CompatResponse"];
export type CompatDerivationRecord = ApiSchemas["CompatDerivationRecord"];
export type CompatTheoremRecord = ApiSchemas["CompatTheoremRecord"];
export type BloodGroupCode = CompatDerivationRecord["donor"];
export type AntigenCode = CompatDerivationRecord["donor_antigens"][number];
export type PresetsResponse = ApiSchemas["PresetsResponse"];
export type DemoPreset = ApiSchemas["DemoPreset"];
export type ClearRequest = ApiSchemas["ClearRequest"];
export type ClearResponse = ApiSchemas["ClearResponse"];
export type ClearMechanismCode = ClearRequest["mechanism"];
export type HospitalConfig = ApiSchemas["HospitalConfig"];
export type HospitalGroupQty = ApiSchemas["HospitalGroupQty"];
export type LocalSubRecord = ApiSchemas["LocalSubRecord"];
export type TransferRecord = ApiSchemas["TransferRecord"];
export type HospitalClearAttributionRecord = ApiSchemas["HospitalClearAttributionRecord"];
export type DemandScenarioConfig = ApiSchemas["DemandScenarioConfig"];
export type WeightsConfig = ApiSchemas["WeightsConfig"];
export type SharingLevel = 0 | 0.5 | 1;
export type GameSolveRequest = ApiSchemas["GameSolveRequest"];
export type GameSolveResponse = ApiSchemas["GameSolveResponse"];
export type GameMechanismCode = GameSolveRequest["mechanism"];
export type ProfilePayoffRecord = ApiSchemas["ProfilePayoffRecord"];
export type ProfilePlayerBestResponseRecord = ApiSchemas["ProfilePlayerBestResponseRecord"];
export type ProfileDeviationAlternativeRecord = ApiSchemas["ProfileDeviationAlternativeRecord"];
export type EquilibriumRecord = ApiSchemas["EquilibriumRecord"];
export type PlayerDeviationsRecord = ApiSchemas["PlayerDeviationsRecord"];
export type AlternativePayoffRecord = ApiSchemas["AlternativePayoffRecord"];
export type EfficiencyGapRecord = ApiSchemas["EfficiencyGapRecord"];
export type RegretRecord = ApiSchemas["RegretRecord"];
export type WeakDominanceRecord = ApiSchemas["WeakDominanceRecord"];
export type DominanceAlternativeStatusRecord = ApiSchemas["DominanceAlternativeStatusRecord"];
export type DominanceCounterexampleRecord = ApiSchemas["DominanceCounterexampleRecord"];
export type ProfileMetricsRecord = ApiSchemas["ProfileMetricsRecord"];
export type RepeatedRequest = ApiSchemas["RepeatedRequest"];
export type RepeatedResponse = ApiSchemas["RepeatedResponse"];
export type ScenarioGenerateRequest = ApiSchemas["ScenarioGenerateRequest"];
export type ScenarioGenerateResponse = ApiSchemas["ScenarioGenerateResponse"];
export type ExperimentListResponse = ApiSchemas["ExperimentListResponse"];
export type ExperimentDetailResponse = ApiSchemas["ExperimentDetailResponse"];
export type ExperimentSummaryRecord = ApiSchemas["ExperimentSummaryRecord"];
export type RunManifest = ApiSchemas["RunManifest"];
export type PublishedBundle = ApiSchemas["PublishedBundle"];
export type MechanismCode = ExperimentSummaryRecord["mechanisms"][number];
export type ErrorResponse = ApiSchemas["ErrorResponse"];
export type ValidationErrorDetail = ApiSchemas["ValidationErrorDetail"];
