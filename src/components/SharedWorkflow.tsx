import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui";
import { Pressable } from "@/motion/Pressable";
import { api } from "@/services/shared";
import type { Account, Consultation, Listing, Role } from "@/services/shared";

export default function SharedWorkflow({ role }: { role: Role }) {
  const [user, setUser] = useState<Account | null>(null);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [signup, setSignup] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    try {
      const { user: account } = await api<{ user: Account | null }>("me");
      setUser(account);
      if (!account) { setConsultations([]); setListings([]); return; }
      const records = await api<{ consultations: Consultation[]; listings: Listing[] }>("records");
      setConsultations(records.consultations);
      setListings(records.listings);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not load records."); }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void refresh());
    const timer = window.setInterval(() => void refresh(), 12_000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [refresh]);

  async function act(path: string, data: object, success = "Saved. Other signed-in portals can see the update.") {
    if (busy) return false;
    setBusy(true);
    try {
      await api(path, data);
      setNotice(success);
      await refresh();
      window.dispatchEvent(new Event("smart-farmer-auth"));
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Request failed.");
      return false;
    } finally { setBusy(false); }
  }

  async function authenticate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const name = String(form.get("name") || "").trim();
    if (signup) {
      const saved = await act("register", { email, password, name }, "Farmer account created. Sign in now.");
      if (saved) setSignup(false);
    } else await act("login", { email, password }, "Signed in.");
  }

  async function signOut() {
    await act("logout", {}, "Signed out.");
    setUser(null);
  }

  return <section className="mb-6 rounded-[24px] bg-wash p-4 text-canopy">
    <h2 className="font-display text-xl font-extrabold">Shared farm workspace</h2>
    {!user ? <Card className="mt-3">
      <p className="mb-3 text-sm text-muted">{signup ? "Create a farmer account. No email confirmation is needed on this local MongoDB setup." : `Sign in to use the shared ${role} workflow.`}</p>
      <form onSubmit={authenticate} className="grid gap-2">
        {signup && <input name="name" required maxLength={80} autoComplete="name" aria-label="Your name" placeholder="Your name" className="rounded-xl bg-cream p-3" />}
        <input name="email" type="email" required autoComplete="email" aria-label="Email" placeholder="Email" className="rounded-xl bg-cream p-3" />
        <input name="password" type="password" required minLength={signup ? 10 : 1} autoComplete={signup ? "new-password" : "current-password"} aria-label="Password" placeholder="Password" className="rounded-xl bg-cream p-3" />
        <Pressable type="submit" disabled={busy}>{busy ? "Please wait…" : signup ? "Create farmer account" : "Sign in"}</Pressable>
      </form>
      <button type="button" onClick={() => { setSignup(!signup); setNotice(""); }} className="mt-3 text-sm font-bold text-leaf underline">{signup ? "I already have an account" : "Create a farmer account"}</button>
      <p className="mt-3 text-xs text-muted">Passwords from the previous account system cannot be transferred. Create a new account to use this workspace.</p>
    </Card> : <>
      <div className="mt-2 flex items-center justify-between gap-2 text-sm"><p>{user.name} · {user.role}</p><button type="button" onClick={() => void signOut()} className="font-bold text-leaf underline">{user.role !== role ? "Switch account" : "Sign out"}</button></div>
      <button type="button" onClick={() => setChangingPassword(!changingPassword)} className="mt-2 text-sm font-bold text-leaf underline">Change password</button>
      {changingPassword && <Card className="mt-3"><form onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); const password = String(form.get("password")); if (password !== form.get("confirm")) { setNotice("Passwords do not match."); return; } void act("password", { currentPassword: form.get("currentPassword"), password }, "Password changed. Sign in again.").then((ok) => { if (ok) { setUser(null); setChangingPassword(false); } }); }} className="grid gap-2">
        <input name="currentPassword" type="password" required autoComplete="current-password" aria-label="Current password" placeholder="Current password" className="rounded-xl bg-cream p-3" />
        <input name="password" type="password" required minLength={10} autoComplete="new-password" aria-label="New password" placeholder="New password" className="rounded-xl bg-cream p-3" />
        <input name="confirm" type="password" required minLength={10} autoComplete="new-password" aria-label="Confirm new password" placeholder="Confirm new password" className="rounded-xl bg-cream p-3" />
        <Pressable type="submit" disabled={busy}>Save new password</Pressable>
      </form></Card>}
      {user.role !== role && <p className="mt-3 rounded-xl bg-surface p-3 text-sm">This account has the {user.role} role. Sign in with a {role} account for this portal.</p>}
      {user.role === role && <>
        {role === "farmer" && <div className="mt-4 grid min-w-0 grid-cols-1 gap-4">
          <Card><h3 className="mb-2 font-bold">Ask an expert</h3><form onSubmit={(event) => { event.preventDefault(); const element = event.currentTarget; const form = new FormData(element); void act("consultations", { crop: String(form.get("crop")).trim(), issue: String(form.get("issue")).trim() }).then((ok) => { if (ok) element.reset(); }); }} className="grid gap-2">
            <input name="crop" required maxLength={60} aria-label="Crop" placeholder="Crop" className="rounded-xl bg-cream p-3" /><textarea name="issue" required maxLength={500} aria-label="Describe the problem" placeholder="Describe the problem" className="rounded-xl bg-cream p-3" /><Pressable type="submit" disabled={busy}>Send request</Pressable>
          </form></Card>
          <Card><h3 className="mb-2 font-bold">Offer a harvest</h3><form onSubmit={(event) => { event.preventDefault(); const element = event.currentTarget; const form = new FormData(element); void act("listings", { crop: String(form.get("crop")).trim(), quantity: Number(form.get("quantity")), price: Number(form.get("price")) }).then((ok) => { if (ok) element.reset(); }); }} className="grid gap-2">
            <input name="crop" required maxLength={60} aria-label="Crop" placeholder="Crop" className="rounded-xl bg-cream p-3" /><input name="quantity" type="number" required min="0.01" step="0.01" aria-label="Quantity in quintals" placeholder="Quintals" className="rounded-xl bg-cream p-3" /><input name="price" type="number" required min="1" step="1" aria-label="Price per quintal" placeholder="₹ per quintal" className="rounded-xl bg-cream p-3" /><Pressable type="submit" disabled={busy}>Publish offer</Pressable>
          </form></Card>
        </div>}
        {(role === "farmer" || role === "expert" || role === "admin") && <div className="mt-4 grid gap-2"><h3 className="font-bold">Consultations ({consultations.length})</h3>{consultations.length === 0 && <p className="text-sm text-muted">No requests yet.</p>}{consultations.map((item) => <Card key={item.id}>
          <p className="font-bold">{item.crop} · {item.status}</p><p className="my-2 text-sm">{item.issue}</p>{item.photo && <img src={item.photo} alt={`Submitted ${item.crop} leaf`} className="my-3 max-h-64 rounded-xl object-contain" />}{item.aiReview && <p className="rounded-xl bg-sky-wash p-3 text-sm">AI photo observations (unverified) · {item.aiReview}</p>}{item.aiVerdict && <p className="mt-2 text-sm font-bold">Expert marked AI observations: {item.aiVerdict}</p>}{item.reply && <p className="rounded-xl bg-wash p-3 text-sm">Expert reply · {item.reply}</p>}
          {role === "expert" && item.status === "open" && <form onSubmit={(event) => { event.preventDefault(); const element = event.currentTarget; const form = new FormData(element); const reply = String(form.get("reply")).trim(); void act("reply", { id: item.id, reply, aiVerdict: item.aiReview ? form.get("aiVerdict") : null }).then((ok) => { if (ok) element.reset(); }); }} className="mt-2 grid gap-2">{item.aiReview && <label className="grid gap-1 text-sm font-bold">Review AI observations<select name="aiVerdict" required className="rounded-xl bg-cream p-3"><option value="">Choose assessment</option><option value="supported">Consistent with this photo</option><option value="incorrect">Incorrect or misleading</option><option value="insufficient">Not enough evidence</option></select></label>}<input name="reply" required maxLength={1000} aria-label="Your advice" placeholder="Your advice" className="rounded-xl bg-cream p-3" /><Pressable type="submit" disabled={busy}>Reply</Pressable></form>}
        </Card>)}</div>}
        {(role === "farmer" || role === "factory" || role === "admin") && <div className="mt-4 grid gap-2"><h3 className="font-bold">Harvest offers ({listings.length})</h3>{listings.length === 0 && <p className="text-sm text-muted">No offers yet.</p>}{listings.map((item) => <Card key={item.id}>
          <p className="font-bold">{item.crop} · {item.quantity} quintals · ₹{item.price}/quintal</p><p className="my-2 text-sm">{item.status}</p>
          {role === "farmer" && <Link to={`/orders/${item.id}`} className="text-sm font-bold text-leaf underline">View saved status</Link>}
          {role === "factory" && (item.status === "available" || (item.status === "ordered" && item.buyer_id === user.id)) && <Pressable size="sm" disabled={busy} onClick={() => void act("order", { id: item.id, action: item.status === "available" ? "place" : "complete" })}>{item.status === "available" ? "Place order" : "Mark completed"}</Pressable>}
        </Card>)}</div>}
      </>}
    </>}
    {notice && <p role="status" className="mt-3 rounded-xl bg-surface p-3 text-sm">{notice}</p>}
  </section>;
}
