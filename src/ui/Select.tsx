import type { ComponentProps } from "react";
import {
  Select as BaseSelect,
  SelectContent as BaseContent,
  SelectItem as BaseItem,
  SelectTrigger as BaseTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import { ChevronDown } from "lucide-react";
import { clsx } from "clsx";
import type { Styled } from "./types";
import styles from "./Select.module.css";

export { SelectValue };

/** Opens as a list, or as a sheet you can swipe away on a phone. */
export function Select(props: ComponentProps<typeof BaseSelect<string>>) {
  return <BaseSelect presentation="auto" {...props} />;
}

export function SelectTrigger({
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

export function SelectContent({ className, ...props }: Styled<ComponentProps<typeof BaseContent>>) {
  return (
    <BaseContent
      align="start"
      sideOffset={6}
      className={clsx(styles.content, className)}
      {...props}
    />
  );
}

export function SelectItem({ className, ...props }: Styled<ComponentProps<typeof BaseItem>>) {
  return <BaseItem className={clsx(styles.item, className)} {...props} />;
}
