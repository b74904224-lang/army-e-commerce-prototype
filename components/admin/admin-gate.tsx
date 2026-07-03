"use client"

// Client-side guard for the /admin area.
//
// Behaviour:
//   * API not configured  -> "Admin access is not configured yet" (no calls).
//   * On /admin/login      -> render the login page ungated.
//   * Otherwise            -> require a valid admin session (verified against
//                             /api/admin/me); redirect to /admin/login if not.
//
// This is defense-in-depth on top of the server, which independently enforces
// admin auth on every /api/admin/* endpoint (401/403).

import { useEffect, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import useSWR from "swr"
import { adminFetcher, adminLogout, getAdminToken, isApiConfigured, type AdminProfile } from "@/lib/admin-api"
import { AdminNav } from "./admin-nav"

const LOGIN_PATH = "/admin/login"

export function AdminGate({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const isLoginPage = pathname === LOGIN_PATH

  // Only verify the session on protected pages that have a token.
  const hasToken = typeof window !== "undefined" && Boolean(getAdminToken())
  const shouldVerify = isApiConfigured && !isLoginPage && hasToken

  const { data, error, isLoading } = useSWR<{ admin: AdminProfile }>(
    shouldVerify ? "/api/admin/me" : null,
    adminFetcher,
    { shouldRetryOnError: false, revalidateOnFocus: false },
  )

  // Redirect unauthenticated visitors to the login page.
  useEffect(() => {
    if (isLoginPage || !isApiConfigured) return
    if (!hasToken) {
      router.replace(LOGIN_PATH)
      return
    }
    if (error) {
      adminLogout()
      router.replace(LOGIN_PATH)
    }
  }, [isLoginPage, hasToken, error, router])

  if (!isApiConfigured) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <div className="max-w-md rounded-lg border border-border bg-card p-8 text-center">
          <h1 className="text-xl font-semibold text-card-foreground">Admin access is not configured yet</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            The admin panel requires the backend API and a database connection. Set
            {" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">NEXT_PUBLIC_API_URL</code> and configure
            {" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">DATABASE_URL</code> on the server to enable it.
          </p>
        </div>
      </div>
    )
  }

  // The login page renders on its own (no nav, no session required).
  if (isLoginPage) return <>{children}</>

  if (!hasToken || isLoading || (shouldVerify && !data)) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-sm text-muted-foreground">Checking admin session…</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <AdminNav email={data?.admin.email ?? null} />
      <main className="mx-auto w-full max-w-6xl px-4 py-8">{children}</main>
    </div>
  )
}
