/** Turns database rows into the shapes the app uses. @see docs/data-loading.md */
import type {
  HoursEntry,
  MetroRegion,
  MichelinDistinction,
  Restaurant,
  SideScore,
  SourceLinks,
  SourceRatings,
  VenueQuote,
  VenueSummary,
  WhiteGuideClassification,
} from "../types";
import type { DataMode } from "./categories";
import { toVenueSummary } from "./summary";

type SourceRating = {
  score?: number;
  distinction?: MichelinDistinction;
  classification?: string;
  reviewCount?: number;
};

type SourceRow = {
  /** For example "michelin" or "svd-review" */
  source: string;
  url: string;
  rating: SourceRating | null;
  excerpt: string | null;
  published_at: string | null;
};

type BaseRow = {
  slug: string;
  name: string;
  address: string;
  city: string;
  price_range: string | null;
  cuisine: string | null;
  hours: HoursEntry[] | null;
  lat: number;
  lng: number;
  google_rating: number | null;
  score: number;
  rank_national: number | null;
  rank_region: number | null;
  critic_score: number | null;
  critic_rank_national: number | null;
  critic_rank_region: number | null;
  people_score: number | null;
  people_rank_national: number | null;
  people_rank_region: number | null;
  metro_region: MetroRegion;
  /** YYYY-MM-DD */
  opened_on: string | null;
  trending: boolean;
};

export type SummaryRow = BaseRow & { ratings: Record<string, SourceRating> | null };

export type VenueRow = BaseRow & {
  category: string;
  phone: string | null;
  website: string | null;
  google_rating_count: number | null;
  google_maps_uri: string | null;
  sources: SourceRow[] | null;
};

const WHITE_GUIDE_CLASSES: Record<string, WhiteGuideClassification> = {
  REKOMMENDERAD: "recommended",
  REKOMMENDERAT: "recommended",
  "GOD NIVÅ": "recommended",
  "GOD KLASS": "good_class",
  "MYCKET GOD KLASS": "very_good_class",
  "MYCKET GOD NIVÅ": "very_good_class",
  MÄSTARKLASS: "master_class",
  "EXCEPTIONELL NIVÅ": "master_class",
  "GLOBAL MÄSTARKLASS": "global_master_class",
  "GLOBAL EXCEPTIONELL NIVÅ": "global_master_class",
};

const CATEGORY_MODES: Record<string, DataMode> = {
  bar: "bars",
  fika: "fika",
  hotel: "hotels",
};

export function toCategory(category: string): DataMode {
  return CATEGORY_MODES[category] ?? "restaurants";
}

/** "svd-review" and "svd-news" are both shown as "svd". */
function sourceKey(source: string): string {
  return source.replace(/-(review|news)$/, "");
}

function toRatings(
  bySource: Record<string, SourceRating | null>,
  google: number | null
): SourceRatings {
  const ratings: SourceRatings = {};
  if (google != null) ratings.google = google;
  for (const [source, rating] of Object.entries(bySource)) {
    if (!rating) continue;
    const key = sourceKey(source);
    if (key === "michelin") {
      if (rating.distinction) ratings.michelin = rating.distinction;
    } else if (key === "whiteguide") {
      const label = rating.classification;
      if (label) {
        ratings.whiteguide =
          WHITE_GUIDE_CLASSES[label.toUpperCase()] ?? (label as WhiteGuideClassification);
      }
    } else if (rating.score != null) {
      ratings[key as "krogguiden" | "svd" | "dn" | "di" | "falstaff" | "thatsup"] = rating.score;
    }
  }
  return ratings;
}

function toSide(
  score: number | null,
  rank: number | null,
  rankRegion: number | null
): SideScore | undefined {
  if (score == null) return undefined;
  return { score: Math.round(score), ...(rank != null && { rank }), ...(rankRegion != null && { rankRegion }) };
}

function toBase(row: BaseRow, ratings: SourceRatings): Omit<Restaurant, "links"> {
  const total = toSide(row.score || null, row.rank_national, row.rank_region);
  const critics = toSide(row.critic_score, row.critic_rank_national, row.critic_rank_region);
  const people = toSide(row.people_score, row.people_rank_national, row.people_rank_region);
  return {
    id: row.slug,
    name: row.name,
    address: row.address,
    city: row.city,
    lat: row.lat,
    lng: row.lng,
    ratings,
    metroRegion: row.metro_region,
    // Left out when empty, so they take no space in the response
    ...(row.price_range && { priceRange: row.price_range }),
    ...(row.cuisine && { cuisine: row.cuisine }),
    ...(row.hours?.length && { hours: row.hours }),
    ...(row.opened_on && { openedOn: row.opened_on }),
    ...(row.trending && { trending: true }),
    ...(total && { total }),
    ...(critics && { critics }),
    ...(people && { people }),
  };
}

export function toSummary(row: SummaryRow): VenueSummary {
  const ratings = toRatings(row.ratings ?? {}, row.google_rating);
  return toVenueSummary({ ...toBase(row, ratings), links: {} });
}

// ─── Quotes ──────────────────────────────────────────────────────

const MAX_QUOTES = 3;
/** Newspaper reviews first, because they are the most opinionated */
const QUOTE_ORDER = ["dn-review", "svd-review", "di", "whiteguide-review", "michelin", "falstaff"];
/** For the guides, the date is missing or the day the entry was collected */
const DATED_SOURCES = new Set(["dn-review", "svd-review", "di"]);

function toQuotes(sources: SourceRow[]): VenueQuote[] {
  return QUOTE_ORDER.flatMap((id) => sources.find((s) => s.source === id && s.excerpt) ?? [])
    .slice(0, MAX_QUOTES)
    .map((s) => ({
      source: sourceKey(s.source) as VenueQuote["source"],
      text: s.excerpt!,
      url: s.url,
      ...(DATED_SOURCES.has(s.source) &&
        s.published_at && { year: new Date(s.published_at).getUTCFullYear() }),
    }));
}

// ─── Details ─────────────────────────────────────────────────────

export function toVenue(row: VenueRow): Restaurant {
  // Reviews last, so that their link wins over a news article from the same source
  const sources = [...(row.sources ?? [])].sort(
    (a, b) => Number(a.source.endsWith("-review")) - Number(b.source.endsWith("-review"))
  );
  const links: SourceLinks = {};
  for (const s of sources) links[sourceKey(s.source) as keyof SourceLinks] = s.url;
  if (row.google_maps_uri) links.google = row.google_maps_uri;

  const ratings = toRatings(
    Object.fromEntries(sources.map((s) => [s.source, s.rating])),
    row.google_rating
  );
  const thatsup = sources.find((s) => s.source === "thatsup")?.rating?.reviewCount;
  const quotes = toQuotes(sources);

  return {
    ...toBase(row, ratings),
    links,
    ...(row.phone && { phone: row.phone }),
    ...(row.website && { website: row.website }),
    ...(row.google_rating_count && { googleRatingCount: row.google_rating_count }),
    ...(thatsup && { thatsupReviewCount: thatsup }),
    ...(quotes.length > 0 && { quotes }),
  };
}
