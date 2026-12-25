const PRICE_LABELS: Record<string, string> = {
  budget: "€",
  mellan: "€€",
  lyx: "€€€",
  other: "",
};

/** "mellan" → "€€". Some sources give a range in dollars: "$$-$$$" → "€€–€€€". */
export function priceLabel(value: string | undefined): string {
  if (!value) return "";
  return PRICE_LABELS[value] ?? value.replaceAll("$", "€").replace("-", "–");
}
