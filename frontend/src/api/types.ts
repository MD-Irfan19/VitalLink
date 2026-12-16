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
export type ClearRequest = ApiSchemas["ClearRequest"];
export type ClearResponse = ApiSchemas["ClearResponse"];
export type GameSolveRequest = ApiSchemas["GameSolveRequest"];
export type GameSolveResponse = ApiSchemas["GameSolveResponse"];
export type RepeatedRequest = ApiSchemas["RepeatedRequest"];
export type RepeatedResponse = ApiSchemas["RepeatedResponse"];
export type ScenarioGenerateRequest = ApiSchemas["ScenarioGenerateRequest"];
export type ScenarioGenerateResponse = ApiSchemas["ScenarioGenerateResponse"];
export type ExperimentListResponse = ApiSchemas["ExperimentListResponse"];
export type ExperimentDetailResponse = ApiSchemas["ExperimentDetailResponse"];
export type ExperimentSummaryRecord = ApiSchemas["ExperimentSummaryRecord"];
export type ErrorResponse = ApiSchemas["ErrorResponse"];
export type ValidationErrorDetail = ApiSchemas["ValidationErrorDetail"];
