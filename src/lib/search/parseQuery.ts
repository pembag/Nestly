import { PropertyType } from "@prisma/client";
import { NEIGHBORHOODS } from "@/lib/data/neighborhoods";

export type ParsedQuery = {
  minPrice?: number;
  maxPrice?: number;
  minBeds?: number;
  minBaths?: number;
  propertyTypes: PropertyType[];
  neighborhoods: string[];
  cities: string[];
  /** Leftover descriptive terms, used for semantic-style text-overlap ranking. */
  keywords: string[];
  rawQuery: string;
};

const STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "with", "in", "on", "at", "near", "for", "of", "to",
  "i", "im", "want", "looking", "need", "find", "me", "please", "house", "home", "homes",
  "houses", "property", "properties", "listing", "listings", "under", "over", "between",
  "less", "more", "than", "least", "at", "up", "bed", "beds", "bedroom", "bedrooms", "br",
  "bath", "baths", "bathroom", "bathrooms", "ba", "is", "that", "has", "have", "with",
  "some", "any", "good", "great", "would", "like", "ideally", "budget", "around", "about",
]);

function parseMoneyToken(numStr: string, suffix: string | undefined): number {
  let value = parseFloat(numStr.replace(/,/g, ""));
  const s = (suffix || "").toLowerCase();
  if (s === "k" || s === "thousand") value *= 1_000;
  if (s === "m" || s === "million") value *= 1_000_000;
  return Math.round(value);
}

function extractPriceRange(text: string): { minPrice?: number; maxPrice?: number; consumed: string } {
  let consumed = text;
  let minPrice: number | undefined;
  let maxPrice: number | undefined;

  const MONEY = String.raw`\$?\s?(\d[\d,]*\.?\d*)\s?(k|m|thousand|million)?`;

  const betweenRe = new RegExp(String.raw`between\s+${MONEY}\s+(?:and|-|to)\s+${MONEY}`, "i");
  const betweenMatch = text.match(betweenRe);
  if (betweenMatch) {
    const a = parseMoneyToken(betweenMatch[1], betweenMatch[2]);
    const b = parseMoneyToken(betweenMatch[3], betweenMatch[4]);
    minPrice = Math.min(a, b);
    maxPrice = Math.max(a, b);
    consumed = consumed.replace(betweenMatch[0], " ");
  }

  const rangeRe = new RegExp(String.raw`${MONEY}\s?(?:-|to)\s?${MONEY}`, "i");
  const rangeMatch = maxPrice === undefined ? consumed.match(rangeRe) : null;
  if (rangeMatch && (rangeMatch[0].includes("$") || rangeMatch[2] || rangeMatch[4])) {
    const a = parseMoneyToken(rangeMatch[1], rangeMatch[2]);
    const b = parseMoneyToken(rangeMatch[3], rangeMatch[4]);
    minPrice = Math.min(a, b);
    maxPrice = Math.max(a, b);
    consumed = consumed.replace(rangeMatch[0], " ");
  }

  const underRe = new RegExp(String.raw`(?:under|below|less than|max(?:imum)?(?: of)?|up to)\s+${MONEY}`, "i");
  const underMatch = consumed.match(underRe);
  if (underMatch && maxPrice === undefined) {
    maxPrice = parseMoneyToken(underMatch[1], underMatch[2]);
    consumed = consumed.replace(underMatch[0], " ");
  }

  const overRe = new RegExp(String.raw`(?:over|above|more than|min(?:imum)?(?: of)?|at least)\s+${MONEY}`, "i");
  const overMatch = consumed.match(overRe);
  if (overMatch && minPrice === undefined && /[\d]/.test(overMatch[1])) {
    minPrice = parseMoneyToken(overMatch[1], overMatch[2]);
    consumed = consumed.replace(overMatch[0], " ");
  }

  // Bare "$500k" / "$500,000" with no min/max context defaults to a ceiling — most users
  // typing a bare price mean "around/up to this much."
  if (minPrice === undefined && maxPrice === undefined) {
    const bareRe = new RegExp(String.raw`\$\s?(\d[\d,]*\.?\d*)\s?(k|m|thousand|million)?`, "i");
    const bareMatch = consumed.match(bareRe);
    if (bareMatch) {
      maxPrice = parseMoneyToken(bareMatch[1], bareMatch[2]);
      consumed = consumed.replace(bareMatch[0], " ");
    }
  }

  return { minPrice, maxPrice, consumed };
}

function extractMinCount(text: string, unitWords: string[]): { value?: number; consumed: string } {
  let consumed = text;
  const unitAlt = unitWords.join("|");
  const plusRe = new RegExp(String.raw`(\d+)\s?\+\s?(?:${unitAlt})\b`, "i");
  const atLeastRe = new RegExp(String.raw`at least\s+(\d+)\s?(?:${unitAlt})\b`, "i");
  const plainRe = new RegExp(String.raw`(\d+)\s?(?:${unitAlt})\b`, "i");

  let match = consumed.match(plusRe) || consumed.match(atLeastRe);
  if (!match) match = consumed.match(plainRe);
  if (!match) return { value: undefined, consumed };

  consumed = consumed.replace(match[0], " ");
  return { value: parseInt(match[1], 10), consumed };
}

const PROPERTY_TYPE_PATTERNS: { re: RegExp; type: PropertyType }[] = [
  { re: /single[\s-]?family/i, type: PropertyType.SINGLE_FAMILY },
  { re: /\bhouse\b/i, type: PropertyType.SINGLE_FAMILY },
  { re: /\bcondo(?:minium)?s?\b/i, type: PropertyType.CONDO },
  { re: /town\s?home|town\s?house/i, type: PropertyType.TOWNHOME },
  { re: /multi[\s-]?family|duplex|triplex|fourplex/i, type: PropertyType.MULTI_FAMILY },
];

function extractPropertyTypes(text: string): { types: PropertyType[]; consumed: string } {
  let consumed = text;
  const types = new Set<PropertyType>();
  for (const { re, type } of PROPERTY_TYPE_PATTERNS) {
    const match = consumed.match(re);
    if (match) {
      types.add(type);
      consumed = consumed.replace(match[0], " ");
    }
  }
  return { types: [...types], consumed };
}

const CITY_ALIASES: Record<string, string> = {
  "twin cities": "__ANY__",
  "minneapolis": "Minneapolis",
  "st paul": "St. Paul",
  "st. paul": "St. Paul",
  "saint paul": "St. Paul",
};

function extractLocations(text: string): { neighborhoods: string[]; cities: string[]; consumed: string } {
  let consumed = text;
  const neighborhoods = new Set<string>();
  const cities = new Set<string>();

  for (const n of NEIGHBORHOODS) {
    const nameLower = n.name.toLowerCase().replace(/\s*\([^)]*\)/g, "").trim();
    if (nameLower && consumed.toLowerCase().includes(nameLower)) {
      neighborhoods.add(n.name);
      consumed = consumed.replace(new RegExp(nameLower, "i"), " ");
    }
  }

  const uniqueCities = [...new Set(NEIGHBORHOODS.map((n) => n.city))];
  for (const city of uniqueCities) {
    if (consumed.toLowerCase().includes(city.toLowerCase())) {
      cities.add(city);
      consumed = consumed.replace(new RegExp(city.replace(".", "\\.?"), "i"), " ");
    }
  }

  for (const [alias, resolved] of Object.entries(CITY_ALIASES)) {
    if (consumed.toLowerCase().includes(alias)) {
      if (resolved !== "__ANY__") cities.add(resolved);
      consumed = consumed.replace(new RegExp(alias, "i"), " ");
    }
  }

  return { neighborhoods: [...neighborhoods], cities: [...cities], consumed };
}

export function parseQuery(rawQuery: string): ParsedQuery {
  let working = rawQuery;

  const { minPrice, maxPrice, consumed: afterPrice } = extractPriceRange(working);
  working = afterPrice;

  const { value: minBeds, consumed: afterBeds } = extractMinCount(working, ["bed", "beds", "bedroom", "bedrooms", "br"]);
  working = afterBeds;

  const { value: minBaths, consumed: afterBaths } = extractMinCount(working, ["bath", "baths", "bathroom", "bathrooms", "ba"]);
  working = afterBaths;

  const { types: propertyTypes, consumed: afterTypes } = extractPropertyTypes(working);
  working = afterTypes;

  const { neighborhoods, cities, consumed: afterLocations } = extractLocations(working);
  working = afterLocations;

  const keywords = working
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 2 && !STOPWORDS.has(w) && Number.isNaN(Number(w)));

  return {
    minPrice,
    maxPrice,
    minBeds,
    minBaths,
    propertyTypes,
    neighborhoods,
    cities,
    keywords: [...new Set(keywords)],
    rawQuery,
  };
}
