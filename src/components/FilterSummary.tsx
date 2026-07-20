import type { ParsedFilters } from "@/lib/search/types";

const PROPERTY_TYPE_LABELS: Record<string, string> = {
  SINGLE_FAMILY: "single-family",
  CONDO: "condo",
  TOWNHOME: "townhome",
  MULTI_FAMILY: "multi-family",
};

function formatPrice(n: number): string {
  return n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(1)}M` : `$${Math.round(n / 1000)}k`;
}

export function FilterSummary({ parsed }: { parsed: ParsedFilters }) {
  const chips: string[] = [];

  if (parsed.minBeds !== undefined) chips.push(`${parsed.minBeds}+ beds`);
  if (parsed.minBaths !== undefined) chips.push(`${parsed.minBaths}+ baths`);

  if (parsed.minPrice !== undefined && parsed.maxPrice !== undefined) {
    chips.push(`${formatPrice(parsed.minPrice)}–${formatPrice(parsed.maxPrice)}`);
  } else if (parsed.maxPrice !== undefined) {
    chips.push(`under ${formatPrice(parsed.maxPrice)}`);
  } else if (parsed.minPrice !== undefined) {
    chips.push(`over ${formatPrice(parsed.minPrice)}`);
  }

  for (const t of parsed.propertyTypes) chips.push(PROPERTY_TYPE_LABELS[t] ?? t);
  for (const n of parsed.neighborhoods) chips.push(n);
  for (const c of parsed.cities) chips.push(c);
  for (const k of parsed.keyPhrases) chips.push(`"${k}"`);

  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-neutral-500">Showing:</span>
      {chips.map((chip, i) => (
        <span key={i} className="rounded-full bg-neutral-100 px-3 py-1 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200">
          {chip}
        </span>
      ))}
    </div>
  );
}
