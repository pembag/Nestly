import type { Listing, PropertyType } from "@prisma/client";

export type ParsedFilters = {
  minPrice?: number;
  maxPrice?: number;
  minBeds?: number;
  minBaths?: number;
  propertyTypes: PropertyType[];
  neighborhoods: string[];
  cities: string[];
  keywords: string[];
};

export type SearchResult = Listing & { relevanceScore: number };

export type SearchResponse = {
  parsed: ParsedFilters;
  totalMatches: number;
  results: SearchResult[];
};
