"use client";

import Link from "next/link";
import { useState } from "react";

type SavedSearchItem = { id: string; query: string };

export function SavedSearchesList({ initialSearches }: { initialSearches: SavedSearchItem[] }) {
  const [searches, setSearches] = useState(initialSearches);

  async function remove(id: string) {
    setSearches((prev) => prev.filter((s) => s.id !== id));
    await fetch(`/api/saved-searches/${id}`, { method: "DELETE" });
  }

  if (searches.length === 0) {
    return <p className="mt-2 text-neutral-500">You haven&apos;t saved any searches yet.</p>;
  }

  return (
    <ul className="mt-4 flex flex-col gap-2">
      {searches.map((s) => (
        <li
          key={s.id}
          className="flex items-center justify-between gap-4 rounded-lg border border-neutral-200 px-4 py-2 dark:border-neutral-800"
        >
          <Link href={`/?q=${encodeURIComponent(s.query)}`} className="text-sm hover:underline">
            {s.query}
          </Link>
          <button onClick={() => remove(s.id)} className="text-xs text-neutral-500 hover:text-red-600">
            Remove
          </button>
        </li>
      ))}
    </ul>
  );
}
