import type { ReactNode } from "react"
import { AdminGate } from "@/components/admin/admin-gate"

export const metadata = {
  title: "Адмін-панель | ARMYTAK",
  robots: { index: false, follow: false },
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminGate>{children}</AdminGate>
}
