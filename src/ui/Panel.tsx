import { createContext, use, useId, useRef, type ReactNode } from "react";
import {
  Drawer,
  DrawerBackdrop,
  DrawerContent,
  DrawerHandle,
  DrawerTitle,
} from "@ui-sdk/react/drawer";
import { X } from "lucide-react";
import { clsx } from "clsx";
import { IconButton } from "./Button";
import { useIsDesktop } from "./useMediaQuery";
import styles from "./Panel.module.css";

type PanelContextValue = { desktop: boolean; titleId: string; close: () => void };

const PanelContext = createContext<PanelContextValue | null>(null);

function usePanel(): PanelContextValue {
  const panel = use(PanelContext);
  if (!panel) throw new Error("Panel parts must be inside a Panel");
  return panel;
}

export type PanelProps = {
  open: boolean;
  onClose: () => void;
  /**
   * On a phone, open halfway first. Swipe up for all of it.
   * Pass the name of the handle that resizes it.
   */
  peek?: { handleLabel: string };
  className?: string;
  children: ReactNode;
};

/** Beside the page on a desktop, a drawer you can swipe away on a phone. */
export function Panel({ open, onClose, peek, className, children }: PanelProps) {
  const desktop = useIsDesktop();
  const titleId = useId();

  // Keep showing the last content while the panel slides out
  const lastChildren = useRef(children);
  if (open) lastChildren.current = children;
  const content = (
    <PanelContext value={{ desktop, titleId, close: onClose }}>{lastChildren.current}</PanelContext>
  );

  if (desktop) {
    return (
      <aside
        aria-labelledby={titleId}
        className={clsx(styles.side, className)}
        data-open={open || undefined}
        inert={!open}
      >
        {content}
      </aside>
    );
  }

  return (
    <Drawer
      open={open}
      onOpenChange={(next) => !next && onClose()}
      // `modalAbove` would keep the page usable at half height, but then the drawer is moved by
      // script, and native scrolling fails on iPhones: https://bugs.webkit.org/show_bug.cgi?id=183870
      {...(peek && { snapPoints: [0.5, 1] })}
    >
      <DrawerBackdrop className={styles.backdrop} />
      <DrawerContent
        initialFocus="content"
        className={clsx(styles.drawer, className)}
        data-peek={peek ? "" : undefined}
      >
        {peek ? (
          <DrawerHandle aria-label={peek.handleLabel} className={styles.handle}>
            <span className={styles.grip} />
          </DrawerHandle>
        ) : (
          <div className={styles.grip} aria-hidden />
        )}
        {content}
      </DrawerContent>
    </Drawer>
  );
}

export function PanelHeader({ closeLabel, children }: { closeLabel: string; children: ReactNode }) {
  const { close } = usePanel();
  return (
    <div className={styles.header}>
      <div className={styles.heading}>{children}</div>
      <IconButton label={closeLabel} onClick={close}>
        <X aria-hidden />
      </IconButton>
    </div>
  );
}

/** Names the panel. Every panel needs one. */
export function PanelTitle({ children }: { children: ReactNode }) {
  const { desktop, titleId } = usePanel();
  if (!desktop) return <DrawerTitle className={styles.title}>{children}</DrawerTitle>;
  return (
    <h2 id={titleId} className={styles.title}>
      {children}
    </h2>
  );
}

/** The part that scrolls. */
export function PanelBody({ children }: { children: ReactNode }) {
  return <div className={styles.body}>{children}</div>;
}

/** Stays in view below the scrolling part. */
export function PanelFooter({ children }: { children: ReactNode }) {
  return <div className={styles.footer}>{children}</div>;
}
