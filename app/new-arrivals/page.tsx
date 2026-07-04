import type { Metadata } from "next"
import { NewArrivalsView } from "@/components/new-arrivals-view"
import { canonical } from "@/lib/site-routes"

export const metadata: Metadata = {
  title: "Новинки ARMYTAK",
  description:
    "Нові товари ARMYTAK: спорядження, каремати, сидіння, матраци та спальні мішки.",
  alternates: { canonical: canonical("/new-arrivals") },
}

export default function NewArrivalsPage() {
  return <NewArrivalsView />
}
