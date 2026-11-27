import type { Metadata } from "next";
import type { UserProfile } from "../../../lib/api";
import { serverApiGet } from "../../../lib/server-api";
import UserProfileComponent from "./UserProfile";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const res = await serverApiGet<{ profile: UserProfile }>(`/users/${id}`);
  if (!res) {
    return { title: "Profile | PalatePass", description: "Discover trusted restaurant reviews and collections." };
  }
  const { profile } = res;
  const description =
    profile.bio ||
    `${profile.displayName} has rated ${profile.stats.ratingsCount} restaurants on PalatePass. See their top spots and collections.`;
  return {
    title: `${profile.displayName} | PalatePass`,
    description,
    openGraph: { title: profile.displayName, description, ...(profile.avatarUrl ? { images: [profile.avatarUrl] } : {}) },
  };
}

export default function Page() {
  return <UserProfileComponent />;
}
