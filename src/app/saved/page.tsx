import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SavedSearchesList } from "@/components/SavedSearchesList";
import { FavoritesGrid } from "@/components/FavoritesGrid";

export default async function SavedPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const [savedSearches, favorites] = await Promise.all([
    prisma.savedSearch.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, query: true },
    }),
    prisma.favorite.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      include: { listing: true },
    }),
  ]);

  const favoritedListings = favorites.map(({ listing }) => {
    const { embedding: _embedding, ...rest } = listing;
    return { ...rest, relevanceScore: 0 };
  });

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-black">
      <main className="mx-auto flex max-w-5xl flex-col gap-10 px-6 py-16">
        <section>
          <h1 className="text-2xl font-semibold">Saved searches</h1>
          <SavedSearchesList initialSearches={savedSearches} />
        </section>

        <section>
          <h1 className="text-2xl font-semibold">Favorited listings</h1>
          <FavoritesGrid initialListings={favoritedListings} />
        </section>
      </main>
    </div>
  );
}
