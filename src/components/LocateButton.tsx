import { useTranslation } from "react-i18next";
import { Navigation } from "lucide-react";
import type { useLocation } from "../hooks/useLocation";
import { IconButton, Spinner } from "../ui";
import styles from "./LocateButton.module.css";

/** Shows where you are on the map. */
export function LocateButton({
  location,
  loading,
  denied,
  locate,
}: ReturnType<typeof useLocation>) {
  const { t } = useTranslation();

  return (
    <IconButton
      variant="floating"
      size="lg"
      label={t(denied ? "location.denied" : location ? "location.update" : "location.show")}
      onClick={() => void locate()}
      disabled={loading || denied}
      focusableWhenDisabled
      className={styles.button}
      data-active={location ? "" : undefined}
    >
      {loading ? <Spinner /> : <Navigation aria-hidden />}
    </IconButton>
  );
}
