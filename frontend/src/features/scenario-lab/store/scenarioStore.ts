import { create } from "zustand";

import type {
  BloodGroupCode,
  ClearMechanismCode,
  ClearRequest,
  DemoPreset,
  SharingLevel,
  WeightsConfig,
} from "@/api/types";
import { cloneClearRequest } from "../utils/scenarioPresentation";

export type ScenarioEditorTab = "inventory" | "demand" | "reserve" | "costs";

export interface GameHandoffNotice {
  sourceSummary: string;
  mechanism: ClearMechanismCode;
  scenarioId: string;
  scenarioName: string;
  scenarioCount: number;
  replacedExistingDraft: boolean;
}

export interface ScenarioLabState {
  presets: DemoPreset[];
  activePresetId: string | null;
  isCustomEdited: boolean;
  draftConfig: ClearRequest | null;
  activeEditorTab: ScenarioEditorTab;
  selectedHospitalId: string | null;
  selectedTransferKey: string | null;
  gameHandoffNotice: GameHandoffNotice | null;

  hydratePresets: (presets: DemoPreset[]) => void;
  selectPreset: (presetId: string) => void;
  resetActivePreset: () => void;
  loadFromGameProfile: (payload: {
    request: ClearRequest;
    sourceSummary: string;
    scenarioCount: number;
  }) => void;
  dismissGameHandoffNotice: () => void;
  setMechanism: (mechanism: ClearMechanismCode) => void;
  setHospitalSharing: (hospitalId: string, level: SharingLevel) => void;
  setAllHospitalsSharing: (level: SharingLevel) => void;
  setBloodCellValue: (
    kind: "inventory" | "demand" | "reserve",
    hospitalId: string,
    group: BloodGroupCode,
    units: number,
  ) => void;
  setTransportCost: (fromHospitalId: string, toHospitalId: string, cost: number) => void;
  setWeightValue: (key: keyof WeightsConfig, value: number) => void;
  setActiveEditorTab: (tab: ScenarioEditorTab) => void;
  setSelectedHospitalId: (hospitalId: string | null) => void;
  setSelectedTransferKey: (transferKey: string | null) => void;
  resetStore: () => void;
}

const initialState = {
  presets: [] as DemoPreset[],
  activePresetId: null as string | null,
  isCustomEdited: false,
  draftConfig: null as ClearRequest | null,
  activeEditorTab: "inventory" as ScenarioEditorTab,
  selectedHospitalId: null as string | null,
  selectedTransferKey: null as string | null,
  gameHandoffNotice: null as GameHandoffNotice | null,
};

export const useScenarioStore = create<ScenarioLabState>((set, get) => ({
  ...initialState,

  hydratePresets: (presets) => {
    const state = get();
    if (presets.length === 0) {
      set({ presets: [] });
      return;
    }

    if (state.draftConfig !== null) {
      set({ presets });
      return;
    }

    const defaultPreset = presets[0]!;
    const cloned = cloneClearRequest(defaultPreset.request);
    set({
      presets,
      activePresetId: defaultPreset.id,
      isCustomEdited: false,
      draftConfig: cloned,
      selectedHospitalId: cloned.hospitals[0]?.id ?? null,
      selectedTransferKey: null,
    });
  },

  selectPreset: (presetId) => {
    const preset = get().presets.find((p) => p.id === presetId);
    if (!preset) return;
    const cloned = cloneClearRequest(preset.request);
    set({
      activePresetId: preset.id,
      isCustomEdited: false,
      draftConfig: cloned,
      selectedHospitalId: cloned.hospitals[0]?.id ?? null,
      selectedTransferKey: null,
      gameHandoffNotice: null,
    });
  },

  resetActivePreset: () => {
    const { presets, activePresetId } = get();
    const preset = presets.find((p) => p.id === activePresetId) ?? presets[0];
    if (!preset) return;
    const cloned = cloneClearRequest(preset.request);
    set({
      activePresetId: preset.id,
      isCustomEdited: false,
      draftConfig: cloned,
      selectedHospitalId: cloned.hospitals[0]?.id ?? null,
      selectedTransferKey: null,
      gameHandoffNotice: null,
    });
  },

  loadFromGameProfile: ({ request, sourceSummary, scenarioCount }) => {
    const cloned = cloneClearRequest(request);
    const hadExisting = get().draftConfig !== null;
    set({
      activePresetId: null,
      isCustomEdited: true,
      draftConfig: cloned,
      selectedHospitalId: cloned.hospitals[0]?.id ?? null,
      selectedTransferKey: null,
      gameHandoffNotice: {
        sourceSummary,
        mechanism: cloned.mechanism,
        scenarioId: cloned.scenario.id,
        scenarioName: cloned.scenario.name || cloned.scenario.id,
        scenarioCount,
        replacedExistingDraft: hadExisting,
      },
    });
  },

  dismissGameHandoffNotice: () => set({ gameHandoffNotice: null }),

  setMechanism: (mechanism) => {
    set((state) => {
      if (!state.draftConfig) return state;
      return {
        isCustomEdited: true,
        draftConfig: {
          ...state.draftConfig,
          mechanism,
        },
      };
    });
  },

  setHospitalSharing: (hospitalId, level) => {
    set((state) => {
      if (!state.draftConfig) return state;
      if (!(hospitalId in state.draftConfig.profile)) return state;
      return {
        isCustomEdited: true,
        draftConfig: {
          ...state.draftConfig,
          profile: {
            ...state.draftConfig.profile,
            [hospitalId]: level,
          },
        },
      };
    });
  },

  setAllHospitalsSharing: (level) => {
    set((state) => {
      if (!state.draftConfig) return state;
      const nextProfile: Record<string, SharingLevel> = {};
      for (const hospital of state.draftConfig.hospitals) {
        nextProfile[hospital.id] = level;
      }
      return {
        isCustomEdited: true,
        draftConfig: {
          ...state.draftConfig,
          profile: nextProfile,
        },
      };
    });
  },

  setBloodCellValue: (kind, hospitalId, group, units) => {
    set((state) => {
      if (!state.draftConfig) return state;
      const safeUnits = Number.isFinite(units) ? units : 0;

      if (kind === "demand") {
        const existingHospitalDemand = state.draftConfig.scenario.demand?.[hospitalId] ?? {};
        return {
          isCustomEdited: true,
          draftConfig: {
            ...state.draftConfig,
            scenario: {
              ...state.draftConfig.scenario,
              demand: {
                ...(state.draftConfig.scenario.demand ?? {}),
                [hospitalId]: {
                  ...existingHospitalDemand,
                  [group]: safeUnits,
                },
              },
            },
          },
        };
      }

      return {
        isCustomEdited: true,
        draftConfig: {
          ...state.draftConfig,
          hospitals: state.draftConfig.hospitals.map((hospital) => {
            if (hospital.id !== hospitalId) return hospital;
            const currentMap =
              kind === "inventory" ? (hospital.inventory ?? {}) : (hospital.reserve ?? {});
            return {
              ...hospital,
              [kind]: {
                ...currentMap,
                [group]: safeUnits,
              },
            };
          }),
        },
      };
    });
  },

  setTransportCost: (fromHospitalId, toHospitalId, cost) => {
    if (fromHospitalId === toHospitalId) return;
    set((state) => {
      if (!state.draftConfig) return state;
      const safeCost = Number.isFinite(cost) ? cost : 0;
      const currentCosts = state.draftConfig.transport_costs ?? {};
      return {
        isCustomEdited: true,
        draftConfig: {
          ...state.draftConfig,
          transport_costs: {
            ...currentCosts,
            [fromHospitalId]: {
              ...(currentCosts[fromHospitalId] ?? {}),
              [toHospitalId]: safeCost,
            },
          },
        },
      };
    });
  },

  setWeightValue: (key, value) => {
    set((state) => {
      if (!state.draftConfig) return state;
      const safeVal = Number.isFinite(value) ? value : 0;
      return {
        isCustomEdited: true,
        draftConfig: {
          ...state.draftConfig,
          weights: {
            ...state.draftConfig.weights,
            [key]: safeVal,
          },
        },
      };
    });
  },

  setActiveEditorTab: (tab) => set({ activeEditorTab: tab }),
  setSelectedHospitalId: (hospitalId) => set({ selectedHospitalId: hospitalId }),
  setSelectedTransferKey: (transferKey) => set({ selectedTransferKey: transferKey }),
  resetStore: () => set({ ...initialState }),
}));
