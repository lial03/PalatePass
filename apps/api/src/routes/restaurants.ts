import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";

type RestaurantListRow = {
  id: string; name: string; address: string; city: string; cuisine: string;
  countryCode: string | null; countryName: string | null; googlePlaceId: string | null; submissionNotes: string | null;
  lat: number | null; lng: number | null; createdBy: string; createdAt: Date; sponsored: boolean;
  _count: { ratings: number };
  ratings: { photoUrls: string[] }[];
};

type RatingRow = {
  id: string; score: number; notes: string | null; userId: string; createdAt: Date;
  photoUrls: string[]; budgetTier: string | null; budgetAmount: number | null; budgetCurrency: string | null;
  user: { id: string; displayName: string; avatarUrl: string | null };
  tags: { name: string }[];
};

type TagName = { name: string };

const restaurantsRouter = Router();

const createRestaurantSchema = z.object({
  name: z.string().min(1).max(120),
  address: z.string().min(1),
  city: z.string().min(1).max(80),
  country: z.string().optional(),
  countryCode: z.string().max(5).optional(),
  countryName: z.string().min(2).max(80).optional(),
  cuisine: z.string().min(1).max(60),
  googlePlaceId: z.string().max(180).optional(),
  submissionNotes: z.string().max(600).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  placeId: z.string().optional(),
  // NOTE: `sponsored` is intentionally not accepted from clients — it is a paid placement.
});

const createRatingSchema = z.object({
  score: z.number().int().min(1).max(10),
  notes: z.string().max(1000).optional(),
  tags: z.array(z.string().min(1).max(40)).max(10).default([]),
  photoUrls: z.array(z.string().url().max(500)).max(8).default([]),
  images: z.array(z.string().url()).max(5).default([]),
  budgetTier: z.enum(["budget", "mid", "premium", "luxury"]).optional(),
  budgetAmount: z.number().int().min(0).max(1_000_000).optional(),
  budgetCurrency: z.string().trim().length(3).transform((value) => value.toUpperCase()).optional(),
}).superRefine((value, context) => {
  const hasAmount = typeof value.budgetAmount === "number";
  const hasCurrency = typeof value.budgetCurrency === "string";
  if (hasAmount !== hasCurrency) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "budgetAmount and budgetCurrency must be provided together",
      path: hasAmount ? ["budgetCurrency"] : ["budgetAmount"],
    });
  }
});

// GET /restaurants/leaderboard — top restaurants ranked by community score
restaurantsRouter.get("/leaderboard", async (request, response) => {
  const city = typeof request.query.city === "string" ? request.query.city.trim() : undefined;
  const cuisine = typeof request.query.cuisine === "string" ? request.query.cuisine.trim() : undefined;
  const limit = Math.min(50, Math.max(1, Number(request.query.limit) || 20));

  const restaurantFilter = {
    ...(city ? { city: { contains: city, mode: "insensitive" as const } } : {}),
    ...(cuisine ? { cuisine: { equals: cuisine, mode: "insensitive" as const } } : {}),
  };

  // Aggregate across ALL matching restaurants in the database, then rank.
  const groups = await prisma.rating.groupBy({
    by: ["restaurantId"],
    where: { restaurant: restaurantFilter },
    _avg: { score: true },
    _count: { score: true },
  });

  // Bayesian average: pulls low-sample restaurants toward a prior of 5 with weight 3.
  const PRIOR_MEAN = 5;
  const PRIOR_WEIGHT = 3;
  const ranked = groups
    .map((g) => {
      const count = g._count.score;
      const avg = g._avg.score ?? 0;
      return {
        restaurantId: g.restaurantId,
        count,
        avg,
        bayesian: (avg * count + PRIOR_MEAN * PRIOR_WEIGHT) / (count + PRIOR_WEIGHT),
      };
    })
    .sort((a, b) => b.bayesian - a.bayesian || b.count - a.count)
    .slice(0, limit);

  const restaurants = await prisma.restaurant.findMany({
    where: { id: { in: ranked.map((r) => r.restaurantId) } },
    select: { id: true, name: true, city: true, cuisine: true, address: true, lat: true, lng: true, sponsored: true },
  });
  const byId = new Map(restaurants.map((r) => [r.id, r]));

  const data = ranked.flatMap((r) => {
    const restaurant = byId.get(r.restaurantId);
    return restaurant
      ? [{
          ...restaurant,
          ratingCount: r.count,
          averageScore: Math.round(r.avg * 10) / 10,
          rankScore: Math.round(r.bayesian * 10) / 10,
        }]
      : [];
  }).map((item, index) => ({ rank: index + 1, ...item }));

  response.json({ data, meta: { city, cuisine, total: data.length } });
});

// GET /restaurants/tags — most-used tags across the community (for tag pickers)
restaurantsRouter.get("/tags", async (_request, response) => {
  const rows = await prisma.$queryRaw<{ name: string; count: bigint }[]>`
    SELECT t.name, COUNT(rt."A") AS count
    FROM "Tag" t
    JOIN "_RatingTags" rt ON t.id = rt."B"
    GROUP BY t.name
    ORDER BY count DESC
    LIMIT 24
  `;
  response.json({ data: rows.map((r) => ({ name: r.name, count: Number(r.count) })) });
});

// GET /restaurants — list with optional filters and pagination
restaurantsRouter.get("/", async (request, response) => {
  const cuisine = typeof request.query.cuisine === "string" ? request.query.cuisine : undefined;
  const city = typeof request.query.city === "string" ? request.query.city : undefined;
  const query = typeof request.query.query === "string" ? request.query.query.trim() : typeof request.query.q === "string" ? request.query.q : undefined;
  const countryCode = typeof request.query.countryCode === "string"
    ? request.query.countryCode.trim().toUpperCase()
    : undefined;
  const page = Math.max(1, Number(request.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(request.query.limit) || 20));
  const skip = (page - 1) * limit;

  const where = {
    ...(cuisine ? { cuisine: { equals: cuisine, mode: "insensitive" as const } } : {}),
    ...(city ? { city: { contains: city, mode: "insensitive" as const } } : {}),
    ...(countryCode ? { countryCode: { equals: countryCode } } : {}),
    ...(query
      ? {
        OR: [
          { name: { contains: query, mode: "insensitive" as const } },
          { city: { contains: query, mode: "insensitive" as const } },
          { address: { contains: query, mode: "insensitive" as const } },
        ],
      }
      : {}),
  };

  const sort = request.query.sort === "top" || request.query.sort === "popular" ? request.query.sort : "new";
  const include = {
    _count: { select: { ratings: true } },
    // Only used to pick a cover photo; averages come from the aggregate below.
    ratings: {
      select: { photoUrls: true },
      where: { photoUrls: { isEmpty: false } },
      take: 1,
      orderBy: { createdAt: "desc" as const },
    },
  };

  let total: number;
  let restaurants: unknown[];
  let avgById: Map<string, number | null>;

  if (sort === "new") {
    // Independent queries run concurrently: each DB round-trip is the dominant cost.
    const [count, rows] = await Promise.all([
      prisma.restaurant.count({ where }),
      prisma.restaurant.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ sponsored: "desc" }, { createdAt: "desc" }],
        include,
      }),
    ]);
    total = count;
    restaurants = rows;
    const averages = rows.length
      ? await prisma.rating.groupBy({
          by: ["restaurantId"],
          where: { restaurantId: { in: rows.map((r) => r.id) } },
          _avg: { score: true },
        })
      : [];
    avgById = new Map(averages.map((a) => [a.restaurantId, a._avg.score]));
  } else {
    // Rank every matching restaurant, then load just the requested page.
    const [candidates, stats] = await Promise.all([
      prisma.restaurant.findMany({ where, select: { id: true, createdAt: true }, take: 5000 }),
      prisma.rating.groupBy({
        by: ["restaurantId"],
        where: { restaurant: where },
        _avg: { score: true },
        _count: { score: true },
      }),
    ]);
    const statById = new Map(stats.map((g) => [g.restaurantId, { avg: g._avg.score ?? 0, count: g._count.score }]));
    const ranked = candidates
      .map((c) => {
        const st = statById.get(c.id);
        const count = st?.count ?? 0;
        return {
          id: c.id,
          createdAt: c.createdAt.getTime(),
          count,
          // Bayesian average, same prior as the leaderboard, so one lucky 10 can't top the list.
          quality: st ? (st.avg * st.count + 5 * 3) / (st.count + 3) : -1,
        };
      })
      .sort((a, b) =>
        sort === "top"
          ? b.quality - a.quality || b.count - a.count || b.createdAt - a.createdAt
          : b.count - a.count || b.quality - a.quality || b.createdAt - a.createdAt,
      );
    total = ranked.length;
    const pageIds = ranked.slice(skip, skip + limit).map((r) => r.id);
    const rows = pageIds.length ? await prisma.restaurant.findMany({ where: { id: { in: pageIds } }, include }) : [];
    const order = new Map(pageIds.map((id, i) => [id, i]));
    restaurants = rows.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
    avgById = new Map(stats.map((g) => [g.restaurantId, g._avg.score]));
  }

  const data = (restaurants as unknown as RestaurantListRow[]).map((r) => {
    const avg = avgById.get(r.id) ?? null;
    return {
      id: r.id,
      name: r.name,
      address: r.address,
      city: r.city,
      countryCode: r.countryCode,
      countryName: r.countryName,
      cuisine: r.cuisine,
      googlePlaceId: r.googlePlaceId,
      submissionNotes: r.submissionNotes,
      lat: r.lat,
      lng: r.lng,
      createdBy: r.createdBy,
      createdAt: r.createdAt,
      sponsored: r.sponsored,
      averageScore: avg !== null ? Math.round(avg * 10) / 10 : null,
      ratingCount: r._count.ratings,
      coverPhotoUrl: r.ratings[0]?.photoUrls?.[0] ?? null,
    };
  });

  response.json({ data, total, page, limit });
});

// POST /restaurants — create (auth required)
restaurantsRouter.post("/", requireAuth, async (request: AuthenticatedRequest, response) => {
  const parsed = createRestaurantSchema.safeParse(request.body);

  if (!parsed.success) {
    response.status(400).json({ message: "Invalid request body", issues: parsed.error.issues });
    return;
  }

  const restaurant = await prisma.restaurant.create({
    data: {
      ...parsed.data,
      createdBy: request.authUser!.id,
    },
  });

  response.status(201).json({ restaurant });
});

// GET /restaurants/:id — single restaurant with rating summary
restaurantsRouter.get("/:id", async (request, response) => {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: request.params.id },
    include: {
      ratings: {
        include: {
          user: { select: { id: true, displayName: true, avatarUrl: true } },
          tags: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!restaurant) {
    response.status(404).json({ message: "Restaurant not found" });
    return;
  }

  const avgScore =
    restaurant.ratings.length > 0
      ? (restaurant.ratings as unknown as RatingRow[]).reduce((sum: number, r) => sum + r.score, 0) / restaurant.ratings.length
      : null;

  response.json({
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      address: restaurant.address,
      city: restaurant.city,
      countryCode: (restaurant as unknown as { countryCode: string | null }).countryCode,
      countryName: (restaurant as unknown as { countryName: string | null }).countryName,
      cuisine: restaurant.cuisine,
      googlePlaceId: (restaurant as unknown as { googlePlaceId: string | null }).googlePlaceId,
      submissionNotes: (restaurant as unknown as { submissionNotes: string | null }).submissionNotes,
      lat: restaurant.lat,
      lng: restaurant.lng,
      createdBy: restaurant.createdBy,
      createdAt: restaurant.createdAt,
      sponsored: (restaurant as unknown as { sponsored: boolean }).sponsored,
      averageScore: avgScore !== null ? Math.round(avgScore * 10) / 10 : null,
      ratingCount: restaurant.ratings.length,
    },
    ratings: (restaurant.ratings as unknown as RatingRow[]).map((r) => ({
      id: r.id,
      score: r.score,
      notes: r.notes,
      photoUrls: r.photoUrls,
      budgetTier: r.budgetTier,
      budgetAmount: r.budgetAmount,
      budgetCurrency: r.budgetCurrency,
      tags: r.tags.map((t: TagName) => t.name),
      userId: r.userId,
      displayName: r.user.displayName,
      avatarUrl: r.user.avatarUrl,
      createdAt: r.createdAt,
    })),
  });
});

// GET /restaurants/:id/analytics — basic analytics snapshot
restaurantsRouter.get("/:id/analytics", async (request, response) => {
  const restaurantIdParam = Array.isArray(request.params.id)
    ? request.params.id[0]
    : request.params.id;

  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  // One concurrent batch instead of five sequential round-trips.
  const [restaurant, aggregate, last30Days, last7Days, tagsRows] = await Promise.all([
    prisma.restaurant.findUnique({ where: { id: restaurantIdParam }, select: { id: true } }),
    prisma.rating.aggregate({
      where: { restaurantId: restaurantIdParam },
      _avg: { score: true },
      _count: { _all: true },
    }),
    prisma.rating.count({ where: { restaurantId: restaurantIdParam, createdAt: { gte: thirtyDaysAgo } } }),
    prisma.rating.count({ where: { restaurantId: restaurantIdParam, createdAt: { gte: sevenDaysAgo } } }),
    prisma.$queryRaw<{ name: string; count: bigint }[]>`
      SELECT t.name, COUNT(r.id) as count
      FROM "Tag" t
      JOIN "_RatingTags" rt ON t.id = rt."B"
      JOIN "Rating" r ON rt."A" = r.id
      WHERE r."restaurantId" = ${restaurantIdParam}
      GROUP BY t.name
      ORDER BY count DESC
      LIMIT 5
    `,
  ]);

  if (!restaurant) {
    response.status(404).json({ message: "Restaurant not found" });
    return;
  }

  const ratingCount = aggregate._count._all;
  const averageScore = aggregate._avg.score !== null ? Math.round(aggregate._avg.score * 10) / 10 : null;

  const topTags = tagsRows.map(row => ({ name: row.name, count: Number(row.count) }));

  response.json({
    analytics: {
      ratingCount,
      averageScore,
      topTags,
      recentActivity: {
        last7Days,
        last30Days,
      },
    },
  });
});

// POST /restaurants/:id/ratings — add or update rating (auth required)
restaurantsRouter.post(
  "/:id/ratings",
  requireAuth,
  async (request: AuthenticatedRequest, response) => {
    const parsed = createRatingSchema.safeParse(request.body);
    const restaurantIdParam = Array.isArray(request.params.id)
      ? request.params.id[0]
      : request.params.id;

    if (!parsed.success) {
      response.status(400).json({ message: "Invalid request body", issues: parsed.error.issues });
      return;
    }

    const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantIdParam } });

    if (!restaurant) {
      response.status(404).json({ message: "Restaurant not found" });
      return;
    }

    const { score, notes, tags, photoUrls, images, budgetTier, budgetAmount, budgetCurrency } = parsed.data;
    const userId = request.authUser!.id;
    const restaurantId = restaurant.id;

    // Upsert tags (normalised + de-duplicated)
    const uniqueTags = [...new Set(tags.map((t) => t.trim().toLowerCase()).filter(Boolean))];
    const tagRecords = await Promise.all(
      uniqueTags.map((name) =>
        prisma.tag.upsert({
          where: { name: name.toLowerCase() },
          update: {},
          create: { name: name.toLowerCase() },
        }),
      ),
    );

    // Upsert the rating (one per user per restaurant)
    const existing = await prisma.rating.findUnique({
      where: { userId_restaurantId: { userId, restaurantId } },
      include: { tags: { select: { id: true } } },
    });

    let rating;
    if (existing) {
      rating = await prisma.rating.update({
        where: { id: existing.id },
        data: {
          score,
          notes: notes ?? null,
          photoUrls,
          images: { set: images },
          budgetTier: budgetTier ?? null,
          budgetAmount: budgetAmount ?? null,
          budgetCurrency: budgetCurrency ?? null,
          tags: { set: tagRecords.map((t: { id: string }) => ({ id: t.id })) },
        },
        include: { tags: { select: { name: true } } },
      });
    } else {
      rating = await prisma.rating.create({
        data: {
          score,
          notes: notes ?? null,
          photoUrls,
          images: { set: images },
          budgetTier: budgetTier ?? null,
          budgetAmount: budgetAmount ?? null,
          budgetCurrency: budgetCurrency ?? null,
          userId,
          restaurantId,
          tags: { connect: tagRecords.map((t: { id: string }) => ({ id: t.id })) },
        },
        include: { tags: { select: { name: true } } },
      });
    }

    response.status(existing ? 200 : 201).json({
      rating: {
        id: rating.id,
        score: rating.score,
        notes: rating.notes,
        photoUrls: (rating as unknown as { photoUrls: string[] }).photoUrls,
        images: (rating as any).images || [],
        budgetTier: (rating as unknown as { budgetTier: string | null }).budgetTier,
        budgetAmount: (rating as unknown as { budgetAmount: number | null }).budgetAmount,
        budgetCurrency: (rating as unknown as { budgetCurrency: string | null }).budgetCurrency,
        tags: (rating.tags as TagName[]).map((t: TagName) => t.name),
        userId: rating.userId,
        restaurantId: rating.restaurantId,
        createdAt: rating.createdAt,
        updatedAt: rating.updatedAt,
      },
    });
  },
);

// PATCH /restaurants/:id — update (auth required, creator only)
restaurantsRouter.patch("/:id", requireAuth, async (request: AuthenticatedRequest, response) => {
  const parsed = createRestaurantSchema.partial().safeParse(request.body);
  const restaurantIdParam = Array.isArray(request.params.id) ? request.params.id[0] : request.params.id;

  if (!parsed.success) {
    response.status(400).json({ message: "Invalid request body", issues: parsed.error.issues });
    return;
  }

  const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantIdParam } });

  if (!restaurant) {
    response.status(404).json({ message: "Restaurant not found" });
    return;
  }

  if (restaurant.createdBy !== request.authUser!.id) {
    response.status(403).json({ message: "Not authorized to update this spot" });
    return;
  }

  const updated = await prisma.restaurant.update({
    where: { id: restaurantIdParam },
    data: parsed.data,
  });

  response.json({ restaurant: updated });
});

// DELETE /restaurants/:id — delete (auth required, creator only)
restaurantsRouter.delete("/:id", requireAuth, async (request: AuthenticatedRequest, response) => {
  const restaurantIdParam = Array.isArray(request.params.id) ? request.params.id[0] : request.params.id;
  const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantIdParam } });

  if (!restaurant) {
    response.status(404).json({ message: "Restaurant not found" });
    return;
  }

  if (restaurant.createdBy !== request.authUser!.id) {
    response.status(403).json({ message: "Not authorized to delete this spot" });
    return;
  }

  // Ratings, list items and affiliate clicks reference the restaurant with RESTRICT,
  // so remove them in the same transaction (wishlist items cascade on their own).
  await prisma.$transaction([
    prisma.rating.deleteMany({ where: { restaurantId: restaurantIdParam } }),
    prisma.listItem.deleteMany({ where: { restaurantId: restaurantIdParam } }),
    prisma.affiliateClick.deleteMany({ where: { restaurantId: restaurantIdParam } }),
    prisma.restaurant.delete({ where: { id: restaurantIdParam } }),
  ]);
  response.status(204).end();
});

// DELETE /restaurants/:id/ratings — retract personal rating (auth required)
restaurantsRouter.delete("/:id/ratings", requireAuth, async (request: AuthenticatedRequest, response) => {
  const restaurantIdParam = Array.isArray(request.params.id) ? request.params.id[0] : request.params.id;
  const userId = request.authUser!.id;

  await prisma.rating.deleteMany({
    where: { 
      restaurantId: restaurantIdParam,
      userId: userId 
    },
  });

  response.status(204).end();
});

export { restaurantsRouter };

