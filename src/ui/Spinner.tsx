import { LoaderCircle, type LucideProps } from "lucide-react";
import { clsx } from "clsx";
import styles from "./Spinner.module.css";

export function Spinner({ className, ...props }: LucideProps) {
  return <LoaderCircle aria-hidden className={clsx(styles.spinner, className)} {...props} />;
}
