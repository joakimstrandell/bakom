import type { ComponentProps } from "react";
import {
  SegmentedControl as BaseSegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { renderElement, type PartProps } from "@ui-sdk/react/primitive";
import { clsx } from "clsx";
import type { Styled } from "./types";
import styles from "./SegmentedControl.module.css";

/** Pick one of a few options. Needs an `aria-label`. */
export function SegmentedControl({
  className,
  children,
  ...props
}: Styled<ComponentProps<typeof BaseSegmentedControl>> & { children: React.ReactNode }) {
  return (
    <BaseSegmentedControl className={clsx(styles.track, styles.sliding, className)} {...props}>
      <SegmentedControlIndicator className={styles.indicator} />
      {children}
    </BaseSegmentedControl>
  );
}

export function Segment({
  className,
  ...props
}: Styled<ComponentProps<typeof SegmentedControlItem>>) {
  return <SegmentedControlItem className={clsx(styles.segment, className)} {...props} />;
}

/** The same look for navigation. Holds SegmentLinks. */
export function SegmentedNav({ className, ...props }: ComponentProps<"nav">) {
  return <nav className={clsx(styles.track, className)} {...props} />;
}

/** Marked as current with `aria-current`. Pass the router's link to `render`. */
export function SegmentLink({ className, render, ...props }: PartProps<"a">) {
  return renderElement(
    "a",
    { ...props, className: clsx(styles.segment, styles.link, className) },
    render
  );
}
