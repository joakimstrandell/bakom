import { useState, type ReactElement, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Check, Send } from "lucide-react";
import { Button, Dialog, DialogContent, DialogHeader, DialogTrigger, Spinner, Text } from "../ui";
import styles from "./FormDialog.module.css";

type FormDialogProps = FormProps & {
  /** The button that opens the dialog, with its content in `children` */
  trigger: ReactElement;
  triggerContent: ReactNode;
  title: string;
  footer?: ReactNode;
};

/** A button that opens a short form, and a thank you once it is sent. */
export function FormDialog({ trigger, triggerContent, title, footer, ...form }: FormDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog>
      <DialogTrigger render={trigger}>{triggerContent}</DialogTrigger>
      <DialogContent>
        <DialogHeader title={title} closeLabel={t("header.close")} />
        <Form {...form} />
        {footer}
      </DialogContent>
    </Dialog>
  );
}

type FormProps = {
  /** The fields. Their names are the keys that `read` takes in `onSend` */
  children: ReactNode;
  onSend: (read: (name: string) => string) => Promise<unknown>;
  submitLabel: string;
  successTitle: string;
  successMessage: string;
};

/** Mounted only while the dialog is open, so it starts empty each time. */
function Form({ children, onSend, submitLabel, successTitle, successMessage }: FormProps) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "sending") return;
    const form = new FormData(event.currentTarget);
    setStatus("sending");
    try {
      await onSend((name) => String(form.get(name) ?? "").trim());
      setStatus("success");
    } catch (error) {
      console.error("Could not send the form:", error);
      setStatus("error");
    }
  };

  if (status === "success") {
    return (
      <div className={styles.success} role="status">
        <span className={styles.check}>
          <Check aria-hidden />
        </span>
        <Text variant="heading">{successTitle}</Text>
        <Text muted>{successMessage}</Text>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      {children}
      {status === "error" && (
        <p role="alert" className={styles.error}>
          {t("form.error")}
        </p>
      )}
      <Button type="submit" size="lg" disabled={status === "sending"} focusableWhenDisabled>
        {status === "sending" ? <Spinner /> : <Send aria-hidden />}
        {status === "sending" ? t("form.sending") : submitLabel}
      </Button>
    </form>
  );
}
