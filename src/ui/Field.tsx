import type { ComponentProps } from "react";
import { Field as BaseField, FieldLabel as BaseLabel } from "@ui-sdk/react/field";
import { Input as BaseInput } from "@ui-sdk/react/input";
import { Textarea as BaseTextarea } from "@ui-sdk/react/textarea";
import { clsx } from "clsx";
import type { Styled } from "./types";
import styles from "./Field.module.css";

/** Connects a label to the Input or Textarea inside it. */
export function Field({ className, ...props }: Styled<ComponentProps<typeof BaseField>>) {
  return <BaseField className={clsx(styles.root, className)} {...props} />;
}

export function FieldLabel({
  className,
  hint,
  children,
  ...props
}: Styled<ComponentProps<typeof BaseLabel>> & { hint?: string; children: React.ReactNode }) {
  return (
    <BaseLabel className={clsx(styles.label, className)} {...props}>
      {children}
      {hint && <span className={styles.hint}> {hint}</span>}
    </BaseLabel>
  );
}

export function Input({ className, ...props }: Styled<ComponentProps<typeof BaseInput>>) {
  return <BaseInput className={clsx(styles.input, className)} {...props} />;
}

export function Textarea({ className, ...props }: Styled<ComponentProps<typeof BaseTextarea>>) {
  return <BaseTextarea className={clsx(styles.input, styles.textarea, className)} {...props} />;
}
