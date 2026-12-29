import { auth } from "@clerk/nextjs/server";
import { AppShell } from "@/components/AppShell";

export default async function SignedInLayout({ children }: { children: React.ReactNode }) {
  // Sends signed-out visitors to sign in. The data itself is protected in Convex.
  await auth.protect();
  return <AppShell>{children}</AppShell>;
}
