import { adminEnabled } from "@/lib/server/auth";
import { login } from "../actions";

export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  if (!adminEnabled()) return <div className="card login"><h1>Lead desk is off</h1><p>Set ADMIN_PASSWORD (at least 12 characters) on the server to turn it on.</p></div>;
  return (
    <form action={login} className="card login">
      <h1>JRC lead desk</h1>
      <div className="field">
        <label className="label" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required aria-describedby={e ? "login-error" : undefined} />
        {e && <p className="error" id="login-error" role="alert">{e === "wait" ? "Too many attempts. Try again in 15 minutes." : "That password is not correct."}</p>}
      </div>
      <button className="btn primary">Sign in</button>
    </form>
  );
}
