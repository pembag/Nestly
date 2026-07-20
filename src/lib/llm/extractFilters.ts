import { PropertyType } from "@prisma/client";
import { openai, CHAT_MODEL } from "./openaiClient";

export type LLMExtractedFilters = {
  minPrice: number | null;
  maxPrice: number | null;
  minBeds: number | null;
  minBaths: number | null;
  propertyTypes: PropertyType[];
  keyPhrases: string[];
};

const SYSTEM_PROMPT = `You extract structured search filters from a natural-language home-buying query for a Minneapolis-St. Paul real estate search app.

Rules:
- Convert shorthand prices like "500k" or "$1.2M" to full numbers.
- minPrice/maxPrice/minBeds/minBaths should be null if not mentioned. Treat a mentioned count as a minimum (e.g. "3 bedroom" means minBeds=3).
- propertyTypes: only include SINGLE_FAMILY, CONDO, TOWNHOME, or MULTI_FAMILY if explicitly implied ("house" = SINGLE_FAMILY). Leave empty if not mentioned.
- keyPhrases: short qualitative phrases describing what the buyer wants beyond hard numeric/type/location filters (e.g. "quiet street", "modern kitchen", "walkable", "near good schools"). Do not repeat location names, prices, bed/bath counts, or property types here.
- Do not invent details the query doesn't imply.`;

const SCHEMA = {
  name: "housing_query_filters",
  strict: true,
  schema: {
    type: "object",
    properties: {
      minPrice: { type: ["number", "null"] },
      maxPrice: { type: ["number", "null"] },
      minBeds: { type: ["number", "null"] },
      minBaths: { type: ["number", "null"] },
      propertyTypes: {
        type: "array",
        items: { type: "string", enum: ["SINGLE_FAMILY", "CONDO", "TOWNHOME", "MULTI_FAMILY"] },
      },
      keyPhrases: { type: "array", items: { type: "string" } },
    },
    required: ["minPrice", "maxPrice", "minBeds", "minBaths", "propertyTypes", "keyPhrases"],
    additionalProperties: false,
  },
} as const;

export async function extractFilters(query: string): Promise<LLMExtractedFilters> {
  const completion = await openai.chat.completions.create({
    model: CHAT_MODEL,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: query },
    ],
    response_format: { type: "json_schema", json_schema: SCHEMA },
  });

  const content = completion.choices[0]?.message?.content;
  if (!content) throw new Error("LLM returned no content for filter extraction");

  const parsed = JSON.parse(content);
  return {
    minPrice: parsed.minPrice ?? null,
    maxPrice: parsed.maxPrice ?? null,
    minBeds: parsed.minBeds ?? null,
    minBaths: parsed.minBaths ?? null,
    propertyTypes: parsed.propertyTypes ?? [],
    keyPhrases: parsed.keyPhrases ?? [],
  };
}
