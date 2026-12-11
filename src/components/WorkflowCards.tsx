import { useState } from "react";
import { Link } from "react-router-dom";
import { Bot, CalendarDays, Leaf, LogIn, MapPin, MessageSquareReply, Package, Sparkles, UserRound } from "lucide-react";
import { Pressable } from "@/motion/Pressable";
import { CropGlyph } from "@/components/CropGlyph";
import { cropIdFor } from "@/lib/crops";
import { cn } from "@/lib/cn";
import type { Consultation, Listing, Role } from "@/services/shared";
import { field, timeAgo } from "@/lib/workflowUi";

type Act = (path: string, data: object, success?: string) => Promise<boolean>;

export function StatusPill({ status }: { status: Consultation["status"] | Listing["status"] }) {
  const tone = { open: "bg-sun-wash text-[#9a6608]", answered: "bg-wash text-leaf-dark", available: "bg-wash text-leaf-dark", ordered: "bg-sky-wash text-[#1d6cb0]", completed: "bg-cream text-muted" }[status];
  return <span className={cn("inline-flex shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold capitalize", tone)}>{status}</span>;
}

export function CropBadge({ crop, className }: { crop: string; className?: string }) {
  const id = cropIdFor(crop);
  return <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-wash", className)}>{id ? <CropGlyph crop={id} className="h-6 w-6" /> : <Leaf className="h-5 w-5 text-leaf" />}</span>;
}

export function EmptyState({ icon: Icon, title, detail }: { icon: typeof Leaf; title: string; detail?: string }) {
  return <div className="rounded-[22px] border-2 border-dashed border-hair bg-white/60 px-5 py-8 text-center">
    <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-wash text-leaf"><Icon className="h-6 w-6" /></span>
    <p className="mt-3 font-display font-extrabold text-canopy">{title}</p>
    {detail && <p className="mt-1 text-sm text-muted">{detail}</p>}
  </div>;
}

/** Sign-in card. Only the farmer app offers sign-up; other accounts come from the project team. */
export function AuthCard({ role, busy, act }: { role: Role; busy: boolean; act: Act }) {
  const [signup, setSignup] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const name = String(form.get("name") || "").trim();
    if (signup) { if (await act("register", { email, password, name }, "Farmer account created. Sign in now.")) setSignup(false); }
    else await act("login", { email, password }, "Signed in.");
  }
  const label = role[0].toUpperCase() + role.slice(1);
  return <div className="rounded-[24px] bg-white p-6 shadow-soft">
    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-wash text-leaf"><LogIn className="h-6 w-6" /></span>
    <h3 className="mt-4 font-display text-[22px] font-extrabold text-canopy">{signup ? "Create a farmer account" : role === "farmer" ? "Welcome back" : `${label} sign in`}</h3>
    <p className="mt-1 text-sm text-muted">{signup ? "Use at least 10 characters for your password." : role === "farmer" ? "Sign in to send requests and offer your harvest." : `Use the ${role} account the project team gave you.`}</p>
    <form onSubmit={(event) => void submit(event)} className="mt-5 grid gap-3">
      {signup && <input name="name" required maxLength={80} autoComplete="name" aria-label="Your name" placeholder="Your name" className={field} />}
      <input name="email" type="email" required autoComplete="email" aria-label="Email" placeholder="Email" className={field} />
      <input name="password" type="password" required minLength={signup ? 10 : 1} autoComplete={signup ? "new-password" : "current-password"} aria-label="Password" placeholder="Password" className={field} />
      <Pressable type="submit" size="lg" block disabled={busy}>{busy ? "Please wait…" : signup ? "Create farmer account" : "Sign in"}</Pressable>
    </form>
    {role === "farmer" ? <button type="button" onClick={() => setSignup(!signup)} className="mt-4 text-sm font-bold text-leaf">{signup ? "I already have an account" : "New here? Create a farmer account"}</button>
      : <p className="mt-4 text-xs text-muted">{label} accounts are created by the project team. Farmers can sign up in the farmer app.</p>}
  </div>;
}

export function ConsultationCard({ item, role, busy, act }: { item: Consultation; role: Role; busy: boolean; act: Act }) {
  return <article className="rounded-[22px] bg-white p-4 shadow-soft sm:p-5">
    <div className="flex items-start gap-3">
      <CropBadge crop={item.crop} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2"><p className="font-display text-[16px] font-extrabold text-canopy">{item.crop}</p><StatusPill status={item.status} /></div>
        <p className="mt-0.5 text-[12px] text-muted">{[timeAgo(item.createdAt), item.requested_expert_name && `For ${item.requested_expert_name}`].filter(Boolean).join(" · ")}</p>
      </div>
    </div>
    <p className="mt-3 whitespace-pre-line break-words text-[14px] text-canopy">{item.issue}</p>
    {item.hasPhoto && <img src={`/api/workflow/photo/${item.id}`} loading="lazy" alt={`Submitted ${item.crop} leaf`} className="mt-3 max-h-64 w-full rounded-2xl bg-cream object-contain" />}
    {item.modelCheck && <div className="mt-3 rounded-2xl bg-sky-wash p-3 text-[13px] text-canopy">
      <p className="flex items-center gap-1.5 font-bold text-[#1d6cb0]"><Sparkles className="h-4 w-4" />Leaf model first check (unverified){item.modelCheck.lowConfidence ? ", low confidence" : ""}</p>
      <ul className="mt-2 grid gap-1">{item.modelCheck.top.map((guess) => <li key={guess.label} className="flex items-center gap-2"><span className="min-w-0 flex-1 truncate">{guess.crop}: {guess.condition}</span><span className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-white"><span className="block h-full rounded-full bg-sky" style={{ width: `${Math.round(guess.probability * 100)}%` }} /></span><span className="w-9 shrink-0 text-right font-bold">{Math.round(guess.probability * 100)}%</span></li>)}</ul>
    </div>}
    {item.aiReview && <div className="mt-3 rounded-2xl bg-sky-wash p-3 text-[13px] text-canopy"><p className="flex items-center gap-1.5 font-bold text-[#1d6cb0]"><Bot className="h-4 w-4" />AI photo observations (unverified)</p><p className="mt-1 whitespace-pre-line">{item.aiReview}</p></div>}
    {item.aiVerdict && <p className="mt-2 text-[13px] font-bold text-canopy">Expert marked AI observations: {item.aiVerdict}</p>}
    {item.reply && <div className="mt-3 rounded-2xl bg-wash p-3 text-[14px] text-canopy"><p className="flex items-center gap-1.5 text-[13px] font-bold text-leaf-dark"><MessageSquareReply className="h-4 w-4" />Expert reply</p><p className="mt-1 whitespace-pre-line">{item.reply}</p></div>}
    {role === "expert" && item.status === "open" && <form onSubmit={(event) => { event.preventDefault(); const element = event.currentTarget; const form = new FormData(element); const reply = String(form.get("reply")).trim(); void act("reply", { id: item.id, reply, aiVerdict: item.aiReview ? form.get("aiVerdict") : null }).then((ok) => { if (ok) element.reset(); }); }} className="mt-4 grid gap-2 border-t border-hair pt-4">
      {item.aiReview && <label className="grid gap-1 text-sm font-bold text-canopy">Review AI observations<select name="aiVerdict" required className={field}><option value="">Choose assessment</option><option value="supported">Consistent with this photo</option><option value="incorrect">Incorrect or misleading</option><option value="insufficient">Not enough evidence</option></select></label>}
      <textarea name="reply" required maxLength={1000} rows={3} aria-label="Your advice" placeholder="Your advice to the farmer" className={field} />
      <Pressable type="submit" disabled={busy} className="justify-self-start">Send reply</Pressable>
    </form>}
  </article>;
}

export function ListingCard({ item, role, userId, busy, act }: { item: Listing; role: Role; userId: string; busy: boolean; act: Act }) {
  return <article className="rounded-[22px] bg-white p-4 shadow-soft sm:p-5">
    <div className="flex items-start gap-3">
      <CropBadge crop={item.crop} className="bg-sun-wash" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2"><p className="font-display text-[16px] font-extrabold text-canopy">{item.crop}</p><StatusPill status={item.status} /></div>
        <p className="mt-0.5 text-[12px] text-muted">{timeAgo(item.createdAt)}</p>
      </div>
      <div className="shrink-0 text-right"><p className="font-display text-[19px] font-extrabold leading-none text-leaf-dark">₹{item.price.toLocaleString("en-IN")}</p><p className="mt-1 text-[11px] text-muted">per quintal</p></div>
    </div>
    <div className="mt-3 grid grid-cols-3 gap-2 text-center">
      <Fact icon={Package} value={`${item.quantity} q`} label="Quantity" />
      <Fact icon={CalendarDays} value={item.availableFrom || "Now"} label="Ready" />
      <Fact icon={MapPin} value={item.location || "—"} label="Location" />
    </div>
    {role === "farmer" && <Link to={`/orders/${item.id}`} className="mt-3 inline-block text-sm font-bold text-leaf">View saved status →</Link>}
    {role === "factory" && (item.status === "available" || (item.status === "ordered" && item.buyer_id === userId)) && <Pressable size="sm" className="mt-3" disabled={busy} onClick={() => void act("order", { id: item.id, action: item.status === "available" ? "place" : "complete" })}>{item.status === "available" ? "Place order" : "Mark completed"}</Pressable>}
  </article>;
}

function Fact({ icon: Icon, value, label }: { icon: typeof Leaf; value: string; label: string }) {
  return <div className="min-w-0 rounded-2xl bg-cream px-2 py-2.5"><Icon className="mx-auto h-4 w-4 text-muted" /><p className="mt-1 truncate text-[13px] font-bold text-canopy" title={value}>{value}</p><p className="text-[11px] text-muted">{label}</p></div>;
}

export function AccountBar({ name, role, mismatch, onSignOut, onPassword }: { name: string; role: string; mismatch: boolean; onSignOut: () => void; onPassword: () => void }) {
  return <div className="flex flex-wrap items-center gap-3 rounded-[22px] bg-white p-3 pr-4 shadow-soft">
    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-canopy font-display font-extrabold text-white">{name.trim()[0]?.toUpperCase() || <UserRound className="h-5 w-5" />}</span>
    <div className="min-w-[9rem] flex-1"><p className="break-words font-bold leading-tight text-canopy">{name}</p><p className="text-[12px] text-muted">{role[0].toUpperCase() + role.slice(1)} account</p></div>
    <span className="ml-auto flex items-center gap-3"><button type="button" onClick={onPassword} className="text-[13px] font-bold text-muted hover:text-canopy">Password</button>
    <button type="button" onClick={onSignOut} className="rounded-full bg-wash px-3.5 py-2 text-[13px] font-bold text-leaf-dark hover:bg-wash-deep">{mismatch ? "Switch account" : "Sign out"}</button></span>
  </div>;
}

export function PasswordForm({ busy, act, onDone, onMismatch }: { busy: boolean; act: Act; onDone: () => void; onMismatch: () => void }) {
  return <form onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); const password = String(form.get("password")); if (password !== form.get("confirm")) { onMismatch(); return; } void act("password", { currentPassword: form.get("currentPassword"), password }, "Password changed. Sign in again.").then((ok) => { if (ok) onDone(); }); }} className="grid gap-2 rounded-[22px] bg-white p-4 shadow-soft">
    <p className="font-display font-extrabold text-canopy">Change password</p>
    <input name="currentPassword" type="password" required autoComplete="current-password" aria-label="Current password" placeholder="Current password" className={field} />
    <input name="password" type="password" required minLength={10} autoComplete="new-password" aria-label="New password" placeholder="New password (10+ characters)" className={field} />
    <input name="confirm" type="password" required minLength={10} autoComplete="new-password" aria-label="Confirm new password" placeholder="Confirm new password" className={field} />
    <Pressable type="submit" disabled={busy}>Save new password</Pressable>
  </form>;
}
