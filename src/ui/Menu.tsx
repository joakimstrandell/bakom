import type { ComponentProps } from "react";
import {
  Menu as BaseMenu,
  MenuContent as BaseContent,
  MenuItem as BaseItem,
  MenuTrigger,
} from "@ui-sdk/react/menu";
import { clsx } from "clsx";
import type { Styled } from "./types";
import styles from "./Menu.module.css";

export { MenuTrigger };

/** A few actions behind one button. A sheet you can swipe away on a phone. */
export function Menu(props: ComponentProps<typeof BaseMenu>) {
  return <BaseMenu presentation="auto" {...props} />;
}

export function MenuContent({ className, ...props }: Styled<ComponentProps<typeof BaseContent>>) {
  return (
    <BaseContent
      align="end"
      sideOffset={6}
      className={clsx(styles.content, className)}
      {...props}
    />
  );
}

export function MenuItem({ className, ...props }: Styled<ComponentProps<typeof BaseItem>>) {
  return <BaseItem className={clsx(styles.item, className)} {...props} />;
}
