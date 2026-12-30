import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  Drawer,
  DrawerBackdrop,
  DrawerContent,
  DrawerHandle,
  DrawerTitle,
  createDrawerController,
} from "@ui-sdk/react/drawer";
import { X } from "lucide-react";
import { clsx } from "clsx";
import { IconButton } from "./Button";
import { useIsDesktop } from "./useMediaQuery";
import { PanelContext, usePanel } from "./usePanel";
import styles from "./Panel.module.css";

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

const PEEK_HEIGHT = 0.5;

/** A drawer from the left on a desktop, one you can swipe away on a phone. */
export function Panel({ open, onClose, peek, className, children }: PanelProps) {
  const desktop = useIsDesktop();

  // Keep showing the last content while the panel slides out
  const lastChildren = useRef(children);
  if (open) lastChildren.current = children;

  const [controller] = useState(() => createDrawerController());
  const canCollapse = !desktop && peek !== undefined;
  const panel = useMemo(
    () => ({
      close: onClose,
      collapse: () => {
        if (canCollapse) controller.setSnapPoint(PEEK_HEIGHT);
      },
    }),
    [onClose, canCollapse, controller]
  );
  const content = <PanelContext value={panel}>{lastChildren.current}</PanelContext>;

  return (
    <Drawer
      // Moving between the two layouts starts over, without animating from one to the other
      key={desktop ? "side" : "bottom"}
      controller={controller}
      open={open}
      onOpenChange={(next) => !next && onClose()}
      {...(desktop
        ? { side: "start", modal: false }
        : // `modalAbove` would keep the page usable at half height, but then the drawer is moved by
          // script, and native scrolling fails on iPhones: https://bugs.webkit.org/show_bug.cgi?id=183870
          peek && { snapPoints: [PEEK_HEIGHT, 1] })}
    >
      {!desktop && <DrawerBackdrop className={styles.backdrop} />}
      <DrawerContent
        initialFocus="content"
        className={clsx(desktop ? styles.side : styles.drawer, className)}
        data-peek={!desktop && peek ? "" : undefined}
      >
        {!desktop &&
          (peek ? (
            <DrawerHandle aria-label={peek.handleLabel} className={styles.handle}>
              <span className={styles.grip} />
            </DrawerHandle>
          ) : (
            <div className={styles.grip} aria-hidden />
          ))}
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
  return <DrawerTitle className={styles.title}>{children}</DrawerTitle>;
}

/** The part that scrolls. */
export function PanelBody({ children }: { children: ReactNode }) {
  return <div className={styles.body}>{children}</div>;
}

/** Stays in view below the scrolling part. */
export function PanelFooter({ children }: { children: ReactNode }) {
  return <div className={styles.footer}>{children}</div>;
}
