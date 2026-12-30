import { useTranslation } from "react-i18next";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { currentLanguage } from "../i18n";
import { saveLanguageFn } from "../i18n/language";
import { IconButton } from "../ui";

/** Switches between Swedish and English. Named in the language it switches to. */
export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const router = useRouter();
  const saveLanguage = useServerFn(saveLanguageFn);
  const next = currentLanguage(i18n) === "sv" ? "en" : "sv";

  const change = async () => {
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

  return (
    <IconButton
      size="sm"
      label={next === "en" ? "Switch to English" : "Byt till svenska"}
      lang={next}
      onClick={change}
    >
      {next.toUpperCase()}
    </IconButton>
  );
}
