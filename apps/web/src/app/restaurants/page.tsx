import type { Metadata } from "next";
import RestaurantsPage from "./RestaurantExplorer";

export const metadata: Metadata = {
  title: "Explore Restaurants | PalatePass",
  description:
    "Explore restaurants rated by people you trust. Search by name, cuisine or city, or browse the map.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value)?.slice(0, 100) ?? "";

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const sortParam = first(params.sort);
  const sort = sortParam === "popular" || sortParam === "new" ? sortParam : "top";
  const near = first(params.near) === "1";
  return (
    <RestaurantsPage
      // Re-mount when arriving from a different home-page search.
      key={`${first(params.q)}|${first(params.cuisine)}|${first(params.city)}|${sort}|${near}`}
      initialQuery={first(params.q)}
      initialCuisine={first(params.cuisine)}
      initialCity={first(params.city)}
      initialSort={sort}
      initialNear={near}
    />
  );
}
