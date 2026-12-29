"use client";

import { UserButton } from "@clerk/nextjs";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { api } from "@/convex/_generated/api";
import { Icon, type IconName } from "./Icon";
import { Wordmark } from "./Wordmark";

const LINKS: { href: string; label: string; icon: IconName }[] = [
  { href: "/tools", label: "Tools", icon: "board" },
  { href: "/listings", label: "My listings", icon: "tool" },
  { href: "/requests", label: "My requests", icon: "borrow" },
  { href: "/incoming", label: "Incoming requests", icon: "lend" },
];
const ADMIN_LINK = { href: "/admin", label: "Admin", icon: "admin" } as const;

/** Shows the navigation, and waits for the person's profile before loading any page. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const ensureCurrent = useMutation(api.users.ensureCurrent);
  const user = useQuery(api.users.current, isAuthenticated ? {} : "skip");

  const incoming = useQuery(api.loans.incoming, user ? {} : "skip");
  const needAnswer = incoming?.filter((loan) => loan.status === "requested" || loan.overdue).length;

  useEffect(() => {
    if (isAuthenticated) void ensureCurrent();
  }, [isAuthenticated, ensureCurrent]);

  const links = user?.role === "admin" ? [...LINKS, ADMIN_LINK] : LINKS;

  return (
    <>
      <header className="topbar">
        <Wordmark href="/tools" />
        <nav aria-label="Main">
          {links.map(({ href, label, icon }) => (
            <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}>
              <Icon name={icon} />
              {label}
              {href === "/incoming" && !!needAnswer && (
                <span className="count">
                  {needAnswer}
                  <span className="visually-hidden"> need your attention</span>
                </span>
              )}
            </Link>
          ))}
        </nav>
        {pathname !== "/listings" && (
          <Link className="button list-tool" href="/listings?new">
            <Icon name="plus" />
            <span>List a tool</span>
          </Link>
        )}
        <div className="avatar">
          <UserButton />
        </div>
      </header>
      <main className="page">
        {user && children}
        {!user && (isLoading || isAuthenticated) && <p role="status">Loading…</p>}
        {!isLoading && !isAuthenticated && (
          <p className="error" role="alert">
            We couldn’t confirm your sign-in. Sign out and in again.
          </p>
        )}
      </main>
    </>
  );
}
