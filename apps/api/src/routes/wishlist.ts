import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";

const wishlistRouter = Router();

// GET /api/wishlist — get current user's wishlist
wishlistRouter.get("/", requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;

  const items = await prisma.wishlistItem.findMany({
    where: { userId },
    include: {
      restaurant: {
        select: {
          id: true,
          name: true,
          city: true,
          cuisine: true,
          address: true,
          lat: true,
          lng: true,
          _count: { select: { ratings: true } },
          ratings: {
            select: { score: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const data = items.map((item) => {
    const scores = item.restaurant.ratings.map((r) => r.score);
    const averageScore =
      scores.length > 0
        ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
        : null;
    return {
      id: item.id,
      addedAt: item.createdAt,
      restaurant: {
        id: item.restaurant.id,
        name: item.restaurant.name,
        city: item.restaurant.city,
        cuisine: item.restaurant.cuisine,
        address: item.restaurant.address,
        lat: item.restaurant.lat,
        lng: item.restaurant.lng,
        ratingCount: item.restaurant._count.ratings,
        averageScore,
      },
    };
  });

  res.json({ data });
});

// GET /api/wishlist/ids — lightweight: just the restaurant IDs in user's wishlist
wishlistRouter.get("/ids", requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const items = await prisma.wishlistItem.findMany({
    where: { userId },
    select: { restaurantId: true },
  });
  res.json({ ids: items.map((i) => i.restaurantId) });
});

// POST /api/wishlist/:restaurantId — add to wishlist
wishlistRouter.post("/:restaurantId", requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const restaurantId = Array.isArray(req.params.restaurantId) ? req.params.restaurantId[0] : req.params.restaurantId;

  const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId } });
  if (!restaurant) {
    res.status(404).json({ error: "Restaurant not found" });
    return;
  }

  const item = await prisma.wishlistItem.upsert({
    where: { userId_restaurantId: { userId, restaurantId } },
    update: {},
    create: { userId, restaurantId },
  });

  res.status(201).json({ item });
});

// DELETE /api/wishlist/:restaurantId — remove from wishlist
wishlistRouter.delete("/:restaurantId", requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const restaurantId = Array.isArray(req.params.restaurantId) ? req.params.restaurantId[0] : req.params.restaurantId;

  await prisma.wishlistItem.deleteMany({ where: { userId, restaurantId } });
  res.json({ ok: true });
});

export { wishlistRouter };
