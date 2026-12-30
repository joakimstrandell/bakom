import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Ellipsis, Languages, MessageSquare } from "lucide-react";
import { currentLanguage } from "../i18n";
import { saveLanguageFn } from "../i18n/language";
import { IconButton, Menu, MenuContent, MenuItem, MenuTrigger } from "../ui";
import { FeedbackDialog } from "./FeedbackDialog";

/** What concerns the app and not the places: language and feedback. */
export function AppMenu() {
  const { t, i18n } = useTranslation();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const changeLanguage = useChangeLanguage();
  const next = currentLanguage(i18n) === "sv" ? "en" : "sv";

  return (
    <>
      <Menu>
        <MenuTrigger render={<IconButton variant="soft" size="sm" label={t("header.more")} />}>
          <Ellipsis aria-hidden />
        </MenuTrigger>
        <MenuContent>
          {/* In the language it switches to */}
          <MenuItem value="language" lang={next} onSelect={() => void changeLanguage(next)}>
            <Languages aria-hidden />
            {next === "en" ? "Switch to English" : "Byt till svenska"}
          </MenuItem>
          <MenuItem value="feedback" onSelect={() => setFeedbackOpen(true)}>
            <MessageSquare aria-hidden />
            {t("feedback.title")}
          </MenuItem>
        </MenuContent>
      </Menu>
      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </>
  );
}

function useChangeLanguage() {
  const { i18n } = useTranslation();
  const router = useRouter();
  const saveLanguage = useServerFn(saveLanguageFn);

  return async (next: "sv" | "en") => {
    await i18n.changeLanguage(next);
    // Page titles are made by the routes, not by components
    router.invalidate();
    try {
      await saveLanguage({ data: next });
    } catch (error) {
      // The choice lasts until the page is closed
      console.error("Could not save the language:", error);
    }
  };
}
