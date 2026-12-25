/** Buttons that open a form to suggest a change or a new place. @see docs/suggestions.md */
import { useTranslation } from "react-i18next";
import { PencilLine, Plus } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { getSuggestionKey } from "../lib/suggestionKey";
import { MAX_LENGTH, suggestChangeFn, suggestVenueFn } from "../lib/suggestions";
import { Button, Field, FieldLabel, Input, Textarea } from "../ui";
import { FormDialog } from "./FormDialog";

/** What both forms say on the button and after sending. */
function useSharedTexts() {
  const { t } = useTranslation();
  return {
    submitLabel: t("suggest.submit"),
    successTitle: t("suggest.success_title"),
    successMessage: getSuggestionKey() ? t("suggest.success_message") : t("suggest.saved_message"),
  };
}

export function SuggestChange({ venue }: { venue: { id: string; name: string } }) {
  const { t } = useTranslation();
  const texts = useSharedTexts();
  const suggestChange = useServerFn(suggestChangeFn);

  return (
    <FormDialog
      {...texts}
      trigger={<Button variant="outline" />}
      triggerContent={
        <>
          <PencilLine aria-hidden />
          {t("suggest.change")}
        </>
      }
      title={t("suggest.change_title", { name: venue.name })}
      onSend={(read) =>
        suggestChange({
          data: { venueId: venue.id, message: read("message"), key: getSuggestionKey() },
        })
      }
    >
      <Field>
        <FieldLabel>{t("suggest.change_message")}</FieldLabel>
        <Textarea
          name="message"
          rows={4}
          required
          maxLength={MAX_LENGTH.message}
          placeholder={t("suggest.change_placeholder")}
        />
      </Field>
    </FormDialog>
  );
}

export function SuggestVenue({ name }: { name?: string }) {
  const { t } = useTranslation();
  const texts = useSharedTexts();
  const suggestVenue = useServerFn(suggestVenueFn);

  return (
    <FormDialog
      {...texts}
      trigger={<Button variant="outline" />}
      triggerContent={
        <>
          <Plus aria-hidden />
          {t("suggest.venue")}
        </>
      }
      title={t("suggest.venue")}
      onSend={(read) =>
        suggestVenue({
          data: {
            name: read("name"),
            city: read("city"),
            message: read("message"),
            key: getSuggestionKey(),
          },
        })
      }
    >
      <Field>
        <FieldLabel>{t("suggest.venue_name")}</FieldLabel>
        <Input name="name" required maxLength={MAX_LENGTH.name} defaultValue={name} />
      </Field>
      <Field>
        <FieldLabel>{t("suggest.venue_city")}</FieldLabel>
        <Input name="city" required maxLength={MAX_LENGTH.city} />
      </Field>
      <Field>
        <FieldLabel hint={t("form.optional")}>{t("suggest.venue_message")}</FieldLabel>
        <Textarea
          name="message"
          rows={3}
          maxLength={MAX_LENGTH.message}
          placeholder={t("suggest.venue_placeholder")}
        />
      </Field>
    </FormDialog>
  );
}
