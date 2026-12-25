import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigation } from "lucide-react";
import type { useLocation } from "../hooks/useLocation";
import { IconButton, Spinner } from "../ui";
import styles from "./LocateButton.module.css";

/** Shows where you are on the map. Says why for a moment when that fails. */
export function LocateButton({
  location,
  loading,
  error,
  denied,
  locate,
}: ReturnType<typeof useLocation>) {
  const { t } = useTranslation();
  const [showError, setShowError] = useState(false);

  useEffect(() => {
    if (!error) return;
    setShowError(true);
    const timer = setTimeout(() => setShowError(false), 6000);
    return () => clearTimeout(timer);
  }, [error]);

  return (
    <div className={styles.root}>
      <div role="status">{error && showError && <p className={styles.error}>{error}</p>}</div>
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
    </div>
  );
}
