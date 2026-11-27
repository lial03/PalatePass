import type { Metadata } from "next";
import type { ListDetail } from "../../../lib/api";
import { serverApiGet } from "../../../lib/server-api";
import ListDetailComponent from "./ListDetail";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const res = await serverApiGet<{ list: ListDetail }>(`/lists/${id}`);
  if (!res) {
    return { title: "List | PalatePass", description: "Restaurant lists from people you trust." };
  }
  const { list } = res;
  const description =
    list.description ||
    `A list of ${list.items.length} restaurants by ${list.user.displayName} on PalatePass.`;
  return {
    title: `${list.name} | PalatePass`,
    description,
    openGraph: { title: list.name, description },
  };
}

export default function Page() {
  return <ListDetailComponent />;
}
