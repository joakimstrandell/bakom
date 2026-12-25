import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Coffee, Moon, Sun } from "lucide-react";
import type { MichelinDistinction, WhiteGuideClassification } from "../types";
import type { DataMode } from "../data/categories";
import { RANGE_DEFAULTS } from "../hooks/useFilters";
import type { FilterState, FilterAction, RangeFilterKey } from "../hooks/useFilters";
import { cuisineLabel } from "../lib/cuisines";
import type { MealType } from "../lib/isOpen";
import { isRangeActive, type AvailabilityFilter } from "../lib/filters";
import type { ScoreKind } from "../lib/sorting";
import type { UpcomingFilter } from "../lib/upcoming";
import {
  Badge,
  Button,
  Chip,
  ChipGroup,
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
  PanelBody,
  PanelFooter,
  PanelHeader,
  PanelTitle,
  RangeSlider,
  Section,
  Text,
  useIsDesktop,
} from "../ui";
import styles from "./Filters.module.css";

const PRICES = [
  { value: "budget", label: "€" },
  { value: "mellan", label: "€€" },
  { value: "lyx", label: "€€€" },
] as const;

const MICHELIN_RESTAURANT_OPTIONS: { key: MichelinDistinction; symbol?: string }[] = [
  { key: "selected" },
  { key: "bib_gourmand" },
  { key: "1_star", symbol: "★" },
  { key: "2_star", symbol: "★★" },
  { key: "3_star", symbol: "★★★" },
];

const MICHELIN_HOTEL_OPTIONS: { key: MichelinDistinction; symbol?: string }[] = [
  { key: "selected" },
  { key: "1_key", symbol: "🔑" },
  { key: "2_key", symbol: "🔑🔑" },
  { key: "3_key", symbol: "🔑🔑🔑" },
];

const WG_KEYS: WhiteGuideClassification[] = [
  "recommended",
  "good_class",
  "very_good_class",
  "master_class",
  "global_master_class",
];

const MEAL_OPTIONS: { key: MealType; icon: typeof Coffee }[] = [
  { key: "breakfast", icon: Coffee },
  { key: "lunch", icon: Sun },
  { key: "dinner", icon: Moon },
];

const AVAILABILITY_OPTIONS: AvailabilityFilter[] = ["openNow", "opensToday"];

type RangeOption = { key: RangeFilterKey; label: string; step: number };

/** Newspapers and guides rate restaurants only */
const RESTAURANT_RANGES: RangeOption[] = [
  { key: "svd", label: "SvD", step: 1 },
  { key: "dn", label: "DN", step: 1 },
  { key: "di", label: "DI Weekend", step: 1 },
  { key: "falstaff", label: "Falstaff", step: 5 },
  { key: "krogguiden", label: "Krogguiden", step: 0.1 },
];

const UPCOMING_OPTIONS: UpcomingFilter[] = ["new", "trending"];

const COMMON_RANGES: RangeOption[] = [
  { key: "thatsup", label: "Thatsup", step: 0.1 },
  { key: "google", label: "Google", step: 0.1 },
];

const SHOWING_KEYS: Record<DataMode, string> = {
  restaurants: "filters.showing",
  bars: "filters.showing_bars",
  fika: "filters.showing_fika",
  hotels: "filters.showing_hotels",
};

type FiltersProps = {
  state: FilterState;
  dispatch: React.Dispatch<FilterAction>;
  onClose: () => void;
  total: number;
  filtered: number;
  hasActiveFilters: boolean;
  dataMode: DataMode;
  scoreKind: ScoreKind;
  cuisines: string[];
};

export default function Filters({
  state,
  dispatch,
  onClose,
  total,
  filtered,
  hasActiveFilters,
  dataMode,
  scoreKind,
  cuisines,
}: FiltersProps) {
  const { t } = useTranslation();
  const desktop = useIsDesktop();
  const isFika = dataMode === "fika";
  const isRestaurants = dataMode === "restaurants";
  const isFoodOrDrink = isRestaurants || dataMode === "bars";

  const ranges = isRestaurants ? [...RESTAURANT_RANGES, ...COMMON_RANGES] : COMMON_RANGES;
  const activeRanges = ranges.filter(({ key }) => {
    const { min, max } = RANGE_DEFAULTS[key];
    return isRangeActive(state[key], min, max);
  }).length;

  const range = ({ key, label, step }: RangeOption) => (
    <RangeSlider
      key={key}
      label={label}
      minLabel={t("filters.lowest", { name: label })}
      maxLabel={t("filters.highest", { name: label })}
      value={state[key]}
      min={RANGE_DEFAULTS[key].min}
      max={RANGE_DEFAULTS[key].max}
      step={step}
      format={step < 1 ? (value) => value.toFixed(1) : undefined}
      onCommit={(next) => dispatch({ type: "SET_RANGE", payload: { key, range: next } })}
    />
  );

  return (
    <>
      <PanelHeader closeLabel={t("filters.close_aria")}>
        <PanelTitle>{t("filters.title")}</PanelTitle>
        <Text
          muted
          role="status"
          dangerouslySetInnerHTML={{
            __html: t(SHOWING_KEYS[dataMode], { count: filtered, total }),
          }}
        />
      </PanelHeader>

      <PanelBody>
        <ChipSection title={t("upcoming.title")} selected={state.selectedUpcoming}>
          {UPCOMING_OPTIONS.map((key) => (
            <Chip
              key={key}
              value={key}
              onPressedChange={() => dispatch({ type: "TOGGLE_UPCOMING", payload: key })}
            >
              {t(`upcoming.${key}`)}
            </Chip>
          ))}
        </ChipSection>

        {isRestaurants && (
          <ChipSection title={t("filters.availability")} selected={state.selectedAvailability}>
            {AVAILABILITY_OPTIONS.map((key) => (
              <Chip
                key={key}
                value={key}
                onPressedChange={() => dispatch({ type: "TOGGLE_AVAILABILITY", payload: key })}
              >
                {t(`filters.${key}`)}
              </Chip>
            ))}
          </ChipSection>
        )}

        {isRestaurants && (
          <ChipSection title={t("filters.mealType")} selected={state.selectedMeals}>
            {MEAL_OPTIONS.map(({ key, icon: Icon }) => (
              <Chip
                key={key}
                value={key}
                onPressedChange={() => dispatch({ type: "TOGGLE_MEAL", payload: key })}
              >
                <Icon aria-hidden />
                {t(`filters.${key}`)}
              </Chip>
            ))}
          </ChipSection>
        )}

        {isFoodOrDrink && (
          <ChipSection title={t("filters.price")} selected={state.selectedPrices}>
            {PRICES.map(({ value, label }) => (
              <Chip
                key={value}
                value={value}
                aria-label={t(`price.${value}`)}
                onPressedChange={() => dispatch({ type: "TOGGLE_PRICE", payload: value })}
              >
                {label}
              </Chip>
            ))}
          </ChipSection>
        )}

        {isFoodOrDrink && cuisines.length > 0 && (
          <ChipSection title={t("filters.cuisine")} selected={state.selectedCuisines}>
            {cuisines.map((key) => (
              <Chip
                key={key}
                value={key}
                onPressedChange={() => dispatch({ type: "TOGGLE_CUISINE", payload: key })}
              >
                {cuisineLabel(key, t)}
              </Chip>
            ))}
          </ChipSection>
        )}

        <Section>{range({ key: "score", label: t(`sort.${scoreKind}_score`), step: 5 })}</Section>

        {!isFika && (
          <ChipSection title="Michelin" selected={state.selectedMichelin}>
            {(dataMode === "hotels" ? MICHELIN_HOTEL_OPTIONS : MICHELIN_RESTAURANT_OPTIONS).map(
              ({ key, symbol }) => (
                <Chip
                  key={key}
                  value={key}
                  aria-label={symbol && t(`michelin.${key}`)}
                  onPressedChange={() => dispatch({ type: "TOGGLE_MICHELIN", payload: key })}
                >
                  {symbol ?? t(`michelin.${key}`)}
                </Chip>
              )
            )}
          </ChipSection>
        )}

        {!isFika && (
          <ChipSection title="White Guide" selected={state.selectedWhiteGuide}>
            {WG_KEYS.map((key) => (
              <Chip
                key={key}
                value={key}
                onPressedChange={() => dispatch({ type: "TOGGLE_WHITEGUIDE", payload: key })}
              >
                {t(`whiteguide.${key}`)}
              </Chip>
            ))}
          </ChipSection>
        )}

        <Section>
          <Collapsible defaultOpen={activeRanges > 0}>
            <CollapsibleTrigger>
              <span>
                <Text variant="heading" render={<span />}>
                  {t("filters.sources")}
                </Text>
                <Text variant="caption" muted render={<span />} className={styles.hint}>
                  {t("filters.sources_hint")}
                </Text>
              </span>
              {activeRanges > 0 && <Badge variant="count">{activeRanges}</Badge>}
            </CollapsibleTrigger>
            <CollapsiblePanel className={styles.ranges}>{ranges.map(range)}</CollapsiblePanel>
          </Collapsible>
        </Section>
      </PanelBody>

      {(hasActiveFilters || !desktop) && (
        <PanelFooter>
          <Button
            variant="outline"
            size="lg"
            disabled={!hasActiveFilters}
            onClick={() => dispatch({ type: "CLEAR_ALL" })}
            className={desktop ? styles.grow : undefined}
          >
            {desktop ? t("filters.clear") : t("filters.clear_short")}
          </Button>
          {!desktop && (
            <Button size="lg" onClick={onClose} className={styles.grow}>
              {t("filters.show", { count: filtered })}
            </Button>
          )}
        </PanelFooter>
      )}
    </>
  );
}

function ChipSection({
  title,
  selected,
  children,
}: {
  title: string;
  selected: Set<string>;
  children: ReactNode;
}) {
  return (
    <Section title={title}>
      <ChipGroup aria-label={title} value={[...selected]}>
        {children}
      </ChipGroup>
    </Section>
  );
}
