import type { ComponentProps } from "react";
import {
  Dialog as BaseDialog,
  DialogBackdrop,
  DialogClose,
  DialogContent as BaseContent,
  DialogShortcut,
  DialogTitle as BaseTitle,
  DialogTrigger,
} from "@ui-sdk/react/dialog";
import { X } from "lucide-react";
import { clsx } from "clsx";
import { IconButton } from "./Button";
import type { Styled } from "./types";
import styles from "./Dialog.module.css";

export { DialogShortcut, DialogTrigger };

/** Centered on a desktop, a sheet you can swipe away on a phone. */
export function Dialog(props: ComponentProps<typeof BaseDialog>) {
  return <BaseDialog presentation="auto" {...props} />;
}

export function DialogContent({
  className,
  children,
  ...props
}: Styled<ComponentProps<typeof BaseContent>> & { children: React.ReactNode }) {
  return (
    <>
      <DialogBackdrop className={styles.backdrop} />
      <BaseContent className={clsx(styles.content, className)} {...props}>
        <div className={styles.grip} aria-hidden />
        {children}
      </BaseContent>
    </>
  );
}

/** The title and a close button. */
export function DialogHeader({ title, closeLabel }: { title: string; closeLabel: string }) {
  return (
    <div className={styles.header}>
      <BaseTitle className={styles.title}>{title}</BaseTitle>
      <DialogClose render={<IconButton label={closeLabel} />}>
        <X aria-hidden />
      </DialogClose>
    </div>
  );
}

/** Names the dialog for screen readers when nothing on screen does. */
export function DialogHiddenTitle({ children }: { children: React.ReactNode }) {
  return <BaseTitle className={styles.hiddenTitle}>{children}</BaseTitle>;
}
