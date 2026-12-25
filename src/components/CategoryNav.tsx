import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { Coffee, Hotel, UtensilsCrossed, Wine } from "lucide-react";
import { CATEGORY_ROUTES, DATA_MODES, type DataMode } from "../data/categories";
import { SegmentLink, SegmentedNav } from "../ui";
import styles from "./CategoryNav.module.css";

const ICONS = { restaurants: UtensilsCrossed, bars: Wine, fika: Coffee, hotels: Hotel };

export function CategoryNav({ current, className }: { current: DataMode; className?: string }) {
  const { t } = useTranslation();
  return (
    <SegmentedNav aria-label={t("header.categories")} className={className}>
      {DATA_MODES.map((mode) => {
        const Icon = ICONS[mode];
        return (
          <SegmentLink
            key={mode}
            className={styles.link}
            render={<Link to={CATEGORY_ROUTES[mode]} activeOptions={{ exact: true }} />}
            aria-current={mode === current ? "page" : undefined}
          >
            <Icon aria-hidden />
            <span className={styles.label}>{t(`header.${mode}`)}</span>
          </SegmentLink>
        );
      })}
    </SegmentedNav>
  );
}
