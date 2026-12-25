import { useState } from "react";
import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
} from "@ui-sdk/react/slider";
import { clsx } from "clsx";
import styles from "./RangeSlider.module.css";

export type RangeValue = { min: number; max: number };

export type RangeSliderProps = {
  /** Names the slider, and is shown above it. */
  label: string;
  minLabel: string;
  maxLabel: string;
  value: RangeValue;
  min: number;
  max: number;
  step: number;
  format?: (value: number) => string;
  /** Runs when a drag or key press ends, not on every step. */
  onCommit: (value: RangeValue) => void;
  className?: string;
};

/** Two thumbs on one track, for a lowest and a highest value. */
export function RangeSlider({
  label,
  minLabel,
  maxLabel,
  value,
  min,
  max,
  step,
  format = String,
  onCommit,
  className,
}: RangeSliderProps) {
  const [draft, setDraft] = useState<[number, number] | null>(null);
  const [low, high] = draft ?? [value.min, value.max];
  const narrowed = low > min || high < max;

  return (
    <Slider
      aria-label={label}
      value={[low, high]}
      min={min}
      max={max}
      step={step}
      format={format}
      thumbAlignment="edge"
      onValueChange={(next) => setDraft([next[0], next[1]])}
      onValueCommit={(next) => {
        setDraft(null);
        onCommit({ min: next[0], max: next[1] });
      }}
      className={clsx(styles.slider, className)}
    >
      <div className={styles.header} aria-hidden>
        <span className={styles.label}>{label}</span>
        <span className={styles.value} data-narrowed={narrowed || undefined}>
          {format(low)}–{format(high)}
        </span>
      </div>
      <SliderControl className={styles.control}>
        <SliderTrack className={styles.track}>
          <SliderIndicator className={styles.indicator} />
          <SliderThumb index={0} aria-label={minLabel} className={styles.thumb} />
          <SliderThumb index={1} aria-label={maxLabel} className={styles.thumb} />
        </SliderTrack>
      </SliderControl>
    </Slider>
  );
}
