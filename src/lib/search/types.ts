import type { Listing, PropertyType } from "@prisma/client";

export type ParsedFilters = {
  minPrice?: number;
  maxPrice?: number;
  minBeds?: number;
  minBaths?: number;
  propertyTypes: PropertyType[];
  neighborhoods: string[];
  cities: string[];
  keyPhrases: string[];
};

export type SearchResult = Omit<Listing, "embedding"> & { relevanceScore: number };

export type SearchResponse = {
  parsed: ParsedFilters;
  totalMatches: number;
  results: SearchResult[];
};
