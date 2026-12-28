import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const COOKIE = "jrc_admin";
const HOURS = 12;

export const adminEnabled = () => (process.env.ADMIN_PASSWORD ?? "").length >= 12;

let cached: { password: string; key: Buffer } | undefined;
function key() {
  const password = process.env.ADMIN_PASSWORD!;
  if (cached?.password !== password) cached = { password, key: scryptSync(password, "jrc-admin-session", 32) };
  return cached!.key;
}
const sign = (expires: string) => createHmac("sha256", key()).update(expires).digest("hex");
const same = (a: string, b: string) => {
  const [x, y] = [a, b].map((v) => createHmac("sha256", key()).update(v).digest());
  return timingSafeEqual(x, y);
};

export const passwordOk = (given: string) => adminEnabled() && same(given, process.env.ADMIN_PASSWORD!);

export async function startSession() {
  const expires = String(Date.now() + HOURS * 3_600_000);
  (await cookies()).set(COOKIE, `${expires}.${sign(expires)}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_SITE_URL?.startsWith("http://localhost"),
    path: "/admin",
    maxAge: HOURS * 3600,
  });
}
export const endSession = async () => (await cookies()).delete({ name: COOKIE, path: "/admin" });

export async function requireAdmin() {
  const [expires, mac] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  if (!adminEnabled() || !expires || !mac || !same(mac, sign(expires)) || Number(expires) < Date.now()) redirect("/admin/login");
}
