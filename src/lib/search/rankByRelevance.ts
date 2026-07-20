import { Listing } from "@prisma/client";
import { embedText } from "@/lib/llm/embed";

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB) || 1);
}

/**
 * Ranks a hard-filtered candidate pool by semantic similarity between the
 * query's qualitative phrases and each listing's precomputed description
 * embedding. Falls back to recency when the query has no qualitative
 * language to rank against.
 */
export async function rankByRelevance<T extends Listing>(listings: T[], keyPhrases: string[]): Promise<(T & { relevanceScore: number })[]> {
  if (keyPhrases.length === 0) {
    return [...listings]
      .sort((a, b) => a.daysOnMarket - b.daysOnMarket)
      .map((listing) => ({ ...listing, relevanceScore: 0 }));
  }

  const queryEmbedding = await embedText(keyPhrases.join(", "));

  const scored = listings.map((listing) => {
    const listingEmbedding = listing.embedding as number[] | null;
    const relevanceScore = listingEmbedding ? cosineSimilarity(queryEmbedding, listingEmbedding) : 0;
    return { ...listing, relevanceScore };
  });

  return scored.sort((a, b) => b.relevanceScore - a.relevanceScore);
}
