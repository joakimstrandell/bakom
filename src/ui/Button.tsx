import type { ComponentProps } from "react";
import { Button as BaseButton } from "@ui-sdk/react/button";
import { clsx } from "clsx";
import type { Styled } from "./types";
import styles from "./Button.module.css";

export type ButtonStyle = {
  variant?: "solid" | "soft" | "outline" | "ghost" | "floating";
  size?: "sm" | "md" | "lg";
};

export type ButtonProps = Styled<ComponentProps<typeof BaseButton>> & ButtonStyle;

/** Pass `render={<a href="…" />}` to make it a link. */
export function Button({ variant = "solid", size = "md", className, ...props }: ButtonProps) {
  return (
    <BaseButton
      className={clsx(styles.button, styles[variant], styles[size], className)}
      {...props}
    />
  );
}

export type IconButtonProps = Omit<ButtonProps, "aria-label"> & {
  /** Says what the button does. Read by screen readers and shown on hover. */
  label: string;
};

export function IconButton({ label, variant = "ghost", className, ...props }: IconButtonProps) {
  return (
    <Button
      variant={variant}
      aria-label={label}
      title={label}
      className={clsx(styles.icon, className)}
      {...props}
    />
  );
}
