import { useTranslation } from "react-i18next";
import { ExternalLink } from "lucide-react";
import type { VenueQuote } from "../types";
import { SectionHeader } from "./SectionHeader";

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
    <section className="px-5 py-4 border-b border-black/6 dark:border-white/6">
      <SectionHeader>{t("detail.quotes")}</SectionHeader>
      <div className="space-y-4">
        {quotes.map((quote) => {
          const { name, lang } = SOURCES[quote.source];
          return (
            <figure
              key={quote.source}
              className="border-l-2 border-black/10 dark:border-white/15 pl-3"
            >
              <blockquote cite={quote.url} lang={lang} className="text-sm leading-relaxed">
                {lang === "sv" ? `”${quote.text}”` : `“${quote.text}”`}
              </blockquote>
              <figcaption className="mt-1 text-xs text-muted-foreground">
                <a
                  href={quote.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  {name}
                  {quote.year && `, ${quote.year}`}
                  <ExternalLink className="inline-block ml-1 size-3 opacity-50" />
                </a>
              </figcaption>
            </figure>
          );
        })}
      </div>
    </section>
  );
}
