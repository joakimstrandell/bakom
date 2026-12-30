import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { MapPin } from "lucide-react";
import type { VenueSummary } from "../types";
import { REGIONS, type RegionFilter } from "../lib/regions";
import { Select, SelectContent, SelectItem, SelectTrigger, Text } from "../ui";

type RegionSelectProps = {
  value: RegionFilter;
  onChange: (region: RegionFilter) => void;
  venues: VenueSummary[];
};

export function RegionSelect({ value, onChange, venues }: RegionSelectProps) {
  const { t } = useTranslation();
  const counts = useMemo(() => {
    const result: Partial<Record<RegionFilter, number>> = { all: venues.length };
    for (const { metroRegion } of venues) {
      if (metroRegion) result[metroRegion] = (result[metroRegion] ?? 0) + 1;
    }
    return result;
  }, [venues]);

  const name = t(`regions.${value}`);
  return (
    <Select value={value} onValueChange={(next) => next && onChange(next as RegionFilter)}>
      <SelectTrigger aria-label={`${t("header.region")}: ${name}`}>
        <MapPin aria-hidden />
        {name}
      </SelectTrigger>
      <SelectContent aria-label={t("header.region")}>
        {REGIONS.map(({ id }) => (
          <SelectItem key={id} value={id} label={t(`regions.${id}`)}>
            {t(`regions.${id}`)}
            <Text variant="caption" muted render={<span />}>
              {counts[id] ?? 0}
            </Text>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
