import type { Metadata } from "next";
import { Suspense } from "react";
import type { Restaurant } from "../../../lib/api";
import { serverApiGet } from "../../../lib/server-api";
import RestaurantDetail from "./RestaurantDetail";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const res = await serverApiGet<{ restaurant: Restaurant }>(`/restaurants/${id}`);
  if (!res) {
    return { title: "Restaurant | PalatePass", description: "Discover trusted restaurant reviews and collections." };
  }
  const { restaurant } = res;
  const description = `${restaurant.cuisine} in ${restaurant.city}${
    restaurant.averageScore !== null ? ` · ${restaurant.averageScore.toFixed(1)}/10 from ${restaurant.ratingCount} trusted ratings` : ""
  }. See what people you trust think on PalatePass.`;
  return {
    title: `${restaurant.name} | PalatePass`,
    description,
    openGraph: { title: restaurant.name, description },
  };
}

export default function Page() {
  // Suspense boundary for useSearchParams (scan-to-rate ?rate=1).
  return (
    <Suspense>
      <RestaurantDetail />
    </Suspense>
  );
}
