import type { ComponentProps } from "react";
import { Toggle, ToggleGroup } from "@ui-sdk/react/toggle";
import { clsx } from "clsx";
import type { Styled } from "./types";
import styles from "./Chip.module.css";

/** Chips that share one tab stop. Arrow keys move between them. Needs a name. */
export function ChipGroup({ className, ...props }: Styled<ComponentProps<typeof ToggleGroup>>) {
  return <ToggleGroup multiple className={clsx(styles.group, className)} {...props} />;
}

/** One on/off choice. Inside a ChipGroup, give it a `value`. */
export function Chip({ className, ...props }: Styled<ComponentProps<typeof Toggle>>) {
  return <Toggle className={clsx(styles.chip, className)} {...props} />;
}
