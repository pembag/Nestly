import { PropertyType } from "@prisma/client";
import { NEIGHBORHOODS } from "@/lib/data/neighborhoods";
import { extractFilters } from "@/lib/llm/extractFilters";

export type ParsedQuery = {
  minPrice?: number;
  maxPrice?: number;
  minBeds?: number;
  minBaths?: number;
  propertyTypes: PropertyType[];
  neighborhoods: string[];
  cities: string[];
  /** Short qualitative phrases (from the LLM extraction) used for embedding-based ranking. */
  keyPhrases: string[];
  rawQuery: string;
};

const CITY_ALIASES: Record<string, string> = {
  "twin cities": "__ANY__",
  "minneapolis": "Minneapolis",
  "st paul": "St. Paul",
  "st. paul": "St. Paul",
  "saint paul": "St. Paul",
};

function extractLocations(text: string): { neighborhoods: string[]; cities: string[] } {
  const lower = text.toLowerCase();
  const neighborhoods = new Set<string>();
  const cities = new Set<string>();

  for (const n of NEIGHBORHOODS) {
    const nameLower = n.name.toLowerCase().replace(/\s*\([^)]*\)/g, "").trim();
    if (nameLower && lower.includes(nameLower)) neighborhoods.add(n.name);
  }

  const uniqueCities = [...new Set(NEIGHBORHOODS.map((n) => n.city))];
  for (const city of uniqueCities) {
    if (lower.includes(city.toLowerCase())) cities.add(city);
  }

  for (const [alias, resolved] of Object.entries(CITY_ALIASES)) {
    if (lower.includes(alias) && resolved !== "__ANY__") cities.add(resolved);
  }

  return { neighborhoods: [...neighborhoods], cities: [...cities] };
}

export async function parseQuery(rawQuery: string): Promise<ParsedQuery> {
  const [llmResult, locations] = await Promise.all([extractFilters(rawQuery), Promise.resolve(extractLocations(rawQuery))]);

  return {
    minPrice: llmResult.minPrice ?? undefined,
    maxPrice: llmResult.maxPrice ?? undefined,
    minBeds: llmResult.minBeds ?? undefined,
    minBaths: llmResult.minBaths ?? undefined,
    propertyTypes: llmResult.propertyTypes,
    neighborhoods: locations.neighborhoods,
    cities: locations.cities,
    keyPhrases: llmResult.keyPhrases,
    rawQuery,
  };
}
