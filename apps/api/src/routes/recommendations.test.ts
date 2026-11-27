import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { signAuthToken } from "../lib/jwt.js";

const now = new Date("2026-03-15T14:00:00.000Z");

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    follow: {
      findMany: vi.fn(),
    },
    rating: {
      findMany: vi.fn(),
      groupBy: vi.fn(),
    },
    restaurant: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock("../lib/prisma.js", () => ({
  prisma: mockPrisma,
}));

import { recommendationsRouter } from "./recommendations.js";

function makeTestApp() {
  const app = express();
  app.use(express.json());
  app.use("/recommendations", recommendationsRouter);
  return app;
}

const token = signAuthToken({ sub: "user_1", email: "user1@test.com" });

describe("recommendations routes", () => {
  beforeEach(() => {
    mockPrisma.follow.findMany.mockReset();
    mockPrisma.rating.findMany.mockReset();
    mockPrisma.rating.groupBy.mockReset();
    mockPrisma.restaurant.findMany.mockReset();
  });

  it("returns 401 without auth", async () => {
    const res = await request(makeTestApp()).get("/recommendations/feed");

    expect(res.status).toBe(401);
  });

  it("returns empty feed when user follows nobody", async () => {
    mockPrisma.follow.findMany.mockResolvedValueOnce([]);
    mockPrisma.rating.findMany.mockResolvedValueOnce([]); // user's own ratings (none)
    mockPrisma.rating.findMany.mockResolvedValueOnce([]);

    const res = await request(makeTestApp())
      .get("/recommendations/feed")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.meta.followingCount).toBe(0);
  });

  it("returns ranked recommendations from followed users", async () => {
    mockPrisma.follow.findMany.mockResolvedValueOnce([
      { followingId: "user_2" },
      { followingId: "user_3" },
    ]);

    mockPrisma.rating.findMany.mockResolvedValueOnce([]); // user's own ratings (none)
    mockPrisma.rating.findMany.mockResolvedValueOnce([
      {
        score: 5,
        notes: "Best pasta",
        createdAt: now,
        userId: "user_2",
        user: { id: "user_2", displayName: "Lia" },
        restaurant: {
          id: "rest_1",
          name: "Bella Cucina",
          address: "12 Olive St",
          city: "London",
          cuisine: "Italian",
          lat: 51.5,
          lng: -0.12,
        },
      },
      {
        score: 4,
        notes: "Great vibes",
        createdAt: now,
        userId: "user_3",
        user: { id: "user_3", displayName: "Sam" },
        restaurant: {
          id: "rest_1",
          name: "Bella Cucina",
          address: "12 Olive St",
          city: "London",
          cuisine: "Italian",
          lat: 51.5,
          lng: -0.12,
        },
      },
      {
        score: 4,
        notes: "Solid ramen",
        createdAt: now,
        userId: "user_2",
        user: { id: "user_2", displayName: "Lia" },
        restaurant: {
          id: "rest_2",
          name: "Ramen Hub",
          address: "6 Market Rd",
          city: "London",
          cuisine: "Japanese",
          lat: 51.52,
          lng: -0.1,
        },
      },
    ]);

    const res = await request(makeTestApp())
      .get("/recommendations/feed")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0].name).toBe("Bella Cucina");
    expect(res.body.data[0].endorsementCount).toBe(2);
    expect(res.body.data[0].networkAverageScore).toBe(4.5);
    expect(res.body.data[0].endorsedBy).toEqual(expect.arrayContaining(["Lia", "Sam"]));
    expect(res.body.meta.followingCount).toBe(2);
    expect(res.body.meta.candidateRatings).toBe(3);
  });

  it("respects feed limit", async () => {
    mockPrisma.follow.findMany.mockResolvedValueOnce([{ followingId: "user_2" }]);
    mockPrisma.rating.findMany.mockResolvedValueOnce([]); // user's own ratings (none)
    mockPrisma.rating.findMany.mockResolvedValueOnce([
      {
        score: 5,
        notes: null,
        createdAt: now,
        userId: "user_2",
        user: { id: "user_2", displayName: "Lia" },
        restaurant: {
          id: "rest_1",
          name: "Bella Cucina",
          address: "12 Olive St",
          city: "London",
          cuisine: "Italian",
          lat: 51.5,
          lng: -0.12,
        },
      },
      {
        score: 4,
        notes: null,
        createdAt: now,
        userId: "user_2",
        user: { id: "user_2", displayName: "Lia" },
        restaurant: {
          id: "rest_2",
          name: "Ramen Hub",
          address: "6 Market Rd",
          city: "London",
          cuisine: "Japanese",
          lat: 51.52,
          lng: -0.1,
        },
      },
    ]);

    const res = await request(makeTestApp())
      .get("/recommendations/feed?limit=1")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.meta.limit).toBe(1);
  });

  it("excludes restaurants the user has already rated from the feed", async () => {
    mockPrisma.follow.findMany.mockResolvedValueOnce([{ followingId: "user_2" }]);
    mockPrisma.rating.findMany
      .mockResolvedValueOnce([{ restaurantId: "rest_seen" }])
      .mockResolvedValueOnce([]);

    await request(makeTestApp()).get("/recommendations/feed").set("Authorization", `Bearer ${token}`);

    expect(mockPrisma.rating.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ restaurantId: { notIn: ["rest_seen"] } }),
      }),
    );
  });

  // --- nearby ---

  it("rejects nearby requests without coordinates", async () => {
    const res = await request(makeTestApp()).get("/recommendations/nearby");
    expect(res.status).toBe(400);
  });

  it("ranks nearby restaurants by quality and drops ones outside the radius", async () => {
    const base = { address: "x", city: "London", cuisine: "Thai", sponsored: false, ratings: [] };
    mockPrisma.restaurant.findMany.mockResolvedValueOnce([
      { ...base, id: "close_ok", name: "Close OK", lat: 51.501, lng: -0.12 },
      { ...base, id: "close_great", name: "Close Great", lat: 51.505, lng: -0.12 },
      { ...base, id: "corner", name: "Bounding-box corner", lat: 51.5 + 0.13, lng: -0.12 + 0.2 },
    ]);
    mockPrisma.rating.groupBy.mockResolvedValueOnce([
      { restaurantId: "close_ok", _avg: { score: 6 }, _count: { score: 4 } },
      { restaurantId: "close_great", _avg: { score: 9 }, _count: { score: 10 } },
    ]);

    const res = await request(makeTestApp()).get("/recommendations/nearby?lat=51.5&lng=-0.12&radiusKm=15");

    expect(res.status).toBe(200);
    expect(res.body.data.map((r: { id: string }) => r.id)).toEqual(["close_great", "close_ok"]);
    expect(res.body.data[0].distanceKm).toBeCloseTo(0.6, 1);
  });

  // --- similar ---

  it("requires auth for similar recommendations", async () => {
    const res = await request(makeTestApp()).get("/recommendations/similar");
    expect(res.status).toBe(401);
  });

  it("returns nothing similar until the user has loved somewhere", async () => {
    mockPrisma.rating.findMany.mockResolvedValueOnce([
      { score: 4, restaurantId: "r1", tags: [], restaurant: { name: "Meh", cuisine: "Thai" } },
    ]);

    const res = await request(makeTestApp()).get("/recommendations/similar").set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(mockPrisma.restaurant.findMany).not.toHaveBeenCalled();
  });

  it("recommends unrated places matching loved cuisines and tags, with a reason", async () => {
    mockPrisma.rating.findMany.mockResolvedValueOnce([
      { score: 9, restaurantId: "r1", tags: [{ name: "spicy" }], restaurant: { name: "Thai Palace", cuisine: "Thai" } },
    ]);
    const base = { address: "x", city: "London", lat: null, lng: null, sponsored: false };
    mockPrisma.restaurant.findMany.mockResolvedValueOnce([
      { ...base, id: "thai2", name: "Thai Two", cuisine: "Thai", ratings: [{ score: 8, photoUrls: [], tags: [{ name: "spicy" }] }] },
      { ...base, id: "sichuan", name: "Sichuan", cuisine: "Chinese", ratings: [{ score: 8, photoUrls: [], tags: [{ name: "spicy" }] }] },
    ]);

    const res = await request(makeTestApp()).get("/recommendations/similar").set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.map((r: { id: string }) => r.id)).toEqual(["thai2", "sichuan"]);
    expect(res.body.data[0].reason).toBe("Because you loved Thai Palace");
    expect(res.body.data[1].sharedTags).toEqual(["spicy"]);
    expect(mockPrisma.restaurant.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: { notIn: ["r1"] } }) }),
    );
  });
});
