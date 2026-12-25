import type { ComponentProps } from "react";
import { clsx } from "clsx";
import styles from "./Badge.module.css";

export type BadgeProps = ComponentProps<"span"> & {
  variant?: "highlight" | "fresh" | "hot" | "count";
};

export function Badge({ variant = "highlight", className, ...props }: BadgeProps) {
  return <span className={clsx(styles.badge, styles[variant], className)} {...props} />;
}
