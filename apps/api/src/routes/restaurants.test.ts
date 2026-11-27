import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { signAuthToken } from "../lib/jwt.js";

const now = new Date("2026-03-15T12:00:00.000Z");

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    $queryRaw: vi.fn(),
    $transaction: vi.fn(async (ops: unknown[]) => Promise.all(ops)),
    listItem: { deleteMany: vi.fn() },
    affiliateClick: { deleteMany: vi.fn() },
    restaurant: {
      count: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    rating: {
      aggregate: vi.fn(),
      groupBy: vi.fn(),
      count: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
    },
    tag: {
      upsert: vi.fn(),
    },
  },
}));

vi.mock("../lib/prisma.js", () => ({
  prisma: mockPrisma,
}));

import { restaurantsRouter } from "./restaurants.js";

const token = signAuthToken({ sub: "user_1", email: "user@test.com" });

function makeTestApp() {
  const app = express();
  app.use(express.json());
  app.use("/restaurants", restaurantsRouter);
  return app;
}

const sampleRestaurant = {
  id: "rest_1",
  name: "Bella Cucina",
  address: "12 Olive St",
  city: "London",
  countryCode: "GB",
  countryName: "United Kingdom",
  cuisine: "Italian",
  googlePlaceId: null,
  submissionNotes: null,
  lat: 51.5,
  lng: -0.12,
  createdBy: "user_1",
  sponsored: false,
  createdAt: now,
  updatedAt: now,
};

describe("restaurants routes", () => {
  beforeEach(() => {
    mockPrisma.$queryRaw.mockReset();
    mockPrisma.restaurant.count.mockReset();
    mockPrisma.restaurant.findMany.mockReset();
    mockPrisma.restaurant.findUnique.mockReset();
    mockPrisma.restaurant.create.mockReset();
    mockPrisma.restaurant.update.mockReset();
    mockPrisma.restaurant.delete.mockReset();
    mockPrisma.rating.aggregate.mockReset();
    mockPrisma.rating.groupBy.mockReset();
    mockPrisma.rating.count.mockReset();
    mockPrisma.rating.findMany.mockReset();
    mockPrisma.rating.findUnique.mockReset();
    mockPrisma.rating.create.mockReset();
    mockPrisma.rating.update.mockReset();
    mockPrisma.rating.deleteMany.mockReset();
    mockPrisma.tag.upsert.mockReset();
  });

  // --- GET /restaurants ---

  it("lists restaurants", async () => {
    mockPrisma.restaurant.count.mockResolvedValueOnce(1);
    mockPrisma.restaurant.findMany.mockResolvedValueOnce([
      { ...sampleRestaurant, _count: { ratings: 2 }, ratings: [{ photoUrls: ["https://img/1.jpg"] }] },
    ]);
    mockPrisma.rating.groupBy.mockResolvedValueOnce([{ restaurantId: "rest_1", _avg: { score: 4.5 } }]);

    const res = await request(makeTestApp()).get("/restaurants");

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe("Bella Cucina");
    expect(res.body.data[0].averageScore).toBe(4.5);
    expect(res.body.data[0].coverPhotoUrl).toBe("https://img/1.jpg");
    expect(res.body.total).toBe(1);
  });

  it("returns empty list when no restaurants", async () => {
    mockPrisma.restaurant.count.mockResolvedValueOnce(0);
    mockPrisma.restaurant.findMany.mockResolvedValueOnce([]);

    const res = await request(makeTestApp()).get("/restaurants");

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(0);
    expect(res.body.total).toBe(0);
  });

  it("applies query and country filters", async () => {
    mockPrisma.restaurant.count.mockResolvedValueOnce(0);
    mockPrisma.restaurant.findMany.mockResolvedValueOnce([]);

    const res = await request(makeTestApp())
      .get("/restaurants")
      .query({ query: "Bella", countryCode: "gb", limit: 5 });

    expect(res.status).toBe(200);
    expect(mockPrisma.restaurant.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          countryCode: { equals: "GB" },
          OR: expect.arrayContaining([
            { name: { contains: "Bella", mode: "insensitive" } },
          ]),
        }),
      }),
    );
  });

  // --- POST /restaurants ---

  it("sorts by Bayesian quality when sort=top", async () => {
    mockPrisma.restaurant.findMany
      .mockResolvedValueOnce([
        { id: "lucky", createdAt: now },
        { id: "solid", createdAt: now },
        { id: "unrated", createdAt: now },
      ])
      .mockImplementationOnce(async ({ where }: { where: { id: { in: string[] } } }) =>
        where.id.in.map((id) => ({
          id, name: id, address: "a", city: "c", countryCode: null, countryName: null, cuisine: "Thai",
          googlePlaceId: null, submissionNotes: null, lat: null, lng: null, createdBy: "u", createdAt: now,
          sponsored: false, _count: { ratings: 0 }, ratings: [],
        })),
      );
    mockPrisma.rating.groupBy.mockResolvedValueOnce([
      { restaurantId: "lucky", _avg: { score: 10 }, _count: { score: 1 } },
      { restaurantId: "solid", _avg: { score: 9 }, _count: { score: 12 } },
    ]);
    const res = await request(makeTestApp()).get("/restaurants?sort=top");
    expect(res.status).toBe(200);
    expect(res.body.data.map((r: { id: string }) => r.id)).toEqual(["solid", "lucky", "unrated"]);
    expect(res.body.total).toBe(3);
  });

  it("sorts by rating count when sort=popular", async () => {
    mockPrisma.restaurant.findMany
      .mockResolvedValueOnce([{ id: "quiet", createdAt: now }, { id: "busy", createdAt: now }])
      .mockImplementationOnce(async ({ where }: { where: { id: { in: string[] } } }) =>
        where.id.in.map((id) => ({
          id, name: id, address: "a", city: "c", countryCode: null, countryName: null, cuisine: "Thai",
          googlePlaceId: null, submissionNotes: null, lat: null, lng: null, createdBy: "u", createdAt: now,
          sponsored: false, _count: { ratings: 0 }, ratings: [],
        })),
      );
    mockPrisma.rating.groupBy.mockResolvedValueOnce([
      { restaurantId: "quiet", _avg: { score: 10 }, _count: { score: 2 } },
      { restaurantId: "busy", _avg: { score: 7 }, _count: { score: 30 } },
    ]);
    const res = await request(makeTestApp()).get("/restaurants?sort=popular");
    expect(res.body.data.map((r: { id: string }) => r.id)).toEqual(["busy", "quiet"]);
  });

  it("creates a restaurant when authenticated", async () => {
    mockPrisma.restaurant.create.mockResolvedValueOnce(sampleRestaurant);

    const res = await request(makeTestApp())
      .post("/restaurants")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Bella Cucina",
        address: "12 Olive St",
        city: "London",
        countryCode: "GB",
        countryName: "United Kingdom",
        cuisine: "Italian",
        lat: 51.5,
        lng: -0.12,
      });

    expect(res.status).toBe(201);
    expect(res.body.restaurant.name).toBe("Bella Cucina");
  });

  it("returns 401 creating a restaurant without auth", async () => {
    const res = await request(makeTestApp())
      .post("/restaurants")
      .send({ name: "X", address: "Y", city: "Z", countryCode: "GB", countryName: "United Kingdom", cuisine: "Any" });

    expect(res.status).toBe(401);
  });

  it("returns 400 for invalid restaurant body", async () => {
    const res = await request(makeTestApp())
      .post("/restaurants")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "" }); // missing required fields + empty name

    expect(res.status).toBe(400);
  });

  // --- GET /restaurants/:id ---

  it("returns a restaurant with ratings", async () => {
    mockPrisma.restaurant.findUnique.mockResolvedValueOnce({
      ...sampleRestaurant,
      ratings: [
        {
          id: "rating_1",
          score: 5,
          notes: "Amazing!",
          photoUrls: [],
          budgetTier: null,
          budgetAmount: null,
          budgetCurrency: null,
          userId: "user_1",
          createdAt: now,
          user: { displayName: "Alice" },
          tags: [{ name: "romantic" }],
        },
      ],
    });

    const res = await request(makeTestApp()).get("/restaurants/rest_1");

    expect(res.status).toBe(200);
    expect(res.body.restaurant.name).toBe("Bella Cucina");
    expect(res.body.restaurant.averageScore).toBe(5);
    expect(res.body.ratings).toHaveLength(1);
    expect(res.body.ratings[0].tags).toEqual(["romantic"]);
  });

  it("returns 404 for unknown restaurant", async () => {
    mockPrisma.restaurant.findUnique.mockResolvedValueOnce(null);

    const res = await request(makeTestApp()).get("/restaurants/does-not-exist");

    expect(res.status).toBe(404);
  });

  // --- GET /restaurants/:id/analytics ---

  it("returns analytics snapshot for a restaurant", async () => {
    mockPrisma.restaurant.findUnique.mockResolvedValueOnce({ id: "rest_1" });
    
    mockPrisma.rating.aggregate.mockResolvedValueOnce({
      _avg: { score: 4 },
      _count: { _all: 3 }
    });

    mockPrisma.rating.count.mockResolvedValueOnce(3);
    mockPrisma.rating.count.mockResolvedValueOnce(1);

    mockPrisma.$queryRaw.mockResolvedValueOnce([
       { name: "cozy", count: 2n }
    ]);

    const res = await request(makeTestApp()).get("/restaurants/rest_1/analytics");

    expect(res.status).toBe(200);
    expect(res.body.analytics.ratingCount).toBe(3);
    expect(res.body.analytics.averageScore).toBe(4);
    expect(res.body.analytics.topTags[0]).toEqual({ name: "cozy", count: 2 });
    expect(res.body.analytics.recentActivity.last7Days).toBeGreaterThanOrEqual(0);
    expect(res.body.analytics.recentActivity.last30Days).toBeGreaterThanOrEqual(0);
  });

  it("returns 404 analytics for unknown restaurant", async () => {
    mockPrisma.restaurant.findUnique.mockResolvedValueOnce(null);

    const res = await request(makeTestApp()).get("/restaurants/bad-id/analytics");

    expect(res.status).toBe(404);
  });

  // --- POST /restaurants/:id/ratings ---

  it("creates a rating for an existing restaurant", async () => {
    mockPrisma.restaurant.findUnique.mockResolvedValueOnce(sampleRestaurant);
    mockPrisma.tag.upsert.mockResolvedValueOnce({ id: "tag_1", name: "cozy" });
    mockPrisma.rating.findUnique.mockResolvedValueOnce(null);
    mockPrisma.rating.create.mockResolvedValueOnce({
      id: "rating_1",
      score: 4,
      notes: "Loved it",
      photoUrls: ["https://img.example.com/pasta.jpg"],
      budgetTier: "mid",
      budgetAmount: 35,
      budgetCurrency: "GBP",
      userId: "user_1",
      restaurantId: "rest_1",
      createdAt: now,
      updatedAt: now,
      tags: [{ name: "cozy" }],
    });

    const res = await request(makeTestApp())
      .post("/restaurants/rest_1/ratings")
      .set("Authorization", `Bearer ${token}`)
      .send({
        score: 4,
        notes: "Loved it",
        tags: ["cozy"],
        photoUrls: ["https://img.example.com/pasta.jpg"],
        budgetTier: "mid",
        budgetAmount: 35,
        budgetCurrency: "GBP",
      });

    expect(res.status).toBe(201);
    expect(res.body.rating.score).toBe(4);
    expect(res.body.rating.tags).toEqual(["cozy"]);
  });

  it("updates an existing rating", async () => {
    mockPrisma.restaurant.findUnique.mockResolvedValueOnce(sampleRestaurant);
    mockPrisma.tag.upsert.mockResolvedValueOnce({ id: "tag_1", name: "cozy" });
    mockPrisma.rating.findUnique.mockResolvedValueOnce({
      id: "rating_1",
      userId: "user_1",
      restaurantId: "rest_1",
      tags: [],
    });
    mockPrisma.rating.update.mockResolvedValueOnce({
      id: "rating_1",
      score: 5,
      notes: "Even better!",
      photoUrls: [],
      budgetTier: null,
      budgetAmount: null,
      budgetCurrency: null,
      userId: "user_1",
      restaurantId: "rest_1",
      createdAt: now,
      updatedAt: now,
      tags: [{ name: "cozy" }],
    });

    const res = await request(makeTestApp())
      .post("/restaurants/rest_1/ratings")
      .set("Authorization", `Bearer ${token}`)
      .send({ score: 5, notes: "Even better!", tags: ["cozy"] });

    expect(res.status).toBe(200);
    expect(res.body.rating.score).toBe(5);
  });

  it("returns 404 rating an unknown restaurant", async () => {
    mockPrisma.restaurant.findUnique.mockResolvedValueOnce(null);

    const res = await request(makeTestApp())
      .post("/restaurants/bad-id/ratings")
      .set("Authorization", `Bearer ${token}`)
      .send({ score: 3 });

    expect(res.status).toBe(404);
  });

  it("returns 401 rating without auth", async () => {
    const res = await request(makeTestApp())
      .post("/restaurants/rest_1/ratings")
      .send({ score: 3 });

    expect(res.status).toBe(401);
  });

  // --- PATCH /restaurants/:id ---

  it("updates a restaurant when authenticated as creator", async () => {
    mockPrisma.restaurant.findUnique.mockResolvedValueOnce({ ...sampleRestaurant });
    mockPrisma.restaurant.update.mockResolvedValueOnce({ ...sampleRestaurant, name: "New Name" });

    const res = await request(makeTestApp())
      .patch("/restaurants/rest_1")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "New Name" });

    expect(res.status).toBe(200);
    expect(res.body.restaurant.name).toBe("New Name");
  });

  it("returns 403 updating a restaurant as non-creator", async () => {
    mockPrisma.restaurant.findUnique.mockResolvedValueOnce({ ...sampleRestaurant, createdBy: "other_user" });

    const res = await request(makeTestApp())
      .patch("/restaurants/rest_1")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Hacker Cuisine" });

    expect(res.status).toBe(403);
  });

  it("returns 401 updating without auth", async () => {
    const res = await request(makeTestApp())
      .patch("/restaurants/rest_1")
      .send({ name: "Ghost Edit" });

    expect(res.status).toBe(401);
  });

  // --- DELETE /restaurants/:id ---

  it("deletes a restaurant when authenticated as creator", async () => {
    mockPrisma.restaurant.findUnique.mockResolvedValueOnce({ ...sampleRestaurant });
    mockPrisma.restaurant.delete.mockResolvedValueOnce(sampleRestaurant);

    const res = await request(makeTestApp())
      .delete("/restaurants/rest_1")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(204);
    // Dependent rows are removed first so FK constraints don't block the delete.
    expect(mockPrisma.rating.deleteMany).toHaveBeenCalledWith({ where: { restaurantId: "rest_1" } });
    expect(mockPrisma.listItem.deleteMany).toHaveBeenCalledWith({ where: { restaurantId: "rest_1" } });
    expect(mockPrisma.affiliateClick.deleteMany).toHaveBeenCalledWith({ where: { restaurantId: "rest_1" } });
  });

  it("ignores client attempts to self-sponsor a restaurant", async () => {
    mockPrisma.restaurant.create.mockResolvedValueOnce(sampleRestaurant);

    await request(makeTestApp())
      .post("/restaurants")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Sneaky", address: "1 St", city: "London", cuisine: "Thai", sponsored: true });

    const data = mockPrisma.restaurant.create.mock.calls[0][0].data;
    expect(data).not.toHaveProperty("sponsored");
  });

  it("returns 403 deleting a restaurant as non-creator", async () => {
    mockPrisma.restaurant.findUnique.mockResolvedValueOnce({ ...sampleRestaurant, createdBy: "other_user" });

    const res = await request(makeTestApp())
      .delete("/restaurants/rest_1")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  // --- DELETE /restaurants/:id/ratings ---

  it("retracts personal rating when authenticated", async () => {
    const res = await request(makeTestApp())
      .delete("/restaurants/rest_1/ratings")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(204);
    expect(mockPrisma.rating.deleteMany).toHaveBeenCalled();
  });

  it("returns 401 retracting rating without auth", async () => {
    const res = await request(makeTestApp())
      .delete("/restaurants/rest_1/ratings");

    expect(res.status).toBe(401);
  });

  // --- GET /restaurants/leaderboard ---

  it("ranks restaurants by Bayesian score so a single 10 does not beat many 9s", async () => {
    mockPrisma.rating.groupBy.mockResolvedValueOnce([
      { restaurantId: "rest_lone", _avg: { score: 10 }, _count: { score: 1 } },
      { restaurantId: "rest_1", _avg: { score: 9 }, _count: { score: 20 } },
    ]);
    mockPrisma.restaurant.findMany.mockResolvedValueOnce([
      { ...sampleRestaurant, id: "rest_lone", name: "Lone Star" },
      sampleRestaurant,
    ]);

    const res = await request(makeTestApp()).get("/restaurants/leaderboard?city=London");

    expect(res.status).toBe(200);
    expect(res.body.data.map((r: { id: string }) => r.id)).toEqual(["rest_1", "rest_lone"]);
    expect(res.body.data[0]).toMatchObject({ rank: 1, ratingCount: 20, averageScore: 9 });
    expect(mockPrisma.rating.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { restaurant: { city: { contains: "London", mode: "insensitive" } } },
      }),
    );
  });

  it("respects the limit and only fetches details for ranked restaurants", async () => {
    mockPrisma.rating.groupBy.mockResolvedValueOnce([
      { restaurantId: "a", _avg: { score: 6 }, _count: { score: 5 } },
      { restaurantId: "b", _avg: { score: 8 }, _count: { score: 5 } },
      { restaurantId: "c", _avg: { score: 7 }, _count: { score: 5 } },
    ]);
    mockPrisma.restaurant.findMany.mockResolvedValueOnce([
      { ...sampleRestaurant, id: "b" },
      { ...sampleRestaurant, id: "c" },
    ]);

    const res = await request(makeTestApp()).get("/restaurants/leaderboard?limit=2");

    expect(res.status).toBe(200);
    expect(res.body.data.map((r: { id: string }) => r.id)).toEqual(["b", "c"]);
    expect(mockPrisma.restaurant.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ["b", "c"] } } }),
    );
  });
});
