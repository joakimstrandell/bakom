import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Search } from "lucide-react";
import { cuisineLabel } from "../lib/cuisines";
import type { RankedVenue } from "../lib/sorting";
import {
  Button,
  Dialog,
  DialogContent,
  DialogHiddenTitle,
  DialogShortcut,
  DialogTrigger,
  SearchList,
} from "../ui";
import { SuggestVenue } from "./SuggestDialogs";
import { VenueRow } from "./VenueRow";
import styles from "./VenueSearch.module.css";

type VenueSearchProps = {
  /** Best first */
  venues: RankedVenue[];
  onSelect: (venue: RankedVenue) => void;
};

/** The search button in the header, and the dialog it opens. */
export function VenueSearch({ venues, onSelect }: VenueSearchProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        shortcut="mod+k"
        render={<Button variant="soft" size="sm" className={styles.trigger} />}
      >
        <Search aria-hidden />
        <span className={styles.label}>{t("header.search")}</span>
        <DialogShortcut className={styles.shortcut} />
      </DialogTrigger>
      <DialogContent initialFocus="input">
        <DialogHiddenTitle>{t("header.search")}</DialogHiddenTitle>
        <Results
          venues={venues}
          onSelect={(venue) => {
            setOpen(false);
            onSelect(venue);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

/** Mounted only while the dialog is open, so each search starts empty. */
function Results({ venues, onSelect }: VenueSearchProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");

  const items = useMemo(
    () =>
      venues.map((venue) => ({
        value: venue.id,
        label: venue.name,
        text: `${venue.name} ${venue.cuisine ?? ""} ${cuisineLabel(venue.cuisine, t)} ${venue.address}`.toLowerCase(),
        venue,
      })),
    [venues, t]
  );
  const matches = useMemo(() => {
    const text = query.toLowerCase().trim();
    return text ? items.filter((item) => item.text.includes(text)) : items;
  }, [items, query]);

  return (
    <SearchList
      items={matches}
      query={query}
      onQueryChange={setQuery}
      onSelect={(id) => {
        const match = matches.find((item) => item.value === id);
        if (match) onSelect(match.venue);
      }}
      label={t("search.placeholder")}
      emptyMessage={t("search.no_results")}
      rowHeight={72}
      renderItem={(item) => <VenueRow venue={item.venue} />}
      footer={<SuggestVenue key={query} name={query.trim()} />}
    />
  );
}
