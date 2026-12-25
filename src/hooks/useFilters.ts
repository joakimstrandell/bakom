import { useReducer, useMemo } from "react";
import type { RankedVenue } from "../lib/sorting";
import type { MichelinDistinction, WhiteGuideClassification } from "../types";
import {
  filterRestaurants,
  isRangeActive,
  DEFAULT_FILTERS,
  type FilterState,
  type Range,
  type AvailabilityFilter,
} from "../lib/filters";
import type { MealType } from "../lib/isOpen";
import type { UpcomingFilter } from "../lib/upcoming";

// ─── Action Types ────────────────────────────────────────────────

export type RangeFilterKey =
  | "score"
  | "krogguiden"
  | "google"
  | "svd"
  | "di"
  | "falstaff"
  | "thatsup"
  | "dn";

export type FilterAction =
  | { type: "TOGGLE_CUISINE"; payload: string }
  | { type: "TOGGLE_PRICE"; payload: string }
  | { type: "SET_SEARCH"; payload: string }
  | { type: "SET_RANGE"; payload: { key: RangeFilterKey; range: Range } }
  | { type: "TOGGLE_MICHELIN"; payload: MichelinDistinction }
  | { type: "TOGGLE_WHITEGUIDE"; payload: WhiteGuideClassification }
  | { type: "TOGGLE_MEAL"; payload: MealType }
  | { type: "TOGGLE_AVAILABILITY"; payload: AvailabilityFilter }
  | { type: "TOGGLE_UPCOMING"; payload: UpcomingFilter }
  | { type: "CLEAR_ALL" };

// ─── Reducer ─────────────────────────────────────────────────────

function toggleSetItem<T>(set: Set<T>, item: T): Set<T> {
  const next = new Set(set);
  if (next.has(item)) {
    next.delete(item);
  } else {
    next.add(item);
  }
  return next;
}

function filterReducer(state: FilterState, action: FilterAction): FilterState {
  switch (action.type) {
    case "TOGGLE_CUISINE":
      return {
        ...state,
        selectedCuisines: toggleSetItem(state.selectedCuisines, action.payload),
      };

    case "TOGGLE_PRICE":
      return {
        ...state,
        selectedPrices: toggleSetItem(state.selectedPrices, action.payload),
      };

    case "SET_SEARCH":
      return {
        ...state,
        searchQuery: action.payload,
      };

    case "SET_RANGE":
      return {
        ...state,
        [action.payload.key]: action.payload.range,
      };

    case "TOGGLE_MICHELIN":
      return {
        ...state,
        selectedMichelin: toggleSetItem(state.selectedMichelin, action.payload),
      };

    case "TOGGLE_WHITEGUIDE":
      return {
        ...state,
        selectedWhiteGuide: toggleSetItem(state.selectedWhiteGuide, action.payload),
      };

    case "TOGGLE_MEAL":
      return {
        ...state,
        selectedMeals: toggleSetItem(state.selectedMeals, action.payload),
      };

    case "TOGGLE_AVAILABILITY":
      return {
        ...state,
        selectedAvailability: toggleSetItem(state.selectedAvailability, action.payload),
      };

    case "TOGGLE_UPCOMING":
      return {
        ...state,
        selectedUpcoming: toggleSetItem(state.selectedUpcoming, action.payload),
      };

    case "CLEAR_ALL":
      return {
        ...DEFAULT_FILTERS,
        // Create fresh Set instances with explicit types
        selectedCuisines: new Set<string>(),
        selectedPrices: new Set<string>(),
        selectedMichelin: new Set<MichelinDistinction>(),
        selectedWhiteGuide: new Set<WhiteGuideClassification>(),
        selectedMeals: new Set<MealType>(),
        selectedAvailability: new Set<AvailabilityFilter>(),
        selectedUpcoming: new Set<UpcomingFilter>(),
      };

    default:
      return state;
  }
}

// ─── Default Range Bounds (for checking if filter is active) ────

export const RANGE_DEFAULTS: Record<RangeFilterKey, { min: number; max: number }> = {
  score: { min: 0, max: 100 },
  krogguiden: { min: 0, max: 5 },
  google: { min: 0, max: 5 },
  svd: { min: 0, max: 6 },
  di: { min: 0, max: 25 },
  falstaff: { min: 0, max: 100 },
  thatsup: { min: 0, max: 5 },
  dn: { min: 0, max: 5 },
};

// ─── Hook ────────────────────────────────────────────────────────

export function useFilters(restaurants: RankedVenue[]) {
  const [state, dispatch] = useReducer(filterReducer, {
    ...DEFAULT_FILTERS,
    // Create fresh Set instances with explicit types
    selectedCuisines: new Set<string>(),
    selectedPrices: new Set<string>(),
    selectedMichelin: new Set<MichelinDistinction>(),
    selectedWhiteGuide: new Set<WhiteGuideClassification>(),
    selectedMeals: new Set<MealType>(),
    selectedAvailability: new Set<AvailabilityFilter>(),
    selectedUpcoming: new Set<UpcomingFilter>(),
  });

  // Filter restaurants based on current state
  const filtered = useMemo(() => filterRestaurants(restaurants, state), [restaurants, state]);

  // Count active filters for badge display
  const activeFilterCount = useMemo(() => {
    let count = state.selectedCuisines.size + state.selectedPrices.size;

    // Check each range filter
    for (const key of Object.keys(RANGE_DEFAULTS) as RangeFilterKey[]) {
      const defaults = RANGE_DEFAULTS[key];
      if (isRangeActive(state[key], defaults.min, defaults.max)) {
        count++;
      }
    }

    count += state.selectedMichelin.size;
    count += state.selectedWhiteGuide.size;
    count += state.selectedMeals.size;
    count += state.selectedAvailability.size;
    count += state.selectedUpcoming.size;

    return count;
  }, [state]);

  // Check if any filters are active (for showing clear button)
  const hasActiveFilters = activeFilterCount > 0 || state.searchQuery.length > 0;

  return {
    state,
    dispatch,
    filtered,
    activeFilterCount,
    hasActiveFilters,
  };
}

export type { FilterState, Range };
