import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";

const recommendationsRouter = Router();

/** Ratings are 1-10; 7+ counts as a genuine endorsement. */
const HIGH_SCORE_THRESHOLD = 7;

type NetworkRating = {
  score: number;
  userId: string;
  notes: string | null;
  createdAt: Date;
  user: { id: string; displayName: string };
  restaurant: {
    id: string;
    name: string;
    address: string;
    city: string;
    cuisine: string;
    lat: number | null;
    lng: number | null;
  };
};

type RecommendationAggregate = {
  restaurantId: string;
  name: string;
  address: string;
  city: string;
  cuisine: string;
  lat: number | null;
  lng: number | null;
  endorsementCount: number;
  networkAverageScore: number;
  recommendationScore: number;
  endorsedBy: string[];
  sampleNotes: string[];
};

recommendationsRouter.get(
  "/feed",
  requireAuth,
  async (request: AuthenticatedRequest, response) => {
    const userId = request.authUser!.id;
    const requestedLimit = Number(request.query.limit) || 20;
    const limit = Math.min(50, Math.max(1, requestedLimit));

    // Who they follow + what they've already rated (excluded from recommendations), concurrently.
    const [follows, ownRatings] = await Promise.all([
      prisma.follow.findMany({ where: { followerId: userId }, select: { followingId: true } }),
      prisma.rating.findMany({ where: { userId }, select: { restaurantId: true } }),
    ]);

    const followingIds = follows.map((f: { followingId: string }) => f.followingId);
    const alreadyRated = ownRatings.map((r: { restaurantId: string }) => r.restaurantId);

    if (followingIds.length === 0) {
      const globalRatings = await prisma.rating.findMany({
        where: { score: { gte: HIGH_SCORE_THRESHOLD }, userId: { not: userId }, restaurantId: { notIn: alreadyRated } },
        include: {
          user: { select: { id: true, displayName: true } },
          restaurant: { select: { id: true, name: true, address: true, city: true, cuisine: true, lat: true, lng: true } },
        },
        orderBy: { score: "desc" },
        take: 100,
      });

      const gMap = new Map<string, RecommendationAggregate & { totalScore: number; endorsers: Set<string> }>();
      for (const rating of globalRatings as unknown as NetworkRating[]) {
        const key = rating.restaurant.id;
        const existing = gMap.get(key);
        if (!existing) {
          gMap.set(key, { ...rating.restaurant, restaurantId: rating.restaurant.id, endorsementCount: 1, networkAverageScore: rating.score, recommendationScore: rating.score, endorsedBy: [], sampleNotes: rating.notes ? [rating.notes] : [], totalScore: rating.score, endorsers: new Set([rating.user.displayName]) });
          continue;
        }
        existing.endorsementCount += 1;
        existing.totalScore += rating.score;
        existing.endorsers.add(rating.user.displayName);
        if (rating.notes && existing.sampleNotes.length < 3) existing.sampleNotes.push(rating.notes);
      }

      const discoveryFeed = [...gMap.values()].map(item => {
        const average = item.totalScore / item.endorsementCount;
        return {
          ...item,
          networkAverageScore: Math.round(average * 10) / 10,
          recommendationScore: Math.round((average * Math.log2(item.endorsementCount + 1)) * 10) / 10,
          endorsedBy: [...item.endorsers].slice(0, 5),
        };
      }).sort((a, b) => b.recommendationScore - a.recommendationScore).slice(0, limit);

      return response.json({
        data: discoveryFeed,
        meta: { followingCount: 0, candidateRatings: globalRatings.length, limit, isDiscoveryFallback: true },
      });
    }

    const networkRatings = (await prisma.rating.findMany({
      where: {
        userId: { in: followingIds },
        score: { gte: HIGH_SCORE_THRESHOLD },
        restaurantId: { notIn: alreadyRated },
      },
      include: {
        user: {
          select: {
            id: true,
            displayName: true,
          },
        },
        restaurant: {
          select: {
            id: true,
            name: true,
            address: true,
            city: true,
            cuisine: true,
            lat: true,
            lng: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 300,
    })) as NetworkRating[];

    const aggregateMap = new Map<string, RecommendationAggregate & { totalScore: number; endorsers: Set<string> }>();

    for (const rating of networkRatings) {
      const key = rating.restaurant.id;
      const existing = aggregateMap.get(key);

      if (!existing) {
        aggregateMap.set(key, {
          restaurantId: rating.restaurant.id,
          name: rating.restaurant.name,
          address: rating.restaurant.address,
          city: rating.restaurant.city,
          cuisine: rating.restaurant.cuisine,
          lat: rating.restaurant.lat,
          lng: rating.restaurant.lng,
          endorsementCount: 1,
          networkAverageScore: rating.score,
          recommendationScore: rating.score,
          endorsedBy: [],
          sampleNotes: rating.notes ? [rating.notes] : [],
          totalScore: rating.score,
          endorsers: new Set([rating.user.displayName]),
        });
        continue;
      }

      existing.endorsementCount += 1;
      existing.totalScore += rating.score;
      existing.endorsers.add(rating.user.displayName);
      if (rating.notes && existing.sampleNotes.length < 3) {
        existing.sampleNotes.push(rating.notes);
      }
    }

    const recommendations = [...aggregateMap.values()]
      .map((item) => {
        const average = item.totalScore / item.endorsementCount;
        const recommendationScore = Math.round((average * Math.log2(item.endorsementCount + 1)) * 10) / 10;

        return {
          restaurantId: item.restaurantId,
          name: item.name,
          address: item.address,
          city: item.city,
          cuisine: item.cuisine,
          lat: item.lat,
          lng: item.lng,
          endorsementCount: item.endorsementCount,
          networkAverageScore: Math.round(average * 10) / 10,
          recommendationScore,
          endorsedBy: [...item.endorsers].slice(0, 5),
          sampleNotes: item.sampleNotes,
        };
      })
      .sort((a, b) => b.recommendationScore - a.recommendationScore)
      .slice(0, limit);

    response.json({
      data: recommendations,
      meta: {
        followingCount: followingIds.length,
        candidateRatings: networkRatings.length,
        limit,
      },
    });
  },
);

/** Bayesian average: pulls low-sample restaurants toward a neutral prior. */
function bayesian(avg: number, count: number, priorMean = 5, priorWeight = 3) {
  return (avg * count + priorMean * priorWeight) / (count + priorWeight);
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

const restaurantCardSelect = {
  id: true, name: true, address: true, city: true, cuisine: true, lat: true, lng: true, sponsored: true,
} as const;

// GET /recommendations/nearby?lat=&lng=&radiusKm=&limit= — highly rated places close to the user (public)
recommendationsRouter.get("/nearby", async (request, response) => {
  const lat = Number(request.query.lat);
  const lng = Number(request.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    response.status(400).json({ message: "Valid lat and lng query parameters are required" });
    return;
  }
  const radiusKm = Math.min(100, Math.max(1, Number(request.query.radiusKm) || 15));
  const limit = Math.min(30, Math.max(1, Number(request.query.limit) || 12));

  // Cheap bounding-box prefilter in the DB, exact distance in JS.
  const latDelta = radiusKm / 111;
  const lngDelta = radiusKm / (111 * Math.max(0.01, Math.cos((lat * Math.PI) / 180)));
  const candidates = await prisma.restaurant.findMany({
    where: {
      lat: { gte: lat - latDelta, lte: lat + latDelta },
      lng: { gte: lng - lngDelta, lte: lng + lngDelta },
    },
    select: {
      ...restaurantCardSelect,
      // Newest photo only, for the card image.
      ratings: { select: { photoUrls: true }, where: { photoUrls: { isEmpty: false } }, orderBy: { createdAt: "desc" }, take: 1 },
    },
    take: 500,
  });

  const inRadius = candidates
    .filter((r) => r.lat !== null && r.lng !== null)
    .map(({ ratings, ...r }) => ({
      ...r,
      coverPhotoUrl: ratings[0]?.photoUrls[0] ?? null,
      distanceKm: haversineKm(lat, lng, r.lat!, r.lng!),
    }))
    .filter((r) => r.distanceKm <= radiusKm);

  const stats = inRadius.length
    ? await prisma.rating.groupBy({
        by: ["restaurantId"],
        where: { restaurantId: { in: inRadius.map((r) => r.id) } },
        _avg: { score: true },
        _count: { score: true },
      })
    : [];
  const statsById = new Map(stats.map((s) => [s.restaurantId, s]));

  const data = inRadius
    .map((r) => {
      const s = statsById.get(r.id);
      const count = s?._count.score ?? 0;
      const avg = s?._avg.score ?? null;
      // Quality first, gently penalised by distance. Unrated places sit just below neutral.
      const quality = avg !== null ? bayesian(avg, count) : 4;
      return {
        ...r,
        distanceKm: Math.round(r.distanceKm * 10) / 10,
        averageScore: avg !== null ? Math.round(avg * 10) / 10 : null,
        ratingCount: count,
        rank: quality - r.distanceKm / radiusKm,
      };
    })
    .sort((a, b) => b.rank - a.rank)
    .slice(0, limit)
    .map(({ rank: _rank, ...rest }) => rest);

  response.json({ data, meta: { radiusKm, total: data.length } });
});

// GET /recommendations/similar — places resembling the ones the user loved
recommendationsRouter.get("/similar", requireAuth, async (request: AuthenticatedRequest, response) => {
  const userId = request.authUser!.id;
  const limit = Math.min(30, Math.max(1, Number(request.query.limit) || 12));

  const mine = await prisma.rating.findMany({
    where: { userId },
    select: {
      score: true,
      restaurantId: true,
      tags: { select: { name: true } },
      restaurant: { select: { name: true, cuisine: true } },
    },
  });
  const loved = mine.filter((r) => r.score >= HIGH_SCORE_THRESHOLD);
  if (loved.length === 0) {
    response.json({ data: [], meta: { basedOn: 0 } });
    return;
  }

  // Weighted taste profile from what the user loved.
  const cuisineWeight = new Map<string, number>();
  const tagWeight = new Map<string, number>();
  const cuisineAnchor = new Map<string, string>(); // cuisine -> best-loved restaurant (for the "because" line)
  for (const r of [...loved].sort((a, b) => b.score - a.score)) {
    const c = r.restaurant.cuisine.toLowerCase();
    cuisineWeight.set(c, (cuisineWeight.get(c) ?? 0) + r.score);
    if (!cuisineAnchor.has(c)) cuisineAnchor.set(c, r.restaurant.name);
    for (const t of r.tags) tagWeight.set(t.name, (tagWeight.get(t.name) ?? 0) + r.score);
  }
  const maxCuisine = Math.max(...cuisineWeight.values());
  const topTags = [...tagWeight.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const topTagNames = topTags.map(([t]) => t);
  const topTagTotal = topTags.slice(0, 3).reduce((s, [, w]) => s + w, 0) || 1;

  const ratedIds = mine.map((r) => r.restaurantId);
  const candidates = await prisma.restaurant.findMany({
    where: {
      id: { notIn: ratedIds },
      OR: [
        ...[...cuisineWeight.keys()].map((c) => ({ cuisine: { equals: c, mode: "insensitive" as const } })),
        ...(topTagNames.length ? [{ ratings: { some: { tags: { some: { name: { in: topTagNames } } } } } }] : []),
      ],
    },
    select: { ...restaurantCardSelect, ratings: { select: { score: true, photoUrls: true, tags: { select: { name: true } } }, orderBy: { createdAt: "desc" } } },
    take: 300,
  });

  const data = candidates
    .map((r) => {
      const count = r.ratings.length;
      const avg = count ? r.ratings.reduce((s, x) => s + x.score, 0) / count : null;
      const cuisineSim = (cuisineWeight.get(r.cuisine.toLowerCase()) ?? 0) / maxCuisine;
      const theirTags = new Set(r.ratings.flatMap((x) => x.tags.map((t) => t.name)));
      const sharedTags = topTagNames.filter((t) => theirTags.has(t));
      const tagSim = Math.min(1, sharedTags.reduce((s, t) => s + (tagWeight.get(t) ?? 0), 0) / topTagTotal);
      const similarity = 0.6 * cuisineSim + 0.4 * tagSim;
      const quality = avg !== null ? bayesian(avg, count) / 10 : 0.45;
      const anchor = cuisineAnchor.get(r.cuisine.toLowerCase());
      return {
        id: r.id, name: r.name, address: r.address, city: r.city, cuisine: r.cuisine,
        lat: r.lat, lng: r.lng, sponsored: r.sponsored,
        coverPhotoUrl: r.ratings.find((x) => x.photoUrls.length > 0)?.photoUrls[0] ?? null,
        averageScore: avg !== null ? Math.round(avg * 10) / 10 : null,
        ratingCount: count,
        sharedTags: sharedTags.slice(0, 3),
        reason: anchor
          ? `Because you loved ${anchor}`
          : `Shares your taste for ${sharedTags.slice(0, 2).join(" & ")}`,
        rank: similarity * 0.65 + quality * 0.35,
      };
    })
    .filter((r) => r.rank > 0.2)
    .sort((a, b) => b.rank - a.rank)
    .slice(0, limit)
    .map(({ rank: _rank, ...rest }) => rest);

  response.json({ data, meta: { basedOn: loved.length } });
});

export { recommendationsRouter };

