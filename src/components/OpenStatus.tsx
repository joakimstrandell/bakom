import { useTranslation } from "react-i18next";
import { getNextOpenTime, isOpen } from "../lib/isOpen";
import type { HoursEntry } from "../types";
import styles from "./OpenStatus.module.css";

/** Whether a place is open right now, and otherwise when it opens. */
export function OpenStatus({ hours }: { hours: HoursEntry[] }) {
  const { t } = useTranslation();
  const dayNames = t("days", { returnObjects: true }) as string[];
  const open = isOpen(hours);
  const next = open ? null : getNextOpenTime(hours);

  return (
    <span>
      {open !== null && (
        <strong className={open ? styles.open : styles.closed}>
          {open ? t("detail.open") : t("detail.closed_now")}
        </strong>
      )}
      {next && (
        <span className={styles.next}>
          {" · "}
          {next.day === new Date().getDay()
            ? t("detail.opens_at", { time: next.time })
            : t("detail.opens_day", { day: dayNames[next.day], time: next.time })}
        </span>
      )}
    </span>
  );
}
