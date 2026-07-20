import "dotenv/config";
import { PrismaClient, PropertyType, Prisma } from "@prisma/client";
import { NEIGHBORHOODS, Neighborhood } from "../src/lib/data/neighborhoods";
import { embedBatch } from "../src/lib/llm/embed";

const prisma = new PrismaClient();

const TOTAL_LISTINGS = 600;

const HOUSE_ADJECTIVES = [
  "beautifully updated",
  "move-in ready",
  "meticulously maintained",
  "sun-filled",
  "cozy",
  "spacious",
  "charming",
  "newly renovated",
  "classic",
  "modern",
];

const FEATURES = [
  "hardwood floors throughout",
  "an updated kitchen with stainless steel appliances",
  "a finished basement",
  "an attached two-car garage",
  "a private backyard patio",
  "large south-facing windows",
  "an open-concept layout",
  "a wood-burning fireplace",
  "granite countertops",
  "a primary suite with a walk-in closet",
  "a fenced-in yard",
  "central air conditioning",
  "a screened-in porch",
  "vaulted ceilings",
  "an in-unit washer and dryer",
  "a dedicated home office nook",
];

const CLOSERS = [
  "Don't miss this one.",
  "A rare find in this market.",
  "Priced to sell quickly.",
  "Perfect for first-time buyers.",
  "Ideal for growing families.",
  "A commuter's dream location.",
  "Steps from local shops and cafes.",
  "Move in before the season changes.",
];

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[randInt(0, arr.length - 1)];
}

function pickN<T>(arr: T[], n: number): T[] {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n);
}

function pickWeightedPropertyType(weights: Neighborhood["propertyTypeWeights"]): PropertyType {
  const entries = Object.entries(weights) as [PropertyType, number][];
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let r = Math.random() * total;
  for (const [type, w] of entries) {
    if (r < w) return type;
    r -= w;
  }
  return entries[0][0];
}

function bedsBathsSqftFor(type: PropertyType): { beds: number; baths: number; sqft: number } {
  switch (type) {
    case "CONDO": {
      const beds = randInt(1, 3);
      return { beds, baths: beds >= 2 ? 2 : 1, sqft: 550 + beds * 320 + randInt(-80, 120) };
    }
    case "TOWNHOME": {
      const beds = randInt(2, 4);
      return { beds, baths: 1.5 + Math.min(beds - 2, 2), sqft: 1100 + beds * 300 + randInt(-100, 150) };
    }
    case "MULTI_FAMILY": {
      const beds = randInt(4, 8);
      return { beds, baths: Math.max(2, Math.round(beds / 2)), sqft: 1800 + beds * 350 + randInt(-150, 250) };
    }
    case "SINGLE_FAMILY":
    default: {
      const beds = randInt(2, 5);
      return { beds, baths: 1 + Math.min(beds - 1, 3) * (Math.random() > 0.4 ? 1 : 0.5), sqft: 950 + beds * 380 + randInt(-150, 300) };
    }
  }
}

function priceFor(neighborhood: Neighborhood, type: PropertyType, beds: number, sqft: number, yearBuilt: number): number {
  const typeFactor = type === "CONDO" ? 0.72 : type === "TOWNHOME" ? 0.85 : type === "MULTI_FAMILY" ? 1.35 : 1;
  const sqftFactor = sqft / 2200;
  const ageFactor = yearBuilt > 2015 ? 1.12 : yearBuilt < 1950 ? 0.94 : 1;
  const noise = 0.85 + Math.random() * 0.3;
  const price = neighborhood.medianPrice * typeFactor * (0.55 + sqftFactor * 0.7) * ageFactor * noise;
  return Math.round(price / 500) * 500;
}

function buildDescription(neighborhood: Neighborhood, type: PropertyType, beds: number, baths: number): string {
  const adjective = pick(HOUSE_ADJECTIVES);
  const typeLabel =
    type === "SINGLE_FAMILY" ? "single-family home" : type === "CONDO" ? "condo" : type === "TOWNHOME" ? "townhome" : "multi-family property";
  const features = pickN(FEATURES, 3).join(", ");
  const tags = pickN(neighborhood.characterTags, Math.min(2, neighborhood.characterTags.length)).join(" and ");
  const closer = pick(CLOSERS);

  return `A ${adjective} ${beds}-bedroom, ${baths}-bath ${typeLabel} in ${neighborhood.name}, ${neighborhood.city}. Features ${features}. This home is ${tags}. ${closer}`;
}

async function main() {
  console.log(`Clearing existing listings...`);
  await prisma.listing.deleteMany();

  console.log(`Generating ${TOTAL_LISTINGS} mock listings...`);
  const listings: Prisma.ListingCreateManyInput[] = [];

  for (let i = 0; i < TOTAL_LISTINGS; i++) {
    const neighborhood = pick(NEIGHBORHOODS);
    const propertyType = pickWeightedPropertyType(neighborhood.propertyTypeWeights);
    const { beds, baths, sqft } = bedsBathsSqftFor(propertyType);
    const yearBuilt = randInt(1900, 2024);
    const price = priceFor(neighborhood, propertyType, beds, sqft, yearBuilt);

    const streetNumber = randInt(100, 9999);
    const street = pick(neighborhood.streetNames);

    const latJitter = (Math.random() - 0.5) * 0.025;
    const lngJitter = (Math.random() - 0.5) * 0.025;

    listings.push({
      address: `${streetNumber} ${street}`,
      city: neighborhood.city,
      state: "MN",
      zip: `551${randInt(1, 99).toString().padStart(2, "0")}`,
      neighborhood: neighborhood.name,
      lat: neighborhood.lat + latJitter,
      lng: neighborhood.lng + lngJitter,
      propertyType,
      price,
      beds,
      baths,
      sqft,
      lotSizeSqft: propertyType === "CONDO" ? null : randInt(2500, 12000),
      yearBuilt,
      hoaFeeMonthly: propertyType === "CONDO" ? randInt(180, 520) : propertyType === "TOWNHOME" ? randInt(120, 320) : null,
      schoolDistrict: neighborhood.schoolDistrict,
      description: buildDescription(neighborhood, propertyType, beds, Number(baths.toFixed(1))),
      daysOnMarket: randInt(1, 150),
    });
  }

  console.log(`Computing embeddings for ${listings.length} listings...`);
  const BATCH_SIZE = 100;
  for (let i = 0; i < listings.length; i += BATCH_SIZE) {
    const batch = listings.slice(i, i + BATCH_SIZE);
    const vectors = await embedBatch(batch.map((l) => l.description));
    batch.forEach((listing, idx) => {
      listing.embedding = vectors[idx];
    });
    console.log(`Embedded ${Math.min(i + BATCH_SIZE, listings.length)}/${listings.length}`);
  }

  await prisma.listing.createMany({ data: listings });
  console.log(`Seeded ${listings.length} listings.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
