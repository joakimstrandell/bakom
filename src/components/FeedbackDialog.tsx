import { useTranslation } from "react-i18next";
import { MessageSquare } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { submitFeedbackFn } from "../lib/feedback";
import { Field, FieldLabel, IconButton, Input, Textarea } from "../ui";
import { FormDialog } from "./FormDialog";
import styles from "./FeedbackDialog.module.css";

/** The feedback button in the header, and the dialog it opens. */
export function FeedbackDialog() {
  const { t } = useTranslation();
  const submitFeedback = useServerFn(submitFeedbackFn);

  return (
    <FormDialog
      trigger={<IconButton size="sm" label={t("feedback.title")} />}
      triggerContent={<MessageSquare aria-hidden />}
      title={t("feedback.title")}
      submitLabel={t("feedback.submit")}
      successTitle={t("feedback.success_title")}
      successMessage={t("feedback.success_message")}
      onSend={(read) =>
        submitFeedback({
          data: {
            message: read("message"),
            email: read("email") || undefined,
            name: read("name") || undefined,
          },
        })
      }
      footer={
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
      }
    >
      <Field>
        <FieldLabel hint={t("form.required")}>{t("feedback.message")}</FieldLabel>
        <Textarea
          name="message"
          rows={4}
          required
          placeholder={t("feedback.message_placeholder")}
        />
      </Field>
      <div className={styles.pair}>
        <Field>
          <FieldLabel hint={t("form.optional")}>{t("feedback.name")}</FieldLabel>
          <Input name="name" autoComplete="name" placeholder={t("feedback.name_placeholder")} />
        </Field>
        <Field>
          <FieldLabel hint={t("form.optional")}>{t("feedback.email")}</FieldLabel>
          <Input
            name="email"
            type="email"
            autoComplete="email"
            placeholder={t("feedback.email_placeholder")}
          />
        </Field>
      </div>
    </FormDialog>
  );
}
