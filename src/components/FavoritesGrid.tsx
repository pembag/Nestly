"use client";

import { useState } from "react";
import { ListingCard } from "@/components/ListingCard";
import type { SearchResult } from "@/lib/search/types";

export function FavoritesGrid({ initialListings }: { initialListings: SearchResult[] }) {
  const [listings, setListings] = useState(initialListings);

  async function remove(listingId: string) {
    setListings((prev) => prev.filter((l) => l.id !== listingId));
    await fetch(`/api/favorites/${listingId}`, { method: "DELETE" });
  }

  if (listings.length === 0) {
    return <p className="mt-2 text-neutral-500">You haven&apos;t favorited any listings yet.</p>;
  }

  return (
    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {listings.map((listing) => (
        <ListingCard key={listing.id} listing={listing} isFavorited onToggleFavorite={remove} />
      ))}
    </div>
  );
}
