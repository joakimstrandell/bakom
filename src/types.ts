export type HoursEntry = {
  days: number[]; // 0=Sunday, 1=Monday, ..., 6=Saturday (JS getDay())
  open: string; // "HH:MM"
  close: string; // "HH:MM"
};

export type MichelinDistinction =
  | "selected"
  | "bib_gourmand"
  | "1_star"
  | "2_star"
  | "3_star"
  | "1_key"
  | "2_key"
  | "3_key";

export type WhiteGuideClassification =
  | "recommended"
  | "good_class"
  | "very_good_class"
  | "master_class"
  | "global_master_class";

export type SourceLinks = {
  krogguiden?: string;
  michelin?: string;
  google?: string;
  whiteguide?: string;
  svd?: string;
  dn?: string;
  di?: string;
  falstaff?: string;
  thatsup?: string;
};

export type SourceIds = {
  krogguiden?: string; // slug from krogguiden.se
  michelin?: string; // URL path from guide.michelin.com
  whiteguide?: number; // placeId from White Guide API
  google?: string; // placeId from Google Places API
  svd?: string; // article ID from svd.se
  dn?: string; // article slug from dn.se
  di?: string; // name slug from DI Weekend
};

export type SourceRatings = {
  krogguiden?: number | null;
  google?: number | null;
  michelin?: MichelinDistinction | null;
  whiteguide?: WhiteGuideClassification | null;
  svd?: number | null; // 1-6 scale
  dn?: number | null; // 0-5 scale
  di?: number | null; // 15-25 scale (totalScore)
  falstaff?: number | null; // 0-100 scale
  thatsup?: number | null; // 0-5 scale
};

/** A short word-for-word quote from a review. It must be shown with its source and link. */
export type VenueQuote = {
  source: "dn" | "svd" | "di" | "whiteguide" | "michelin" | "falstaff";
  text: string;
  url: string;
  year?: number;
};

/** A score with its ranks: from critics, from people, or from both combined. */
export type SideScore = {
  score: number; // 0–100
  rank?: number; // 1 is best in Sweden, within the category
  rankRegion?: number; // 1 is best within the metro region
};

export type MetroRegion = "stockholm" | "gothenburg" | "malmo" | "sweden";

export type Restaurant = {
  id: string;
  name: string;
  address: string;
  postalCode?: string;
  city: string;
  region?: string;
  phone?: string;
  website?: string;
  priceRange?: string;
  cuisine?: string;
  hours?: HoursEntry[];
  lat: number | null;
  lng: number | null;
  ratings: SourceRatings;
  links: SourceLinks;
  googleRatingCount?: number;
  thatsupReviewCount?: number;
  total?: SideScore; // The two below combined
  critics?: SideScore; // Guides and newspapers
  people?: SideScore; // Visitors on Google, Thatsup and Krogguiden
  metroRegion?: MetroRegion; // stockholm, gothenburg, malmo, or sweden (rest)
  /** Google business status: "OPERATIONAL" | "CLOSED_TEMPORARILY" | "CLOSED_PERMANENTLY" */
  businessStatus?: string;
  /** When it opened, as YYYY-MM-DD. Known for newer places only, can be approximate */
  openedOn?: string;
  /** On a list of the hottest places right now */
  trending?: boolean;
  quotes?: VenueQuote[];
  // ── Pipeline-only fields (not in frontend JSON) ──
  slug?: string;
  image?: string;
  sourceIds?: SourceIds;
  sources?: string[];
  googlePlaceId?: string;
};

/** What the map, list, search and filters need. Loaded for a whole category at once. */
export type VenueSummary = Pick<
  Restaurant,
  | "id"
  | "name"
  | "address"
  | "city"
  | "region"
  | "priceRange"
  | "cuisine"
  | "hours"
  | "lat"
  | "lng"
  | "ratings"
  | "total"
  | "critics"
  | "people"
  | "metroRegion"
  | "openedOn"
  | "trending"
>;

/** What the list leaves out. Together with the summary, it is the complete venue. */
export type VenueExtras = Pick<
  Restaurant,
  "links" | "phone" | "website" | "googleRatingCount" | "thatsupReviewCount" | "quotes"
>;
