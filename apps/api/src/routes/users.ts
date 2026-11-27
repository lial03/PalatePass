import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { verifyAuthToken } from "../lib/jwt.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";

const usersRouter = Router();

const updateProfileSchema = z.object({
  displayName: z.string().min(2).max(60).optional(),
  bio: z.string().max(280).optional(),
  avatarUrl: z.string().url().max(500).optional(),
});

usersRouter.get("/search", async (request, response) => {
  const q = typeof request.query.q === "string" ? request.query.q : "";
  if (!q) {
    response.json({ data: [] });
    return;
  }

  const users = await prisma.user.findMany({
    where: { displayName: { contains: q, mode: "insensitive" } },
    select: { id: true, displayName: true, avatarUrl: true, bio: true },
    take: 20,
  });

  response.json({ data: users });
});

function optionalViewerId(request: import("express").Request): string | null {
  const cookies = (request as unknown as { cookies?: Record<string, string> }).cookies;
  const header = request.header("authorization");
  const rawToken = cookies?.pp_token ?? (header?.startsWith("Bearer ") ? header.slice(7).trim() : null);
  if (!rawToken) return null;
  try {
    return verifyAuthToken(rawToken).sub;
  } catch {
    return null;
  }
}

// GET /users/suggested — the community's most active reviewers, for people who don't follow anyone yet.
usersRouter.get("/suggested", async (request, response) => {
  const viewerId = optionalViewerId(request);
  const limit = Math.min(20, Math.max(1, Number(request.query.limit) || 8));
  const alreadyFollowing = viewerId
    ? (await prisma.follow.findMany({ where: { followerId: viewerId }, select: { followingId: true } })).map((f) => f.followingId)
    : [];
  const exclude = viewerId ? [viewerId, ...alreadyFollowing] : [];

  const users = await prisma.user.findMany({
    where: { ratings: { some: {} }, ...(exclude.length ? { id: { notIn: exclude } } : {}) },
    orderBy: [{ ratings: { _count: "desc" } }, { followers: { _count: "desc" } }],
    take: limit,
    select: {
      id: true,
      displayName: true,
      avatarUrl: true,
      bio: true,
      _count: { select: { ratings: true, followers: true } },
    },
  });

  response.json({
    data: users.map((u) => ({
      id: u.id,
      displayName: u.displayName,
      avatarUrl: u.avatarUrl,
      bio: u.bio,
      ratingCount: u._count.ratings,
      followerCount: u._count.followers,
    })),
  });
});

usersRouter.get("/:id", async (request, response) => {
  const cookies = (request as any).cookies;
  const cookieToken = cookies?.pp_token;
  const header = request.header("authorization");
  const rawToken = cookieToken ?? (header?.startsWith("Bearer ") ? header.slice(7).trim() : null);
  let viewerUserId: string | null = null;
  if (rawToken) {
    try { viewerUserId = verifyAuthToken(rawToken).sub; } catch { /* ignore */ }
  }

  const isFollowingPromise =
    viewerUserId && viewerUserId !== request.params.id
      ? prisma.follow.findUnique({
          where: { followerId_followingId: { followerId: viewerUserId, followingId: request.params.id } },
          select: { followerId: true },
        })
      : Promise.resolve(null);

  const [user, followRow] = await Promise.all([
    prisma.user.findUnique({
    where: { id: request.params.id },
    select: {
      id: true,
      displayName: true,
      bio: true,
      avatarUrl: true,
      createdAt: true,
      _count: {
        select: {
          followers: true,
          following: true,
          ratings: true,
        },
      },
      ratings: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          score: true,
          notes: true,
          photoUrls: true,
          budgetTier: true,
          createdAt: true,
          tags: { select: { name: true } },
          restaurant: {
            select: {
              id: true,
              name: true,
              cuisine: true,
              city: true,
            },
          },
        },
      },
    },
  }),
    isFollowingPromise,
  ]);

  if (!user) {
    response.status(404).json({ message: "User not found" });
    return;
  }

  const averageRating =
    user.ratings.length > 0
      ? Math.round(
          (user.ratings.reduce((sum: number, rating: { score: number }) => sum + rating.score, 0) /
            user.ratings.length) *
            10,
        ) / 10
      : null;

  const cuisineFrequency = new Map<string, number>();
  for (const rating of user.ratings as Array<{ restaurant: { cuisine: string } }>) {
    const cuisine = rating.restaurant.cuisine;
    cuisineFrequency.set(cuisine, (cuisineFrequency.get(cuisine) ?? 0) + 1);
  }

  const favoriteCuisines = [...cuisineFrequency.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([cuisine]) => cuisine);

  const isFollowing = !!followRow;

  response.json({
    profile: {
      id: user.id,
      displayName: user.displayName,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
      isFollowing,
      stats: {
        followersCount: user._count.followers,
        followingCount: user._count.following,
        ratingsCount: user._count.ratings,
        averageRating,
        favoriteCuisines,
      },
      // Full history (capped) so rankings and filters see every rating, not just recent ones.
      ratings: (user.ratings as any[]).slice(0, 500).map(r => ({
        id: r.id,
        score: r.score,
        notes: r.notes,
        photoUrls: r.photoUrls,
        budgetTier: r.budgetTier,
        tags: (r.tags as { name: string }[]).map((t) => t.name),
        createdAt: r.createdAt,
        restaurant: {
            id: r.restaurant.id,
            name: r.restaurant.name,
            cuisine: r.restaurant.cuisine,
            city: r.restaurant.city
        }
      }))
    },
  });
});

usersRouter.patch("/me", requireAuth, async (request: AuthenticatedRequest, response) => {
  const parsed = updateProfileSchema.safeParse(request.body);

  if (!parsed.success) {
    response.status(400).json({ message: "Invalid request body", issues: parsed.error.issues });
    return;
  }

  if (Object.keys(parsed.data).length === 0) {
    response.status(400).json({ message: "At least one field is required" });
    return;
  }

  const updated = await prisma.user.update({
    where: { id: request.authUser!.id },
    data: parsed.data,
    select: {
      id: true,
      email: true,
      displayName: true,
      bio: true,
      avatarUrl: true,
      updatedAt: true,
    },
  });

  response.json({ user: updated });
});

usersRouter.post("/:id/follow", requireAuth, async (request: AuthenticatedRequest, response) => {
  const followerId = request.authUser!.id;
  const followingId = Array.isArray(request.params.id) ? request.params.id[0] : request.params.id;

  if (followerId === followingId) {
    response.status(400).json({ message: "You cannot follow yourself" });
    return;
  }

  const targetUser = await prisma.user.findUnique({ where: { id: followingId }, select: { id: true } });

  if (!targetUser) {
    response.status(404).json({ message: "User not found" });
    return;
  }

  await prisma.follow.upsert({
    where: {
      followerId_followingId: {
        followerId,
        followingId,
      },
    },
    update: {},
    create: {
      followerId,
      followingId,
    },
  });

  response.status(201).json({ message: "Followed user" });
});

// GET /users/:id/followers - Get list of followers
usersRouter.get("/:id/followers", async (request, response) => {
  const userId = Array.isArray(request.params.id) ? request.params.id[0] : request.params.id;
  
  const follows = await prisma.follow.findMany({
    where: { followingId: userId },
    include: {
      follower: {
        select: { id: true, displayName: true, avatarUrl: true, bio: true }
      }
    },
    orderBy: { createdAt: "desc" }
  });

  const data = follows.map((f: any) => f.follower);
  response.json({ data });
});

// GET /users/:id/following - Get list of users being followed
usersRouter.get("/:id/following", async (request, response) => {
  const userId = Array.isArray(request.params.id) ? request.params.id[0] : request.params.id;

  const follows = await prisma.follow.findMany({
    where: { followerId: userId },
    include: {
      following: {
        select: { id: true, displayName: true, avatarUrl: true, bio: true }
      }
    },
    orderBy: { createdAt: "desc" }
  });

  const data = follows.map((f: any) => f.following);
  response.json({ data });
});

usersRouter.delete("/:id/follow", requireAuth, async (request: AuthenticatedRequest, response) => {
  const followerId = request.authUser!.id;
  const followingId = Array.isArray(request.params.id) ? request.params.id[0] : request.params.id;

  if (followerId === followingId) {
    response.status(400).json({ message: "You cannot unfollow yourself" });
    return;
  }

  await prisma.follow.deleteMany({
    where: {
      followerId,
      followingId,
    },
  });

  response.status(204).send();
});

usersRouter.get("/:id/taste-match", requireAuth, async (request: AuthenticatedRequest, response) => {
  const meId = request.authUser!.id;
  const otherId = Array.isArray(request.params.id) ? request.params.id[0] : request.params.id;

  if (meId === otherId) {
    response.status(400).json({ message: "Cannot compute taste match with yourself" });
    return;
  }

  const otherUser = await prisma.user.findUnique({ where: { id: otherId }, select: { id: true } });
  if (!otherUser) {
    response.status(404).json({ message: "User not found" });
    return;
  }

  const [myRatings, theirRatings] = await Promise.all([
    prisma.rating.findMany({
      where: { userId: meId },
      select: {
        restaurantId: true,
        score: true,
        tags: { select: { name: true } },
        restaurant: { select: { cuisine: true } },
      },
    }),
    prisma.rating.findMany({
      where: { userId: otherId },
      select: {
        restaurantId: true,
        score: true,
        tags: { select: { name: true } },
        restaurant: { select: { cuisine: true } },
      },
    }),
  ]);

  type RatingRow = (typeof myRatings)[number];

  if (myRatings.length === 0 || theirRatings.length === 0) {
    response.json({ score: 0 });
    return;
  }

  // 1. Restaurant similarity (40%): rating closeness × overlap ratio
  const myMap = new Map<string, number>(myRatings.map((r: RatingRow) => [r.restaurantId, r.score]));
  const theirMap = new Map<string, number>(theirRatings.map((r: RatingRow) => [r.restaurantId, r.score]));
  const commonIds = [...myMap.keys()].filter((id) => theirMap.has(id));
  const totalUnique = new Set([...myMap.keys(), ...theirMap.keys()]).size;

  // Scores are 1-10, so the largest possible disagreement is 9.
  let restaurantScore = 0;
  if (commonIds.length > 0) {
    const avgSimilarity =
      commonIds.reduce((sum: number, id) => sum + 1 - Math.abs(myMap.get(id)! - theirMap.get(id)!) / 9, 0) /
      commonIds.length;
    restaurantScore = avgSimilarity * (commonIds.length / totalUnique);
  }

  // 2. Cuisine overlap (35%): Jaccard similarity
  const myCuisines = new Set(myRatings.map((r: RatingRow) => r.restaurant.cuisine));
  const theirCuisines = new Set(theirRatings.map((r: RatingRow) => r.restaurant.cuisine));
  const cuisineIntersection = [...myCuisines].filter((c) => theirCuisines.has(c)).length;
  const cuisineUnion = new Set([...myCuisines, ...theirCuisines]).size;
  const cuisineScore = cuisineUnion > 0 ? cuisineIntersection / cuisineUnion : 0;

  // 3. Tag overlap (25%): Jaccard similarity
  const myTags = new Set(myRatings.flatMap((r: RatingRow) => r.tags.map((t: { name: string }) => t.name)));
  const theirTags = new Set(theirRatings.flatMap((r: RatingRow) => r.tags.map((t: { name: string }) => t.name)));
  const tagUnion = new Set([...myTags, ...theirTags]).size;
  const tagScore =
    tagUnion > 0 ? [...myTags].filter((t) => theirTags.has(t)).length / tagUnion : 0;

  const score = Math.round((restaurantScore * 0.4 + cuisineScore * 0.35 + tagScore * 0.25) * 100);

  response.json({ score });
});

export { usersRouter };

