import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { parseQuery } from "@/lib/search/parseQuery";
import { rankByRelevance } from "@/lib/search/rankByRelevance";

const RESULT_COUNT = 15;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const query = typeof body?.query === "string" ? body.query.trim() : "";

  if (!query) {
    return NextResponse.json({ error: "query is required" }, { status: 400 });
  }

  const parsed = parseQuery(query);

  const where: Prisma.ListingWhereInput = {};
  if (parsed.minPrice !== undefined || parsed.maxPrice !== undefined) {
    where.price = {
      ...(parsed.minPrice !== undefined ? { gte: parsed.minPrice } : {}),
      ...(parsed.maxPrice !== undefined ? { lte: parsed.maxPrice } : {}),
    };
  }
  if (parsed.minBeds !== undefined) where.beds = { gte: parsed.minBeds };
  if (parsed.minBaths !== undefined) where.baths = { gte: parsed.minBaths };
  if (parsed.propertyTypes.length > 0) where.propertyType = { in: parsed.propertyTypes };
  if (parsed.neighborhoods.length > 0 || parsed.cities.length > 0) {
    where.OR = [
      ...(parsed.neighborhoods.length > 0 ? [{ neighborhood: { in: parsed.neighborhoods } }] : []),
      ...(parsed.cities.length > 0 ? [{ city: { in: parsed.cities } }] : []),
    ];
  }

  const candidates = await prisma.listing.findMany({ where });
  const ranked = rankByRelevance(candidates, parsed.keywords);
  const results = ranked.slice(0, RESULT_COUNT);

  return NextResponse.json({
    parsed: {
      minPrice: parsed.minPrice,
      maxPrice: parsed.maxPrice,
      minBeds: parsed.minBeds,
      minBaths: parsed.minBaths,
      propertyTypes: parsed.propertyTypes,
      neighborhoods: parsed.neighborhoods,
      cities: parsed.cities,
      keywords: parsed.keywords,
    },
    totalMatches: candidates.length,
    results,
  });
}
