import { Listing } from "@prisma/client";

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

/**
 * Stand-in for real embedding-based semantic search: TF-IDF weighted keyword
 * overlap between the query's leftover descriptive terms and each listing's
 * description. Swap this module out for a vector similarity query once a
 * real embeddings provider is wired in — the rest of the search pipeline
 * (hard-filter first, then rank the candidate pool) stays the same.
 */
export function rankByRelevance<T extends Listing>(listings: T[], keywords: string[]): (T & { relevanceScore: number })[] {
  if (keywords.length === 0) {
    return [...listings]
      .sort((a, b) => a.daysOnMarket - b.daysOnMarket)
      .map((listing) => ({ ...listing, relevanceScore: 0 }));
  }

  const docTokens = listings.map((listing) => tokenize(listing.description));
  const n = listings.length;

  const idf = new Map<string, number>();
  for (const term of new Set(keywords)) {
    const df = docTokens.filter((tokens) => tokens.includes(term)).length;
    idf.set(term, Math.log((n + 1) / (df + 1)) + 1);
  }

  const scored = listings.map((listing, i) => {
    const tokens = docTokens[i];
    const total = tokens.length || 1;
    let score = 0;
    for (const term of keywords) {
      const count = tokens.filter((t) => t === term).length;
      if (count > 0) {
        const tf = count / total;
        score += tf * (idf.get(term) ?? 0);
      }
    }
    return { ...listing, relevanceScore: score };
  });

  return scored.sort((a, b) => b.relevanceScore - a.relevanceScore);
}
