import type { Metadata } from "next";
import GroupsPage from "../components/groups-page";

export const metadata: Metadata = {
  title: "Groups & MICE",
  description: "Group flights, hotels, transfers and on-ground movements for meetings, incentives, conferences and exhibitions across the UAE, Africa and worldwide.",
  alternates: { canonical: "/groups-mice" },
  openGraph: { url: "/groups-mice" },
};

export default function GroupsMice() {
  return <GroupsPage />;
}
