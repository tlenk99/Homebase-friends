// Homebase account help.
//  - POST { action: "signup", email, password, name }: makes an account that's ready to use. The free plan's email
//    only reaches the project's own team, so accounts are made here instead of waiting for a confirmation email.
//  - POST { email, code, password }: set a new password with a reset code from your partner (or the host). The code is checked in the database (check_reset_code), which allows
// 5 tries per code and 15 minutes; only then is the password changed. No email is ever sent.
//  - POST { action: "kid_signin", code }: a kid's phone in a co-parenting home. The parent's one-time code is checked and used up in
//    the database (redeem_kid_code: single use, 24 hours, guesses limited). The kid's account is made on first use with a made-up
//    address, and the answer is { ok, email, password } with a new random password for the app to sign in with once.
//    Changing a password signs a kid's other devices out, so an app that also sends otp: true gets { ok, email, token_hash } when the
//    kid already has an account, for sb.auth.verifyOtp({ token_hash, type: "magiclink" }). No email is sent; the other devices stay in.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const KID_DOMAIN = "@kid.invalid";   // a reserved domain: no such address can ever exist
const random = (bytes: number) => Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (x) => x.toString(16).padStart(2, "0")).join("");

async function kidSignin(code: string, from: string, otp: boolean) {
  const sorry = () => reply({ error: "Something went wrong. Ask for a new code and try again." }, 500);
  const { data: r, error } = await admin.rpc("redeem_kid_code", { p_code: code.slice(0, 40), p_from: from });
  if (error || !r) { console.error(error); return sorry(); }
  if (r.error === "slow") return reply({ error: "Too many tries. Wait an hour, then ask for a new code." }, 429);
  if (r.error === "full") return reply({ error: "This Homebase is full right now. Ask a parent to talk to the person who shared it." }, 403);
  if (!r.ok) return reply({ error: "That code didn't work. It may be old or already used. Ask for a new one." }, 400);
  const password = random(24);
  if (r.user_id && otp) {
    const { data: link, error: e0 } = await admin.auth.admin.generateLink({ type: "magiclink", email: r.email });
    if (e0 || !link?.properties?.hashed_token || link.user?.id !== r.user_id) { console.error(e0); return sorry(); }
    return reply({ ok: true, email: r.email, token_hash: link.properties.hashed_token });
  }
  if (r.user_id) {
    const { error: e1 } = await admin.auth.admin.updateUserById(r.user_id, { password });
    if (e1) { console.error(e1); return sorry(); }
    return reply({ ok: true, email: r.email, password });
  }
  const email = `kid-${random(12)}${KID_DOMAIN}`;
  const { data: made, error: e2 } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name: r.name ?? "", kid: true } });
  if (e2 || !made?.user) { console.error(e2); return sorry(); }
  const { data: added, error: e3 } = await admin.rpc("add_kid_member", { p_code: code.slice(0, 40), p_user: made.user.id });
  if (e3 || !added) {   // the sign-in was turned off in between: don't leave a stray account behind
    if (e3) console.error(e3);
    const { error: e4 } = await admin.auth.admin.deleteUser(made.user.id); if (e4) console.error(e4);
    return sorry();
  }
  return reply({ ok: true, email, password });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return reply({ error: "Use POST." }, 405);
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { return reply({ error: "Bad request." }, 400); }
  const email = String(b.email ?? "").trim(), code = String(b.code ?? ""), password = String(b.password ?? "");
  if (b.action === "kid_signin") {
    if (!code.trim()) return reply({ error: "Type the code first." }, 400);
    const from = req.headers.get("cf-connecting-ip") || (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
    return await kidSignin(code, from, b.otp === true);
  }
  if (b.action === "signup") {
    const name = String(b.name ?? "").trim().slice(0, 40);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return reply({ error: "Enter a real email address." }, 400);
    if (!name) return reply({ error: "Add your first name." }, 400);
    if (password.length < 8) return reply({ error: "Use a password with at least 8 characters." }, 400);
    // A ceiling on accounts so an open link can't be flooded.
    const { data: room } = await admin.rpc("signup_room");
    if (room === false) return reply({ error: "This Homebase is full right now. Ask the person who shared it." }, 403);
    const { error: e3 } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name } });
    if (e3) {
      if (/already|registered|exists/i.test(e3.message)) return reply({ error: "That email already has an account. Sign in instead." }, 409);
      console.error(e3); return reply({ error: "Couldn't make the account. Try again in a moment." }, 500);
    }
    return reply({ ok: true });
  }
  if (!email || !code) return reply({ error: "Enter your email and the reset code." }, 400);
  if (email.toLowerCase().endsWith(KID_DOMAIN)) return reply({ error: "Ask a parent for a new sign-in code instead." }, 400);
  if (password.length < 8) return reply({ error: "Use a password with at least 8 characters." }, 400);
  const { data: uid, error } = await admin.rpc("check_reset_code", { p_email: email, p_code: code });
  if (error) { console.error(error); return reply({ error: "Couldn't check the code. Try again in a moment." }, 500); }
  if (!uid) return reply({ error: "That code didn't work. It may have expired (15 minutes) or been used. Ask for a new one." }, 400);
  const { error: e2 } = await admin.auth.admin.updateUserById(uid as string, { password });
  if (e2) { console.error(e2); return reply({ error: "Couldn't change the password. Ask for a new code and try again." }, 500); }
  return reply({ ok: true });
});
