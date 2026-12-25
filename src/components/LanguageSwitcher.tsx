import { useTranslation } from "react-i18next";
import { Globe } from "lucide-react";
import { Button } from "../ui";

export default function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const swedish = i18n.language === "sv";

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => i18n.changeLanguage(swedish ? "en" : "sv")}
      title={swedish ? "Switch to English" : "Byt till svenska"}
    >
      <Globe aria-hidden />
      {swedish ? "EN" : "SV"}
    </Button>
  );
}
