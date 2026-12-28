"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { endSession, passwordOk, requireAdmin, startSession } from "@/lib/server/auth";
import * as chat from "@/lib/server/conversations";
import { deleteEnquiry, setStatus } from "@/lib/server/enquiries";
import { clientIp, limited } from "@/lib/server/http";
import { kickOutbox, retryJob } from "@/lib/server/outbox";

const get = (d: FormData, k: string) => String(d.get(k) ?? "");

export async function login(d: FormData) {
  if (limited(`login:${clientIp(await headers())}`, 8, 15 * 60_000)) redirect("/admin/login?e=wait");
  if (!passwordOk(get(d, "password"))) redirect("/admin/login?e=wrong");
  await startSession();
  redirect("/admin");
}
export async function logout() { await endSession(); redirect("/admin/login"); }

export async function updateStatus(d: FormData) {
  await requireAdmin();
  setStatus(get(d, "ref"), get(d, "status"), get(d, "note"));
  revalidatePath("/admin", "layout");
}
export async function removeEnquiry(d: FormData) {
  await requireAdmin();
  if (get(d, "confirm") !== "on") return;
  deleteEnquiry(get(d, "ref"));
  redirect("/admin");
}
export async function retry(d: FormData) {
  await requireAdmin();
  retryJob(Number(get(d, "job")));
  await kickOutbox();
  revalidatePath("/admin", "layout");
}
export async function chatAction(d: FormData) {
  await requireAdmin();
  const phone = get(d, "phone");
  const what = get(d, "do");
  if (what === "take") chat.takeOver(phone);
  if (what === "release") chat.release(phone);
  if (what === "reply") chat.agentReply(phone, get(d, "text"));
  if (what === "template") chat.agentTemplate(phone);
  if (what === "delete" && get(d, "confirm") === "on") { chat.deleteConversation(phone); redirect("/admin"); }
  await kickOutbox();
  revalidatePath("/admin", "layout");
}
