import { useTranslation } from "react-i18next";
import { ExternalLink } from "lucide-react";
import type { VenueQuote } from "../types";
import { Section, Text } from "../ui";
import styles from "./ReviewQuotes.module.css";

/** The quotes keep the language they were written in. */
const SOURCES: Record<VenueQuote["source"], { name: string; lang: "sv" | "en" }> = {
  dn: { name: "Dagens Nyheter", lang: "sv" },
  svd: { name: "Svenska Dagbladet", lang: "sv" },
  di: { name: "DI Weekend", lang: "sv" },
  whiteguide: { name: "White Guide", lang: "sv" },
  michelin: { name: "Guide Michelin", lang: "en" },
  falstaff: { name: "Falstaff", lang: "en" },
};

/** Short quotes from reviews, each credited with a link to the original. */
export function ReviewQuotes({ quotes }: { quotes: VenueQuote[] }) {
  const { t } = useTranslation();
  return (
    <Section title={t("detail.quotes")}>
      {quotes.map((quote) => {
        const { name, lang } = SOURCES[quote.source];
        return (
          <figure key={quote.source} className={styles.quote}>
            <blockquote cite={quote.url} lang={lang}>
              {lang === "sv" ? `”${quote.text}”` : `“${quote.text}”`}
            </blockquote>
            <Text variant="caption" muted render={<figcaption />}>
              <a href={quote.url} target="_blank" rel="noopener noreferrer">
                {name}
                {quote.year && `, ${quote.year}`}
                <ExternalLink aria-hidden />
              </a>
            </Text>
          </figure>
        );
      })}
    </Section>
  );
}
