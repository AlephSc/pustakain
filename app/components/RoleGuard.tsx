import { redirect } from "next/navigation";
import { dashboardFor, getSessionUser } from "@/lib/server/auth";
import type { Role } from "@/lib/types";
import AppShell from "./AppShell";

export default async function RoleGuard({ role, children }: { role: Role; children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== role) redirect(dashboardFor(user.role));
  return <AppShell user={user}>{children}</AppShell>;
}
