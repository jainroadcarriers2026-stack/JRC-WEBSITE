import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/server/auth";
import { getSession, transcript, windowOpen } from "@/lib/server/conversations";
import { ist } from "@/lib/server/format";
import { chatAction } from "../../../actions";

export default async function Page({ params }: { params: Promise<{ phone: string }> }) {
  await requireAdmin();
  const s = getSession((await params).phone);
  if (!s) notFound();
  const agent = s.mode === "agent";
  const phone = <input type="hidden" name="phone" value={s.phone} />;
  const answers = Object.entries((JSON.parse(s.state) as { answers?: Record<string, string> }).answers ?? {});
  return (
    <>
      <p><Link href="/admin">All conversations</Link></p>
      <h1>+{s.phone}</h1>
      <form action={chatAction} className="inline">{phone}
        <button className="btn primary" name="do" value={agent ? "release" : "take"}>{agent ? "Release to bot" : "Take over"}</button>
        <span>{agent ? "You are handling this chat. The bot is silent." : "The bot is handling this chat."}</span>
      </form>
      {answers.length > 0 && <dl className="card details">{answers.map(([k, v]) => <div key={k}><dt>{k.replace(/_/g, " ")}</dt><dd>{v}</dd></div>)}</dl>}
      <ol className="chat">{transcript(s.phone).map((m, i) => <li key={i} data-out={m.direction === "out"}>{m.body}<small>{ist(m.at)}{m.status && `, ${m.status}`}</small></li>)}</ol>
      {agent && (windowOpen(s) ? (
        <form action={chatAction} className="inline">{phone}<input type="hidden" name="do" value="reply" /><input name="text" required aria-label="Reply" placeholder="Reply on WhatsApp" maxLength={4096} /><button className="btn dark">Send</button></form>
      ) : (
        <form action={chatAction} className="inline">{phone}<span>The 24-hour reply window has closed.</span>{process.env.WHATSAPP_TEMPLATE_NAME ? <button className="btn dark" name="do" value="template">Send approved template</button> : <span>Set WHATSAPP_TEMPLATE_NAME to contact this customer first.</span>}</form>
      ))}
      <form action={chatAction} className="inline">{phone}<label className="check"><input type="checkbox" name="confirm" required /><span>Permanently delete this conversation</span></label><button className="btn outline" name="do" value="delete">Delete</button></form>
    </>
  );
}
