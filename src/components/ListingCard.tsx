import type { SearchResult } from "@/lib/search/types";

const PROPERTY_TYPE_LABELS: Record<string, string> = {
  SINGLE_FAMILY: "Single-family",
  CONDO: "Condo",
  TOWNHOME: "Townhome",
  MULTI_FAMILY: "Multi-family",
};

function formatPrice(n: number): string {
  return `$${n.toLocaleString("en-US")}`;
}

export function ListingCard({ listing }: { listing: SearchResult }) {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-800">
      <div className="flex h-40 items-center justify-center bg-neutral-100 text-neutral-400 dark:bg-neutral-900">
        <span className="text-sm">{PROPERTY_TYPE_LABELS[listing.propertyType] ?? listing.propertyType}</span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-lg font-semibold">{formatPrice(listing.price)}</span>
          <span className="text-xs text-neutral-500">{listing.daysOnMarket}d on market</span>
        </div>
        <div className="text-sm text-neutral-600 dark:text-neutral-300">
          {listing.beds} bd · {listing.baths} ba · {listing.sqft.toLocaleString("en-US")} sqft
        </div>
        <div className="text-sm font-medium">{listing.address}</div>
        <div className="text-xs text-neutral-500">
          {listing.neighborhood}, {listing.city}
        </div>
        <p className="mt-1 line-clamp-3 text-sm text-neutral-600 dark:text-neutral-300">{listing.description}</p>
      </div>
    </div>
  );
}
