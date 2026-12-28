import Link from "next/link";
import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/server/auth";
import { logout } from "../actions";

export const dynamic = "force-dynamic";
export default async function Layout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return (
    <>
      <div className="admin-bar"><Link href="/admin"><b>JRC lead desk</b></Link><form action={logout}><button className="btn text">Sign out</button></form></div>
      {children}
    </>
  );
}
