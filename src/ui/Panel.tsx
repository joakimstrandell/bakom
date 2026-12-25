import { createContext, use, useId, useRef, type ReactNode } from "react";
import { Drawer, DrawerBackdrop, DrawerContent, DrawerTitle } from "@ui-sdk/react/drawer";
import { X } from "lucide-react";
import { clsx } from "clsx";
import { IconButton } from "./Button";
import { PeekSheet } from "./PeekSheet";
import { useIsDesktop } from "./useMediaQuery";
import styles from "./Panel.module.css";

type PanelContextValue = {
  kind: "side" | "peek" | "drawer";
  titleId: string;
  close: () => void;
};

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
   * On a phone, open halfway first and leave the page behind usable.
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
  const kind = desktop ? "side" : peek ? "peek" : "drawer";

  // Keep showing the last content while the panel slides out
  const lastChildren = useRef(children);
  if (open) lastChildren.current = children;
  const content = (
    <PanelContext value={{ kind, titleId, close: onClose }}>{lastChildren.current}</PanelContext>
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

  if (peek) {
    return (
      <PeekSheet
        open={open}
        onClose={onClose}
        handleLabel={peek.handleLabel}
        titleId={titleId}
        className={className}
      >
        {content}
      </PeekSheet>
    );
  }

  return (
    <Drawer open={open} onOpenChange={(next) => !next && onClose()}>
      <DrawerBackdrop className={styles.backdrop} />
      <DrawerContent initialFocus="content" className={clsx(styles.drawer, className)}>
        <div className={styles.grip} aria-hidden />
        {content}
      </DrawerContent>
    </Drawer>
  );
}

export function PanelHeader({ closeLabel, children }: { closeLabel: string; children: ReactNode }) {
  const { kind, close } = usePanel();
  return (
    <div className={styles.header} data-kind={kind}>
      <div className={styles.heading}>{children}</div>
      <IconButton label={closeLabel} onClick={close}>
        <X aria-hidden />
      </IconButton>
    </div>
  );
}

/** Names the panel. Every panel needs one. */
export function PanelTitle({ children }: { children: ReactNode }) {
  const { kind, titleId } = usePanel();
  if (kind === "drawer") return <DrawerTitle className={styles.title}>{children}</DrawerTitle>;
  return (
    <h2 id={titleId} className={styles.title}>
      {children}
    </h2>
  );
}

/** The part that scrolls. */
export function PanelBody({ children }: { children: ReactNode }) {
  const { kind } = usePanel();
  return (
    <div className={styles.body} data-kind={kind}>
      {children}
    </div>
  );
}

/** Stays in view below the scrolling part. */
export function PanelFooter({ children }: { children: ReactNode }) {
  return <div className={styles.footer}>{children}</div>;
}
