import type { ComponentProps } from "react";
import { renderElement, type PartProps } from "@ui-sdk/react/primitive";
import { clsx } from "clsx";
import text from "./presets/text.module.css";

export type TextProps = PartProps<"p"> & {
  variant?: "title" | "heading" | "body" | "label" | "caption";
  muted?: boolean;
  truncate?: boolean;
};

/** The app's type styles on any element: `<Text variant="title" render={<h2 />}>`. */
export function Text({
  variant = "body",
  muted,
  truncate,
  className,
  render,
  ...props
}: TextProps) {
  return renderElement(
    "p",
    {
      ...props,
      className: clsx(text[variant], muted && text.muted, truncate && text.truncate, className),
    },
    render
  );
}

/** Read by screen readers, not shown. */
export function VisuallyHidden({ className, ...props }: ComponentProps<"span">) {
  return <span className={clsx(text.visuallyHidden, className)} {...props} />;
}
