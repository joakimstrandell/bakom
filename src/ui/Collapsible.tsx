import type { ComponentProps } from "react";
import {
  Collapsible,
  CollapsiblePanel as BasePanel,
  CollapsibleTrigger as BaseTrigger,
} from "@ui-sdk/react/collapsible";
import { ChevronDown } from "lucide-react";
import { clsx } from "clsx";
import type { Styled } from "./types";
import styles from "./Collapsible.module.css";

export { Collapsible };

export function CollapsibleTrigger({
  className,
  children,
  ...props
}: Styled<ComponentProps<typeof BaseTrigger>> & { children: React.ReactNode }) {
  return (
    <BaseTrigger className={clsx(styles.trigger, className)} {...props}>
      {children}
      <ChevronDown aria-hidden className={styles.chevron} />
    </BaseTrigger>
  );
}

export function CollapsiblePanel({
  className,
  children,
  ...props
}: Styled<ComponentProps<typeof BasePanel>> & { children: React.ReactNode }) {
  return (
    <BasePanel className={styles.panel} {...props}>
      <div className={className}>{children}</div>
    </BasePanel>
  );
}
