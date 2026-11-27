import type { Metadata } from "next";
import SettingsPage from "./SettingsComponent";

export const metadata: Metadata = {
  title: "Settings | PalatePass",
  description: "Edit your PalatePass profile, photo and bio.",
};

export default function Page() {
  return <SettingsPage />;
}
