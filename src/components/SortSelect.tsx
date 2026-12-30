import { useTranslation } from "react-i18next";
import { ArrowDownWideNarrow } from "lucide-react";
import { SORT_OPTIONS, type SortOption } from "../lib/sorting";
import { Select, SelectContent, SelectItem, SelectTrigger, Text } from "../ui";

type SortSelectProps = {
  value: SortOption;
  onChange: (sort: SortOption) => void;
  distanceDisabled: boolean;
};

/** Chooses which score to rank by, or another order. */
export function SortSelect({ value, onChange, distanceDisabled }: SortSelectProps) {
  const { t } = useTranslation();
  const name = t(`sort.${value}`);
  return (
    <Select value={value} onValueChange={(next) => next && onChange(next as SortOption)}>
      <SelectTrigger aria-label={`${t("sort.label")}: ${name}`}>
        <ArrowDownWideNarrow aria-hidden />
        {name}
      </SelectTrigger>
      <SelectContent aria-label={t("sort.label")}>
        {SORT_OPTIONS.map((option) => (
          <SelectItem
            key={option}
            value={option}
            label={t(`sort.${option}`)}
            disabled={option === "distance" && distanceDisabled}
          >
            {t(`sort.${option}`)}
            <Text variant="caption" muted render={<span />}>
              {t(`sort.${option}_hint`)}
            </Text>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
