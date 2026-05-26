import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";

const activityRouter = Router();

// GET /api/activity/feed — recent actions from people the current user follows
activityRouter.get("/feed", requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 30));

  const follows = await prisma.follow.findMany({
    where: { followerId: userId },
    select: { followingId: true },
  });

  const followingIds = follows.map((f) => f.followingId);

  if (followingIds.length === 0) {
    res.json({ data: [], meta: { followingCount: 0 } });
    return;
  }

  const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000); // last 14 days

  const [recentRatings, recentWishlist] = await Promise.all([
    prisma.rating.findMany({
      where: { userId: { in: followingIds }, createdAt: { gte: since } },
      include: {
        user: { select: { id: true, displayName: true, avatarUrl: true } },
        restaurant: { select: { id: true, name: true, city: true, cuisine: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.wishlistItem.findMany({
      where: { userId: { in: followingIds }, createdAt: { gte: since } },
      include: {
        user: { select: { id: true, displayName: true, avatarUrl: true } },
        restaurant: { select: { id: true, name: true, city: true, cuisine: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  type ActivityEvent =
    | {
        type: "rating";
        id: string;
        timestamp: Date;
        user: { id: string; displayName: string; avatarUrl: string | null };
        restaurant: { id: string; name: string; city: string; cuisine: string };
        score: number;
        notes: string | null;
      }
    | {
        type: "wishlist";
        id: string;
        timestamp: Date;
        user: { id: string; displayName: string; avatarUrl: string | null };
        restaurant: { id: string; name: string; city: string; cuisine: string };
      };

  const events: ActivityEvent[] = [
    ...recentRatings.map((r) => ({
      type: "rating" as const,
      id: `rating-${r.id}`,
      timestamp: r.createdAt,
      user: r.user,
      restaurant: r.restaurant,
      score: r.score,
      notes: r.notes,
    })),
    ...recentWishlist.map((w) => ({
      type: "wishlist" as const,
      id: `wishlist-${w.id}`,
      timestamp: w.createdAt,
      user: w.user,
      restaurant: w.restaurant,
    })),
  ];

  events.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

  res.json({
    data: events.slice(0, limit),
    meta: { followingCount: followingIds.length },
  });
});

export { activityRouter };
