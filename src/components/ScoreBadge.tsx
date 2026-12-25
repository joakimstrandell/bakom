import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { clsx } from "clsx";
import { scoreColor, scoreTextColor } from "../lib/colors";
import { VisuallyHidden } from "../ui";
import styles from "./ScoreBadge.module.css";

type ScoreBadgeProps = Omit<ComponentProps<"span">, "children"> & {
  score: number | null | undefined;
  size?: "md" | "lg";
};

export function ScoreBadge({ score, size = "md", className, ...props }: ScoreBadgeProps) {
  const { t } = useTranslation();
  return (
    <span
      className={clsx(styles.badge, styles[size], className)}
      style={
        score == null
          ? undefined
          : { backgroundColor: scoreColor(score), color: scoreTextColor(score) }
      }
      {...props}
    >
      <span aria-hidden>{score ?? "–"}</span>
      <VisuallyHidden>
        {score == null ? t("detail.no_score") : t("detail.score", { score })}
      </VisuallyHidden>
    </span>
  );
}
