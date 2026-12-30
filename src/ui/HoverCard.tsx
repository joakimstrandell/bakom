import type { ComponentProps } from "react";
import { HoverCard, HoverCardContent as BaseContent } from "@ui-sdk/react/hover-card";
import { clsx } from "clsx";
import type { Styled } from "./types";
import styles from "./HoverCard.module.css";

export { HoverCard };

/** A preview of what a press opens. Everything in it must also be where the press leads. */
export function HoverCardContent<Payload = unknown>({
  className,
  ...props
}: Styled<ComponentProps<typeof BaseContent<Payload>>>) {
  return (
    <BaseContent<Payload>
      side="top"
      sideOffset={6}
      collisionPadding={8}
      className={clsx(styles.content, className)}
      {...props}
    />
  );
}
