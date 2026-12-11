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
    // Poll gently (mobile data) and only while the tab is visible; focus still refreshes at once.
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 30_000);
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
      {role === "farmer" && <button type="button" onClick={() => { setSignup(!signup); setNotice(""); }} className="mt-3 text-sm font-bold text-leaf underline">{signup ? "I already have an account" : "Create a farmer account"}</button>}
      {role === "farmer" ? <p className="mt-3 text-xs text-muted">Passwords from the previous account system cannot be transferred. Create a new account to use this workspace.</p> : <p className="mt-3 text-xs text-muted">{role[0].toUpperCase() + role.slice(1)} accounts are created by the project team. Farmers can sign up in the farmer app.</p>}
    </Card> : <>
      <div className="mt-2 flex items-center justify-between gap-2 text-sm"><p>{user.name} · {user.role}</p><button type="button" onClick={() => void signOut()} className="font-bold text-leaf underline">{user.role !== role ? "Switch account" : "Sign out"}</button></div>
      <button type="button" onClick={() => setChangingPassword(!changingPassword)} className="mt-2 text-sm font-bold text-leaf underline">Change password</button>
      {changingPassword && <Card className="mt-3"><form onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); const password = String(form.get("password")); if (password !== form.get("confirm")) { setNotice("Passwords do not match."); return; } void act("password", { currentPassword: form.get("currentPassword"), password }, "Password changed. Sign in again.").then((ok) => { if (ok) { setUser(null); setChangingPassword(false); } }); }} className="grid gap-2">
        <input name="currentPassword" type="password" required autoComplete="current-password" aria-label="Current password" placeholder="Current password" className="rounded-xl bg-cream p-3" />
        <input name="password" type="password" required minLength={10} autoComplete="new-password" aria-label="New password" placeholder="New password" className="rounded-xl bg-cream p-3" />
        <input name="confirm" type="password" required minLength={10} autoComplete="new-password" aria-label="Confirm new password" placeholder="Confirm new password" className="rounded-xl bg-cream p-3" />
        <Pressable type="submit" disabled={busy}>Save new password</Pressable>
      </form></Card>}
      {user.role !== role && <p className="mt-3 rounded-xl bg-surface p-3 text-sm">This account has the {user.role} role. Sign in with {/^[aeiou]/.test(role) ? "an" : "a"} {role} account for this portal.</p>}
      {user.role === role && <>
        {role === "farmer" && <div className="mt-4 grid min-w-0 grid-cols-1 gap-4">
          <Card><h3 className="mb-2 font-bold">Ask an expert</h3><form onSubmit={(event) => { event.preventDefault(); const element = event.currentTarget; const form = new FormData(element); void act("consultations", { crop: String(form.get("crop")).trim(), issue: String(form.get("issue")).trim() }).then((ok) => { if (ok) element.reset(); }); }} className="grid gap-2">
            <input name="crop" required maxLength={60} aria-label="Crop" placeholder="Crop" className="rounded-xl bg-cream p-3" /><textarea name="issue" required maxLength={500} aria-label="Describe the problem" placeholder="Describe the problem" className="rounded-xl bg-cream p-3" /><Pressable type="submit" disabled={busy}>Send request</Pressable>
          </form></Card>
          <Card><h3 className="mb-2 font-bold">Offer a harvest</h3><form onSubmit={(event) => { event.preventDefault(); const element = event.currentTarget; const form = new FormData(element); void act("listings", { crop: String(form.get("crop")).trim(), quantity: Number(form.get("quantity")), price: Number(form.get("price")), availableFrom: String(form.get("availableFrom") || "") || null }).then((ok) => { if (ok) element.reset(); }); }} className="grid gap-2">
            <input name="crop" required maxLength={60} aria-label="Crop" placeholder="Crop" className="rounded-xl bg-cream p-3" /><input name="quantity" type="number" required min="0.01" step="0.01" aria-label="Quantity in quintals" placeholder="Quintals" className="rounded-xl bg-cream p-3" /><input name="price" type="number" required min="1" step="1" aria-label="Price per quintal" placeholder="₹ per quintal" className="rounded-xl bg-cream p-3" /><label className="grid gap-1 text-sm font-bold">Harvest ready from (optional, for upcoming harvests)<input name="availableFrom" type="date" min={new Date().toISOString().slice(0, 10)} className="rounded-xl bg-cream p-3 font-normal" /></label><Pressable type="submit" disabled={busy}>Publish offer</Pressable>
          </form></Card>
        </div>}
        {role === "expert" && <Card className="mt-4"><h3 className="font-bold">Your expert directory profile</h3><p className="mt-1 text-xs text-muted">Farmers see your name and these details in the expert directory and can address requests to you. Your email is not shown.</p><form key={user.expertProfile ? "saved" : "new"} onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); void act("expert-profile", Object.fromEntries(["specialization", "district", "languages", "crops", "bio"].map((key) => [key, String(form.get(key) || "").trim()])), "Directory profile saved."); }} className="mt-3 grid gap-2">
          <input name="specialization" required maxLength={100} defaultValue={user.expertProfile?.specialization} aria-label="Specialization" placeholder="Specialization, e.g. plant pathology" className="rounded-xl bg-cream p-3" />
          <input name="district" required maxLength={80} defaultValue={user.expertProfile?.district} aria-label="District and state" placeholder="District and state" className="rounded-xl bg-cream p-3" />
          <input name="languages" maxLength={80} defaultValue={user.expertProfile?.languages} aria-label="Languages" placeholder="Languages" className="rounded-xl bg-cream p-3" />
          <input name="crops" maxLength={200} defaultValue={user.expertProfile?.crops} aria-label="Crops you advise on" placeholder="Crops you advise on" className="rounded-xl bg-cream p-3" />
          <textarea name="bio" maxLength={500} defaultValue={user.expertProfile?.bio} aria-label="Short introduction" placeholder="Short introduction and qualifications" className="rounded-xl bg-cream p-3" />
          <Pressable type="submit" disabled={busy}>{user.expertProfile ? "Update profile" : "Join the directory"}</Pressable>
        </form></Card>}
        {(role === "farmer" || role === "expert" || role === "admin") && <div className="mt-4 grid gap-2"><h3 className="font-bold">Consultations ({consultations.length})</h3>{consultations.length === 0 && <p className="text-sm text-muted">No requests yet.</p>}{consultations.map((item) => <Card key={item.id}>
          <p className="font-bold">{item.crop} · {item.status}</p>{item.requested_expert_name && <p className="text-xs text-muted">Requested expert: {item.requested_expert_name}</p>}<p className="my-2 text-sm">{item.issue}</p>{item.hasPhoto && <img src={`/api/workflow/photo/${item.id}`} loading="lazy" alt={`Submitted ${item.crop} leaf`} className="my-3 max-h-64 rounded-xl object-contain" />}{item.modelCheck && <p className="mb-2 rounded-xl bg-sky-wash p-3 text-sm">Leaf model first check (unverified){item.modelCheck.lowConfidence ? ", low confidence" : ""} · {item.modelCheck.top.map((guess) => `${guess.crop}: ${guess.condition} ${Math.round(guess.probability * 100)}%`).join(" · ")}</p>}{item.aiReview && <p className="rounded-xl bg-sky-wash p-3 text-sm">AI photo observations (unverified) · {item.aiReview}</p>}{item.aiVerdict && <p className="mt-2 text-sm font-bold">Expert marked AI observations: {item.aiVerdict}</p>}{item.reply && <p className="rounded-xl bg-wash p-3 text-sm">Expert reply · {item.reply}</p>}
          {role === "expert" && item.status === "open" && <form onSubmit={(event) => { event.preventDefault(); const element = event.currentTarget; const form = new FormData(element); const reply = String(form.get("reply")).trim(); void act("reply", { id: item.id, reply, aiVerdict: item.aiReview ? form.get("aiVerdict") : null }).then((ok) => { if (ok) element.reset(); }); }} className="mt-2 grid gap-2">{item.aiReview && <label className="grid gap-1 text-sm font-bold">Review AI observations<select name="aiVerdict" required className="rounded-xl bg-cream p-3"><option value="">Choose assessment</option><option value="supported">Consistent with this photo</option><option value="incorrect">Incorrect or misleading</option><option value="insufficient">Not enough evidence</option></select></label>}<input name="reply" required maxLength={1000} aria-label="Your advice" placeholder="Your advice" className="rounded-xl bg-cream p-3" /><Pressable type="submit" disabled={busy}>Reply</Pressable></form>}
        </Card>)}</div>}
        {(role === "farmer" || role === "factory" || role === "admin") && <div className="mt-4 grid gap-2"><h3 className="font-bold">Harvest offers ({listings.length})</h3>{listings.length === 0 && <p className="text-sm text-muted">No offers yet.</p>}{listings.map((item) => <Card key={item.id}>
          <p className="font-bold">{item.crop} · {item.quantity} quintals · ₹{item.price}/quintal</p><p className="my-2 text-sm">{item.status}{item.availableFrom ? ` · harvest ready from ${item.availableFrom}` : " · ready now"}{item.location ? ` · ${item.location}` : ""}</p>
          {role === "farmer" && <Link to={`/orders/${item.id}`} className="text-sm font-bold text-leaf underline">View saved status</Link>}
          {role === "factory" && (item.status === "available" || (item.status === "ordered" && item.buyer_id === user.id)) && <Pressable size="sm" disabled={busy} onClick={() => void act("order", { id: item.id, action: item.status === "available" ? "place" : "complete" })}>{item.status === "available" ? "Place order" : "Mark completed"}</Pressable>}
        </Card>)}</div>}
      </>}
    </>}
    {notice && <p role="status" className="mt-3 rounded-xl bg-surface p-3 text-sm">{notice}</p>}
  </section>;
}
