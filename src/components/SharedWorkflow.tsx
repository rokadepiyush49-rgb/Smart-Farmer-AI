import { useState } from "react";
import { Inbox, Send, Store } from "lucide-react";
import { useWorkflow } from "@/hooks/useWorkflow";
import { Pressable } from "@/motion/Pressable";
import { AccountBar, AuthCard, ConsultationCard, EmptyState, ListingCard, PasswordForm } from "@/components/WorkflowCards";
import { field } from "@/lib/workflowUi";
import type { Role } from "@/services/shared";

/** The farmer's requests and harvest offers. Expert, factory and admin portals live in src/dashboards. */
export default function SharedWorkflow({ role }: { role: Role }) {
  const { user, setUser, loaded, consultations, listings, busy, notice, setNotice, act } = useWorkflow();
  const [changingPassword, setChangingPassword] = useState(false);
  const [tab, setTab] = useState<"requests" | "offers">("requests");

  return <section className="text-canopy">
    <h1 className="font-display text-[26px] font-extrabold">Requests and offers</h1>
    <p className="mt-1 text-sm text-muted">Shared live with experts and factories.</p>
    <div className="mt-5 grid gap-4">
      {!loaded ? <div className="grid gap-4" aria-label="Loading">{[72, 48, 200].map((height) => <div key={height} style={{ height }} className="animate-pulse rounded-[22px] bg-white/80" />)}</div> : !user ? <AuthCard role={role} busy={busy} act={act} /> : <>
        <AccountBar name={user.name} role={user.role} mismatch={user.role !== role} onPassword={() => setChangingPassword(!changingPassword)} onSignOut={() => void act("logout", {}, "Signed out.").then(() => setUser(null))} />
        {changingPassword && <PasswordForm busy={busy} act={act} onMismatch={() => setNotice("Passwords do not match.")} onDone={() => { setUser(null); setChangingPassword(false); }} />}
        {user.role !== role && <p className="rounded-2xl bg-sun-wash p-4 text-sm">This account has the {user.role} role. Sign in with {/^[aeiou]/.test(role) ? "an" : "a"} {role} account here.</p>}
        {user.role === role && <>
          <div role="tablist" className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 shadow-soft">
            {([["requests", `Expert requests (${consultations.length})`], ["offers", `Harvest offers (${listings.length})`]] as const).map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={tab === key ? "rounded-xl bg-leaf py-2.5 text-[13.5px] font-bold text-white" : "rounded-xl py-2.5 text-[13.5px] font-bold text-muted"}>{label}</button>)}
          </div>
          {tab === "requests" ? <>
            <form onSubmit={(event) => { event.preventDefault(); const element = event.currentTarget; const form = new FormData(element); void act("consultations", { crop: String(form.get("crop")).trim(), issue: String(form.get("issue")).trim() }).then((ok) => { if (ok) element.reset(); }); }} className="grid gap-2 rounded-[22px] bg-white p-4 shadow-soft">
              <p className="flex items-center gap-2 font-display font-extrabold"><Send className="h-4.5 w-4.5 text-leaf" />Ask an expert</p>
              <input name="crop" required maxLength={60} aria-label="Crop" placeholder="Crop" className={field} />
              <textarea name="issue" required maxLength={500} rows={3} aria-label="Describe the problem" placeholder="Describe the problem" className={field} />
              <Pressable type="submit" disabled={busy}>Send request</Pressable>
              <p className="text-xs text-muted">To include a leaf photo, use Check your crop.</p>
            </form>
            {consultations.length === 0 ? <EmptyState icon={Inbox} title="No requests yet" detail="Your questions and expert replies appear here." /> : consultations.map((item) => <ConsultationCard key={item.id} item={item} role={role} busy={busy} act={act} />)}
          </> : <>
            <form onSubmit={(event) => { event.preventDefault(); const element = event.currentTarget; const form = new FormData(element); void act("listings", { crop: String(form.get("crop")).trim(), quantity: Number(form.get("quantity")), price: Number(form.get("price")), availableFrom: String(form.get("availableFrom") || "") || null }).then((ok) => { if (ok) element.reset(); }); }} className="grid gap-2 rounded-[22px] bg-white p-4 shadow-soft">
              <p className="flex items-center gap-2 font-display font-extrabold"><Store className="h-4.5 w-4.5 text-[#9a6608]" />Offer a harvest</p>
              <input name="crop" required maxLength={60} aria-label="Crop" placeholder="Crop" className={field} />
              <div className="grid grid-cols-2 gap-2"><input name="quantity" type="number" required min="0.01" step="0.01" aria-label="Quantity in quintals" placeholder="Quintals" className={field} /><input name="price" type="number" required min="1" step="1" aria-label="Price per quintal" placeholder="₹ per quintal" className={field} /></div>
              <label className="grid gap-1 text-[13px] font-bold">Harvest ready from (optional)<input name="availableFrom" type="date" min={new Date().toISOString().slice(0, 10)} className={field} /></label>
              <Pressable type="submit" disabled={busy}>Publish offer</Pressable>
            </form>
            {listings.length === 0 ? <EmptyState icon={Store} title="No offers yet" detail="Factories see offers you publish here." /> : listings.map((item) => <ListingCard key={item.id} item={item} role={role} userId={user.id} busy={busy} act={act} />)}
          </>}
        </>}
      </>}
      {notice && <p role="status" className="rounded-2xl bg-wash p-3 text-sm text-leaf-dark">{notice}</p>}
    </div>
  </section>;
}
