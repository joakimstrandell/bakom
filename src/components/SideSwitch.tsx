import { useTranslation } from "react-i18next";
import { SIDES, type Side } from "../lib/sides";
import { Segment, SegmentedControl } from "../ui";

type SideSwitchProps = {
  value: Side;
  onChange: (side: Side) => void;
  className?: string;
};

/** Switches the list and the map between the people's and the critics' scores. */
export function SideSwitch({ value, onChange, className }: SideSwitchProps) {
  const { t } = useTranslation();
  return (
    <SegmentedControl
      aria-label={t("sides.label")}
      value={value}
      onValueChange={(next) => next && onChange(next as Side)}
      className={className}
    >
      {SIDES.map((side) => (
        <Segment key={side} value={side}>
          {t(`sides.${side}`)}
        </Segment>
      ))}
    </SegmentedControl>
  );
}
