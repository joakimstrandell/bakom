import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Send, MessageSquare, Check } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { submitFeedbackFn } from "../lib/feedback";
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTrigger,
  Field,
  FieldLabel,
  IconButton,
  Input,
  Spinner,
  Text,
  Textarea,
} from "../ui";
import styles from "./FeedbackDialog.module.css";

/** The feedback button in the header, and the dialog it opens. */
export function FeedbackDialog() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<IconButton label={t("feedback.title")} />}>
        <MessageSquare aria-hidden />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader title={t("feedback.title")} closeLabel={t("header.close")} />
        <FeedbackForm />
        <div className={styles.about}>
          <span>v{__APP_VERSION__}</span>
          <a
            href="https://github.com/joakimstrandell/bakom/blob/master/CHANGELOG.md"
            target="_blank"
            rel="noopener noreferrer"
          >
            Changelog
          </a>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function FeedbackForm() {
  const { t } = useTranslation();
  const submitFeedback = useServerFn(submitFeedbackFn);
  const [status, setStatus] = useState<"idle" | "sending" | "success">("idle");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "sending") return;
    const form = new FormData(event.currentTarget);
    const read = (name: string) => String(form.get(name) ?? "").trim();
    const message = read("message");
    if (!message) return;

    setStatus("sending");
    setError(null);
    try {
      await submitFeedback({
        data: {
          message,
          email: read("email") || undefined,
          name: read("name") || undefined,
        },
      });
      setStatus("success");
    } catch (err) {
      setStatus("idle");
      setError(err instanceof Error ? err.message : t("feedback.error"));
    }
  };

  if (status === "success") {
    return (
      <div className={styles.success} role="status">
        <span className={styles.check}>
          <Check aria-hidden />
        </span>
        <Text variant="heading">{t("feedback.success_title")}</Text>
        <Text muted>{t("feedback.success_message")}</Text>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <Field>
        <FieldLabel hint={t("feedback.required")}>{t("feedback.message")}</FieldLabel>
        <Textarea
          name="message"
          rows={4}
          required
          placeholder={t("feedback.message_placeholder")}
        />
      </Field>
      <div className={styles.pair}>
        <Field>
          <FieldLabel hint={t("feedback.name_optional")}>{t("feedback.name")}</FieldLabel>
          <Input name="name" autoComplete="name" placeholder={t("feedback.name_placeholder")} />
        </Field>
        <Field>
          <FieldLabel hint={t("feedback.email_optional")}>{t("feedback.email")}</FieldLabel>
          <Input
            name="email"
            type="email"
            autoComplete="email"
            placeholder={t("feedback.email_placeholder")}
          />
        </Field>
      </div>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={status === "sending"} focusableWhenDisabled>
        {status === "sending" ? <Spinner /> : <Send aria-hidden />}
        {status === "sending" ? t("feedback.sending") : t("feedback.submit")}
      </Button>
    </form>
  );
}
