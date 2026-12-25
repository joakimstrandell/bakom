import type { ComponentProps, ReactNode } from "react";
import { clsx } from "clsx";
import { Text } from "./Text";
import styles from "./Section.module.css";

export type SectionProps = Omit<ComponentProps<"section">, "title"> & { title?: ReactNode };

/** A block in a panel, with a divider above every one but the first. */
export function Section({ title, className, children, ...props }: SectionProps) {
  return (
    <section className={clsx(styles.section, className)} {...props}>
      {title && (
        <Text variant="heading" render={<h3 />}>
          {title}
        </Text>
      )}
      {children}
    </section>
  );
}
