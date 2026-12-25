import { Toast, ToastRegion, ToastTitle } from "@ui-sdk/react/toast";
import styles from "./Toast.module.css";

/** Where the messages from `toast()` show. Place it once. `label` names it for screen readers. */
export function Toasts({ label }: { label: string }) {
  return (
    <ToastRegion side="bottom" align="center" expanded aria-label={label} className={styles.region}>
      {() => (
        <Toast className={styles.toast}>
          <ToastTitle />
        </Toast>
      )}
    </ToastRegion>
  );
}
