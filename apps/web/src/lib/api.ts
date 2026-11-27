const rawApiBase = process.env.NEXT_PUBLIC_API_URL ?? "";
const normalizedApiBase = rawApiBase.replace(/\/$/, "");
const API_BASE = !normalizedApiBase
  ? "/api"
  : normalizedApiBase.endsWith("/api")
  ? normalizedApiBase
  : `${normalizedApiBase}/api`;

export type RestaurantSort = "new" | "top" | "popular";

export type SuggestedUser = {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  ratingCount: number;
  followerCount: number;
};

export type ApiUser = {
  id: string;
  email: string;
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
};

export type AuthResponse = {
  expiresAt: number;
  user: ApiUser;
};

export type Restaurant = {
  id: string;
  name: string;
  address: string;
  city: string;
  countryCode: string | null;
  countryName: string | null;
  cuisine: string;
  googlePlaceId: string | null;
  submissionNotes: string | null;
  lat: number | null;
  lng: number | null;
  createdBy: string;
  createdAt: string;
  sponsored: boolean;
  averageScore: number | null;
  ratingCount: number;
  coverPhotoUrl?: string | null;
  ratings?: RatingSummary[];
};

export type RatingSummary = {
  id: string;
  score: number;
  notes: string | null;
  photoUrls: string[];
  budgetTier: "budget" | "mid" | "premium" | "luxury" | null;
  budgetAmount: number | null;
  budgetCurrency: string | null;
  tags: string[];
  images?: string[];
  userId: string;
  restaurantId: string;
  displayName: string;
  avatarUrl?: string | null;
  createdAt: string;
};

export type RestaurantDetail = Restaurant;

export type TagCount = { name: string; count: number };

export type NearbyRestaurant = {
  id: string;
  name: string;
  address: string;
  city: string;
  cuisine: string;
  lat: number | null;
  lng: number | null;
  sponsored: boolean;
  coverPhotoUrl?: string | null;
  distanceKm: number;
  averageScore: number | null;
  ratingCount: number;
};

export type SimilarRestaurant = Omit<NearbyRestaurant, "distanceKm"> & {
  sharedTags: string[];
  reason: string;
};

export type RestaurantAnalytics = {
  ratingCount: number;
  averageScore: number | null;
  topTags: Array<{ name: string; count: number }>;
  recentActivity: {
    last7Days: number;
    last30Days: number;
  };
};

export type Recommendation = {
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

export type WishlistRestaurant = {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  address: string;
  lat: number | null;
  lng: number | null;
  ratingCount: number;
  averageScore: number | null;
};

export type WishlistItem = {
  id: string;
  addedAt: string;
  restaurant: WishlistRestaurant;
};

export type ActivityEvent =
  | {
      type: "rating";
      id: string;
      timestamp: string;
      user: { id: string; displayName: string; avatarUrl: string | null };
      restaurant: { id: string; name: string; city: string; cuisine: string };
      score: number;
      notes: string | null;
    }
  | {
      type: "wishlist";
      id: string;
      timestamp: string;
      user: { id: string; displayName: string; avatarUrl: string | null };
      restaurant: { id: string; name: string; city: string; cuisine: string };
    };

export type LeaderboardEntry = {
  rank: number;
  id: string;
  name: string;
  city: string;
  cuisine: string;
  address: string;
  lat: number | null;
  lng: number | null;
  sponsored: boolean;
  ratingCount: number;
  averageScore: number;
  rankScore: number;
};

export type AffiliatePartner = "delivery" | "reservation";

export type UserProfile = {
  id: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  createdAt: string;
  stats: {
    followersCount: number;
    followingCount: number;
    ratingsCount: number;
    averageRating: number | null;
    favoriteCuisines: string[];
  };
  isFollowing?: boolean;
  ratings?: Array<{
    id: string;
    score: number;
    notes: string | null;
    photoUrls: string[];
    budgetTier: string | null;
    tags: string[];
    createdAt: string;
    restaurant: { id: string; name: string; cuisine: string; city: string };
  }>;
};

async function apiFetch<T>(
  path: string,
  options: RequestInit & { token?: string } = {},
): Promise<T> {
  const { token, ...rest } = options;
  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error((err as { message?: string }).message ?? res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  auth: {
    register: (body: { email: string; password: string; displayName: string }) =>
      apiFetch<AuthResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    login: (body: { email: string; password: string }) =>
      apiFetch<AuthResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    me: () => apiFetch<{ user: ApiUser }>("/auth/me"),
    logout: () => apiFetch<{ ok: boolean }>("/auth/logout", { method: "POST" }),
  },
  restaurants: {
    list: (params?: {
      cuisine?: string;
      city?: string;
      query?: string;
      q?: string;
      countryCode?: string;
      page?: number;
      limit?: number;
      sort?: RestaurantSort;
    }) => {
      const qs = new URLSearchParams();
      if (params?.sort && params.sort !== "new") qs.set("sort", params.sort);
      if (params?.cuisine) qs.set("cuisine", params.cuisine);
      if (params?.city) qs.set("city", params.city);
      if (params?.query) qs.set("query", params.query);
      if (params?.q) qs.set("q", params.q);
      if (params?.countryCode) qs.set("countryCode", params.countryCode);
      if (params?.page) qs.set("page", String(params.page));
      if (params?.limit) qs.set("limit", String(params.limit));
      const query = qs.toString();
      return apiFetch<{
        data: Restaurant[];
        total: number;
        page: number;
        limit: number;
      }>(`/restaurants${query ? `?${query}` : ""}`);
    },
    create: (body: {
      name: string;
      address: string;
      city: string;
      country?: string;
      countryCode?: string;
      countryName?: string;
      cuisine: string;
      googlePlaceId?: string;
      submissionNotes?: string;
      lat?: number;
      lng?: number;
      placeId?: string;
    }) =>
      apiFetch<{ restaurant: Restaurant }>("/restaurants", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    get: (id: string) =>
      apiFetch<{ restaurant: RestaurantDetail; ratings: RatingSummary[] }>(
        `/restaurants/${id}`,
      ),
    tags: () => apiFetch<{ data: TagCount[] }>("/restaurants/tags"),
    analytics: (id: string) =>
      apiFetch<{ analytics: RestaurantAnalytics }>(`/restaurants/${id}/analytics`),
    rate: (
      id: string,
      body: {
        score: number;
        notes?: string;
        tags?: string[];
        photoUrls?: string[];
        images?: string[];
        budgetTier?: "budget" | "mid" | "premium" | "luxury";
        budgetAmount?: number;
        budgetCurrency?: string;
      },
    ) =>
      apiFetch<{ rating: RatingSummary }>(`/restaurants/${id}/ratings`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    update: (id: string, body: Partial<{
      name: string;
      address: string;
      city: string;
      cuisine: string;
      countryCode: string;
      countryName: string;
      lat: number;
      lng: number;
    }>) =>
      apiFetch<{ restaurant: Restaurant }>(`/restaurants/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    delete: (id: string) =>
      apiFetch<void>(`/restaurants/${id}`, {
        method: "DELETE",
      }),
    unrate: (id: string) =>
      apiFetch<void>(`/restaurants/${id}/ratings`, {
        method: "DELETE",
      }),
  },
  recommendations: {
    feed: (limit = 20) =>
      apiFetch<{
        data: Recommendation[];
        meta: { followingCount: number; candidateRatings: number; limit: number };
      }>(`/recommendations/feed?limit=${limit}`),
    nearby: (params: { lat: number; lng: number; radiusKm?: number; limit?: number }) => {
      const qs = new URLSearchParams({ lat: String(params.lat), lng: String(params.lng) });
      if (params.radiusKm) qs.set("radiusKm", String(params.radiusKm));
      if (params.limit) qs.set("limit", String(params.limit));
      return apiFetch<{ data: NearbyRestaurant[]; meta: { radiusKm: number; total: number } }>(
        `/recommendations/nearby?${qs.toString()}`,
      );
    },
    similar: (limit = 12) =>
      apiFetch<{ data: SimilarRestaurant[]; meta: { basedOn: number } }>(`/recommendations/similar?limit=${limit}`),
  },
  wishlist: {
    get: () => apiFetch<{ data: WishlistItem[] }>("/wishlist"),
    ids: () => apiFetch<{ ids: string[] }>("/wishlist/ids"),
    add: (restaurantId: string) =>
      apiFetch<{ item: { id: string } }>(`/wishlist/${restaurantId}`, { method: "POST" }),
    remove: (restaurantId: string) =>
      apiFetch<{ ok: boolean }>(`/wishlist/${restaurantId}`, { method: "DELETE" }),
  },
  activity: {
    feed: (limit = 30) =>
      apiFetch<{
        data: ActivityEvent[];
        meta: { followingCount: number };
      }>(`/activity/feed?limit=${limit}`),
  },
  leaderboard: {
    get: (params?: { city?: string; cuisine?: string; limit?: number }) => {
      const qs = new URLSearchParams();
      if (params?.city) qs.set("city", params.city);
      if (params?.cuisine) qs.set("cuisine", params.cuisine);
      if (params?.limit) qs.set("limit", String(params.limit));
      const query = qs.toString();
      return apiFetch<{
        data: LeaderboardEntry[];
        meta: { city?: string; cuisine?: string; total: number };
      }>(`/restaurants/leaderboard${query ? `?${query}` : ""}`);
    },
  },
  affiliate: {
    trackClick: (body: {
      restaurantId: string;
      partner: AffiliatePartner;
      destination: string;
      context?: string;
    }) =>
      apiFetch<void>("/affiliate/click", {
        method: "POST",
        body: JSON.stringify(body),
        keepalive: true,
      }),
  },
  users: {
    suggested: (limit = 8) => apiFetch<{ data: SuggestedUser[] }>(`/users/suggested?limit=${limit}`),
    profile: (id: string) => apiFetch<{ profile: UserProfile }>(`/users/${id}`),
    search: (q: string) =>
      apiFetch<{
        data: Array<{
          id: string;
          displayName: string;
          avatarUrl: string;
          bio: string | null;
        }>;
      }>(`/users/search?q=${encodeURIComponent(q)}`),
    followers: (id: string) =>
      apiFetch<{
        data: Array<{
          id: string;
          displayName: string;
          avatarUrl: string;
          bio: string | null;
        }>;
      }>(`/users/${id}/followers`),
    following: (id: string) =>
      apiFetch<{
        data: Array<{
          id: string;
          displayName: string;
          avatarUrl: string;
          bio: string | null;
        }>;
      }>(`/users/${id}/following`),
    updateMe: (body: { displayName?: string; bio?: string; avatarUrl?: string }) =>
      apiFetch<{ user: ApiUser }>("/users/me", {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    follow: (id: string) =>
      apiFetch<{ message: string }>(`/users/${id}/follow`, { method: "POST" }),
    unfollow: (id: string) =>
      apiFetch<void>(`/users/${id}/follow`, { method: "DELETE" }),
    tasteMatch: (id: string) =>
      apiFetch<{ score: number }>(`/users/${id}/taste-match`),
  },
  lists: {
    mine: () => apiFetch<{ data: List[] }>("/lists"),
    userLists: (userId: string) => apiFetch<{ data: List[] }>(`/lists/user/${userId}`),
    get: (id: string) => apiFetch<{ list: ListDetail }>(`/lists/${id}`),
    create: (body: { name: string; description?: string; isPublic?: boolean }) =>
      apiFetch<{ list: List }>("/lists", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    addItem: (listId: string, body: { restaurantId: string; notes?: string }) =>
      apiFetch<{ item: ListItem }>(`/lists/${listId}/items`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    removeItem: (listId: string, restaurantId: string) =>
      apiFetch<void>(`/lists/${listId}/items/${restaurantId}`, {
        method: "DELETE",
      }),
    delete: (listId: string) => apiFetch<void>(`/lists/${listId}`, { method: "DELETE" }),
  },
};

export type List = {
  id: string;
  name: string;
  description: string | null;
  isPublic: boolean;
  userId: string;
  createdAt: string;
  updatedAt: string;
  _count: { items: number };
};

export type ListItem = {
  id: string;
  listId: string;
  restaurantId: string;
  notes: string | null;
  createdAt: string;
  restaurant?: Restaurant;
};

export type ListDetail = List & {
  user: { id: string; displayName: string };
  items: ListItem[];
};
