"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { FilterSummary } from "@/components/FilterSummary";
import { ListingCard } from "@/components/ListingCard";
import type { SearchResponse } from "@/lib/search/types";

const EXAMPLE_QUERIES = [
  "3+ bedroom single family home under $500k in Minneapolis with a quiet street and updated kitchen",
  "modern condo in North Loop under $450k walkable to restaurants",
  "family friendly townhome in Edina with good schools between $400k and $600k",
];

function SearchPage() {
  const { data: authSession, status: authStatus } = useSession();
  const searchParams = useSearchParams();
  const prevAuthStatusRef = useRef(authStatus);

  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<SearchResponse | null>(null);
  const [favoritedIds, setFavoritedIds] = useState<Set<string>>(new Set());
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");

  async function runSearch(q: string) {
    if (!q.trim()) return;
    setLoading(true);
    setError(null);
    setSaveStatus("idle");
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q }),
      });
      if (!res.ok) throw new Error(`Search failed (${res.status})`);
      const json: SearchResponse = await res.json();
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const q = searchParams.get("q");
    if (q) {
      setQuery(q);
      runSearch(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    if (!authSession?.user) {
      setFavoritedIds(new Set());
      return;
    }
    fetch("/api/favorites")
      .then((res) => (res.ok ? res.json() : { listingIds: [] }))
      .then((json) => setFavoritedIds(new Set(json.listingIds ?? [])));
  }, [authSession]);

  useEffect(() => {
    if (prevAuthStatusRef.current === "authenticated" && authStatus === "unauthenticated") {
      setQuery("");
      setData(null);
      setError(null);
    }
    prevAuthStatusRef.current = authStatus;
  }, [authStatus]);

  async function toggleFavorite(listingId: string) {
    if (!authSession?.user) {
      window.location.href = "/login";
      return;
    }
    const isFavorited = favoritedIds.has(listingId);
    setFavoritedIds((prev) => {
      const next = new Set(prev);
      if (isFavorited) next.delete(listingId);
      else next.add(listingId);
      return next;
    });
    if (isFavorited) {
      await fetch(`/api/favorites/${listingId}`, { method: "DELETE" });
    } else {
      await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId }),
      });
    }
  }

  async function saveSearch() {
    if (!authSession?.user) {
      window.location.href = "/login";
      return;
    }
    setSaveStatus("saving");
    await fetch("/api/saved-searches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    setSaveStatus("saved");
  }

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-black">
      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-6 py-16">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight">Nestly</h1>
          <p className="text-neutral-500">
            Describe what you&apos;re looking for in the Minneapolis&ndash;St. Paul housing market.
          </p>
        </div>

        <form
          className="flex flex-col gap-3 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(query);
          }}
        >
          <input
            className="flex-1 rounded-lg border border-neutral-300 bg-white px-4 py-3 text-base outline-none focus:border-neutral-500 dark:border-neutral-700 dark:bg-neutral-900"
            placeholder="e.g. 3 bedroom house under $450k near Uptown with a quiet street"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-neutral-900 px-6 py-3 font-medium text-white disabled:opacity-50 dark:bg-white dark:text-black"
          >
            {loading ? "Searching…" : "Search"}
          </button>
        </form>

        {!data && !loading && (
          <div className="flex flex-wrap gap-2 text-sm">
            <span className="text-neutral-500">Try:</span>
            {EXAMPLE_QUERIES.map((ex) => (
              <button
                key={ex}
                onClick={() => {
                  setQuery(ex);
                  runSearch(ex);
                }}
                className="rounded-full border border-neutral-300 px-3 py-1 text-neutral-600 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-900"
              >
                {ex}
              </button>
            ))}
          </div>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}

        {data && (
          <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between gap-4">
              <FilterSummary parsed={data.parsed} />
              <button
                onClick={saveSearch}
                disabled={saveStatus !== "idle"}
                className="shrink-0 rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium hover:bg-neutral-100 disabled:opacity-60 dark:border-neutral-700 dark:hover:bg-neutral-900"
              >
                {saveStatus === "saved" ? "Saved ✓" : saveStatus === "saving" ? "Saving…" : "Save this search"}
              </button>
            </div>
            <p className="text-sm text-neutral-500">
              {data.totalMatches} match{data.totalMatches === 1 ? "" : "es"} found &middot; showing top {data.results.length}
            </p>
            {data.results.length === 0 ? (
              <p className="text-neutral-500">No listings matched those filters. Try loosening a constraint.</p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.results.map((listing) => (
                  <ListingCard
                    key={listing.id}
                    listing={listing}
                    isFavorited={favoritedIds.has(listing.id)}
                    onToggleFavorite={toggleFavorite}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense>
      <SearchPage />
    </Suspense>
  );
}
