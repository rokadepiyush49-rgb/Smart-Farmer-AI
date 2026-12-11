import { useState } from "react";
import { CheckCircle2, ClipboardList, Factory, Image, Inbox, LayoutDashboard, Package, ShieldCheck, Stethoscope, Store, Truck, UserCog, UserRound } from "lucide-react";
import { DashboardLayout, DonutChart, Panel, StatCard, Table } from "./DashboardLayout";
import type { NavItem } from "./DashboardLayout";
import { useWorkflow } from "@/hooks/useWorkflow";
import { Pressable } from "@/motion/Pressable";
import { AccountBar, AuthCard, ConsultationCard, CropBadge, EmptyState, ListingCard, PasswordForm, StatusPill } from "@/components/WorkflowCards";
import { field, timeAgo } from "@/lib/workflowUi";
import { greetingKey } from "@/lib/crops";
import { cn } from "@/lib/cn";
import type { Account, Consultation, Listing } from "@/services/shared";

type PortalRole = "expert" | "factory" | "admin";
type View = "overview" | "requests" | "offers" | "profile" | "account";

const titles: Record<PortalRole, string> = { expert: "Expert console", factory: "Factory console", admin: "Admin console" };
const hues: Record<PortalRole, string> = { expert: "#1B7A45", factory: "#9a6608", admin: "#0f3d2e" };
const greetings = { "greet.morning": "Good morning", "greet.afternoon": "Good afternoon", "greet.evening": "Good evening" } as const;
const palette = ["#1B7A45", "#F5A524", "#3B93E0", "#8A6A4F", "#E5484D", "#34C77B"];

/** Expert, factory and admin consoles. Every number shown is counted from the shared MongoDB records. */
export default function Portal({ role }: { role: PortalRole }) {
  const workflow = useWorkflow();
  const { user, setUser, loaded, consultations, listings, busy, notice, setNotice, act } = workflow;
  const [view, setView] = useState<View>("overview");
  const [changingPassword, setChangingPassword] = useState(false);
  const signedIn = !!user && user.role === role;
  const open = consultations.filter((item) => item.status === "open").length;
  const available = listings.filter((item) => item.status === "available").length;

  const nav: NavItem[] = !signedIn ? [] : [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    ...(role !== "factory" ? [{ key: "requests", label: "Consultation requests", icon: Inbox, badge: open || undefined }] : []),
    ...(role !== "expert" ? [{ key: "offers", label: "Harvest offers", icon: Store, badge: available || undefined }] : []),
    ...(role === "expert" ? [{ key: "profile", label: "Directory profile", icon: UserCog }] : []),
    { key: "account", label: "Account", icon: UserRound },
  ];

  return <DashboardLayout brand="Smart Farmer AI" role={titles[role]} nav={nav} active={signedIn ? view : "signin"} onNavigate={(key) => setView(key as View)}
    user={{ name: user?.name || titles[role].split(" ")[0], sub: user ? user.email : "Not signed in", hue: hues[role] }}>
    {!loaded ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((index) => <div key={index} className="h-32 animate-pulse rounded-[22px] bg-white/70" />)}</div>
      : !user ? <SignIn role={role} busy={busy} act={act} />
      : user.role !== role ? <div className="mx-auto max-w-lg"><div className="rounded-[24px] bg-white p-6 shadow-soft"><h1 className="font-display text-[22px] font-extrabold text-canopy">Wrong account for this console</h1><p className="mt-2 text-sm text-muted">You are signed in as {user.name}, which has the {user.role} role. Sign in with {/^[aeiou]/.test(role) ? "an" : "a"} {role} account to use the {titles[role].toLowerCase()}.</p><Pressable className="mt-5" onClick={() => void act("logout", {}, "Signed out.").then(() => setUser(null))}>Switch account</Pressable></div></div>
      : <div className="grid min-w-0 gap-6 [&>*]:min-w-0">
        {view === "overview" && <Overview role={role} user={user} consultations={consultations} listings={listings} go={setView} />}
        {view === "requests" && <RequestList role={role} consultations={consultations} busy={busy} act={act} />}
        {view === "offers" && <OfferList role={role} user={user} listings={listings} busy={busy} act={act} />}
        {view === "profile" && <ExpertProfileForm user={user} busy={busy} act={act} />}
        {view === "account" && <div className="grid max-w-xl gap-4">
          <h1 className="font-display text-[26px] font-extrabold text-canopy">Account</h1>
          <AccountBar name={user.name} role={user.role} mismatch={false} onPassword={() => setChangingPassword(!changingPassword)} onSignOut={() => void act("logout", {}, "Signed out.").then(() => setUser(null))} />
          {changingPassword && <PasswordForm busy={busy} act={act} onMismatch={() => setNotice("Passwords do not match.")} onDone={() => { setUser(null); setChangingPassword(false); }} />}
        </div>}
      </div>}
    {notice && <p role="status" className="mt-6 max-w-xl rounded-2xl bg-white p-3 text-sm text-canopy shadow-soft">{notice}</p>}
  </DashboardLayout>;
}

function SignIn({ role, busy, act }: { role: PortalRole; busy: boolean; act: Parameters<typeof AuthCard>[0]["act"] }) {
  const Icon = role === "expert" ? Stethoscope : role === "factory" ? Factory : ShieldCheck;
  const points = { expert: ["See farmers' leaf photos and the model's first check", "Reply with advice the farmer sees at once", "Appear in the farmer app's expert directory"], factory: ["Browse harvest offers from farmers", "Place orders and mark them completed", "Plan ahead with upcoming harvest dates"], admin: ["See every consultation and harvest offer", "Watch requests move from open to answered", "Follow orders from placed to completed"] }[role];
  return <div className="mx-auto grid max-w-5xl items-center gap-6 lg:grid-cols-2">
    <div className="overflow-hidden rounded-[28px] bg-gradient-to-br from-canopy to-[#175943] p-7 text-white shadow-soft">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/12"><Icon className="h-7 w-7" /></span>
      <h1 className="mt-5 font-display text-[30px] font-extrabold leading-tight">{titles[role]}</h1>
      <p className="mt-2 text-white/75">Empowering farmers from seed to market.</p>
      <ul className="mt-6 grid gap-3">{points.map((point) => <li key={point} className="flex items-start gap-2.5 text-[14px] text-white/85"><CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-sprout" />{point}</li>)}</ul>
    </div>
    <AuthCard role={role} busy={busy} act={act} />
  </div>;
}

function Overview({ role, user, consultations, listings, go }: { role: PortalRole; user: Account; consultations: Consultation[]; listings: Listing[]; go: (view: View) => void }) {
  const open = consultations.filter((item) => item.status === "open");
  const answered = consultations.filter((item) => item.status === "answered");
  const available = listings.filter((item) => item.status === "available");
  const mine = listings.filter((item) => item.buyer_id === user.id);
  const stats = role === "expert" ? [
    { icon: Inbox, label: "Open requests", value: open.length, tone: "sun" as const },
    { icon: CheckCircle2, label: "Answered by you", value: consultations.filter((item) => item.expert_id === user.id).length, tone: "leaf" as const },
    { icon: UserRound, label: "Addressed to you", value: consultations.filter((item) => item.requested_expert_id === user.id).length, tone: "sky" as const },
    { icon: Image, label: "Requests with a photo", value: consultations.filter((item) => item.hasPhoto).length, tone: "clay" as const },
  ] : role === "factory" ? [
    { icon: Store, label: "Offers available", value: available.length, tone: "leaf" as const },
    { icon: Package, label: "Quintals available", value: Math.round(available.reduce((sum, item) => sum + item.quantity, 0) * 100) / 100, tone: "sun" as const },
    { icon: Truck, label: "Your open orders", value: mine.filter((item) => item.status === "ordered").length, tone: "sky" as const },
    { icon: CheckCircle2, label: "Your completed orders", value: mine.filter((item) => item.status === "completed").length, tone: "clay" as const },
  ] : [
    { icon: Inbox, label: "Open requests", value: open.length, tone: "sun" as const },
    { icon: CheckCircle2, label: "Answered requests", value: answered.length, tone: "leaf" as const },
    { icon: Store, label: "Offers available", value: available.length, tone: "sky" as const },
    { icon: Truck, label: "Orders in progress", value: listings.filter((item) => item.status === "ordered").length, tone: "clay" as const },
  ];
  const byCrop = (role === "factory" ? listings : consultations).reduce<Record<string, number>>((counts, item) => { const crop = item.crop.trim() || "Other"; counts[crop] = (counts[crop] || 0) + 1; return counts; }, {});
  const ranked = Object.entries(byCrop).sort((a, b) => b[1] - a[1]);
  const segments = [...ranked.slice(0, 5), ...(ranked.length > 5 ? [["Other crops", ranked.slice(5).reduce((sum, [, count]) => sum + count, 0)] as [string, number]] : [])].map(([label, value], index) => ({ label, value, color: palette[index % palette.length] }));
  const summary = role === "expert" ? `${open.length} ${open.length === 1 ? "farmer is" : "farmers are"} waiting for advice.` : role === "factory" ? `${available.length} harvest ${available.length === 1 ? "offer is" : "offers are"} open for orders.` : `${consultations.length} consultations and ${listings.length} harvest offers on record.`;

  return <>
    <div><h1 className="font-display text-[28px] font-extrabold leading-tight text-canopy">{greetings[greetingKey()]}, {user.name}</h1><p className="mt-1 text-muted">{summary}</p></div>
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{stats.map((stat, index) => <StatCard key={stat.label} index={index} icon={stat.icon} label={stat.label} value={String(stat.value)} tone={stat.tone} />)}</div>
    <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr] [&>*]:min-w-0">
      {role === "factory" ? <Panel title="Latest harvest offers" action={<button type="button" onClick={() => go("offers")} className="rounded-full bg-wash px-3.5 py-2 text-[13px] font-bold text-leaf-dark">View all</button>}>
        {listings.length === 0 ? <EmptyState icon={Store} title="No harvest offers yet" detail="Offers appear here as soon as farmers publish them." /> : <Table columns={["Crop", "Quantity", "Price", "Ready", "Status"]} rows={listings.slice(0, 6).map((item) => [<CropCell key="c" crop={item.crop} sub={item.location || ""} />, `${item.quantity} q`, `₹${item.price.toLocaleString("en-IN")}`, item.availableFrom || "Now", <StatusPill key="s" status={item.status} />])} />}
      </Panel> : <Panel title="Latest consultation requests" action={<button type="button" onClick={() => go("requests")} className="rounded-full bg-wash px-3.5 py-2 text-[13px] font-bold text-leaf-dark">View all</button>}>
        {consultations.length === 0 ? <EmptyState icon={ClipboardList} title="No consultation requests yet" detail="Requests appear here as soon as farmers send them." /> : <Table columns={["Crop", "Issue", "Leaf model", "Received", "Status"]} rows={consultations.slice(0, 6).map((item) => [<CropCell key="c" crop={item.crop} sub={item.requested_expert_name ? `For ${item.requested_expert_name}` : ""} />, <span key="i" className="line-clamp-2 max-w-[260px]">{item.issue}</span>, item.modelCheck ? `${item.modelCheck.top[0].condition} · ${Math.round(item.modelCheck.top[0].probability * 100)}%` : "—", timeAgo(item.createdAt) || "—", <StatusPill key="s" status={item.status} />])} />}
      </Panel>}
      <Panel title={role === "factory" ? "Offers by crop" : "Requests by crop"}>
        {segments.length === 0 ? <EmptyState icon={LayoutDashboard} title="Nothing to chart yet" /> : <DonutChart segments={segments} />}
      </Panel>
    </div>
    {role === "admin" && <Panel title="Latest harvest offers" action={<button type="button" onClick={() => go("offers")} className="rounded-full bg-wash px-3.5 py-2 text-[13px] font-bold text-leaf-dark">View all</button>}>
      {listings.length === 0 ? <EmptyState icon={Store} title="No harvest offers yet" /> : <Table columns={["Crop", "Quantity", "Price", "Ready", "Status"]} rows={listings.slice(0, 6).map((item) => [<CropCell key="c" crop={item.crop} sub={item.location || ""} />, `${item.quantity} q`, `₹${item.price.toLocaleString("en-IN")}`, item.availableFrom || "Now", <StatusPill key="s" status={item.status} />])} />}
    </Panel>}
  </>;
}

function CropCell({ crop, sub }: { crop: string; sub: string }) {
  return <span className="flex items-center gap-2.5"><CropBadge crop={crop} className="h-9 w-9 rounded-xl" /><span className="min-w-0"><span className="block font-bold">{crop}</span>{sub && <span className="block max-w-[180px] truncate text-[12px] text-muted">{sub}</span>}</span></span>;
}

function Filters<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (value: T) => void }) {
  return <div className="flex flex-wrap gap-2">{options.map(([key, label]) => <button key={key} type="button" onClick={() => onChange(key)} className={cn("rounded-full px-4 py-2 text-[13px] font-bold transition-colors", value === key ? "bg-leaf text-white" : "bg-white text-muted shadow-soft hover:text-canopy")}>{label}</button>)}</div>;
}

function RequestList({ role, consultations, busy, act }: { role: PortalRole; consultations: Consultation[]; busy: boolean; act: Parameters<typeof ConsultationCard>[0]["act"] }) {
  const [filter, setFilter] = useState<"open" | "answered" | "all">("open");
  const shown = consultations.filter((item) => filter === "all" || item.status === filter);
  return <>
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="font-display text-[26px] font-extrabold text-canopy">Consultation requests</h1><p className="mt-1 text-sm text-muted">{role === "expert" ? "Reply to open requests. The farmer sees your advice at once." : "Every request across the platform."}</p></div>
      <Filters value={filter} onChange={setFilter} options={[["open", `Open (${consultations.filter((item) => item.status === "open").length})`], ["answered", `Answered (${consultations.filter((item) => item.status === "answered").length})`], ["all", `All (${consultations.length})`]]} /></div>
    {shown.length === 0 ? <EmptyState icon={Inbox} title={filter === "open" ? "No open requests" : "Nothing here yet"} detail={filter === "open" ? "You're all caught up." : undefined} /> : <div className="grid items-start gap-4 xl:grid-cols-2">{shown.map((item) => <ConsultationCard key={item.id} item={item} role={role} busy={busy} act={act} />)}</div>}
  </>;
}

function OfferList({ role, user, listings, busy, act }: { role: PortalRole; user: Account; listings: Listing[]; busy: boolean; act: Parameters<typeof ListingCard>[0]["act"] }) {
  const [filter, setFilter] = useState<"available" | "ordered" | "completed" | "all">("available");
  const shown = listings.filter((item) => filter === "all" || item.status === filter);
  return <>
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="font-display text-[26px] font-extrabold text-canopy">Harvest offers</h1><p className="mt-1 text-sm text-muted">{role === "factory" ? "Order directly from farmers. Prices are set by the farmer." : "Every harvest offer and order."}</p></div>
      <Filters value={filter} onChange={setFilter} options={(["available", "ordered", "completed", "all"] as const).map((key) => [key, `${key[0].toUpperCase()}${key.slice(1)} (${key === "all" ? listings.length : listings.filter((item) => item.status === key).length})`])} /></div>
    {shown.length === 0 ? <EmptyState icon={Store} title="No offers here" detail="Offers appear when farmers publish them in the farmer app." /> : <div className="grid items-start gap-4 md:grid-cols-2 2xl:grid-cols-3">{shown.map((item) => <ListingCard key={item.id} item={item} role={role} userId={user.id} busy={busy} act={act} />)}</div>}
  </>;
}

function ExpertProfileForm({ user, busy, act }: { user: Account; busy: boolean; act: Parameters<typeof ListingCard>[0]["act"] }) {
  const fields = [["specialization", "Specialization", "e.g. plant pathology", true], ["district", "District and state", "e.g. Wardha, Maharashtra", true], ["languages", "Languages", "e.g. Marathi, Hindi, English", false], ["crops", "Crops you advise on", "e.g. cotton, soybean, wheat", false]] as const;
  return <div className="grid max-w-2xl gap-4">
    <div><h1 className="font-display text-[26px] font-extrabold text-canopy">Directory profile</h1><p className="mt-1 text-sm text-muted">Farmers see your name and these details in the expert directory and can address requests to you. Your email is not shown.</p></div>
    <form key={user.expertProfile ? "saved" : "new"} onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); void act("expert-profile", Object.fromEntries(["specialization", "district", "languages", "crops", "bio"].map((key) => [key, String(form.get(key) || "").trim()])), "Directory profile saved."); }} className="grid gap-4 rounded-[24px] bg-white p-6 shadow-soft">
      <div className="grid gap-4 sm:grid-cols-2">{fields.map(([name, label, hint, required]) => <label key={name} className="grid gap-1.5 text-[13px] font-bold text-canopy">{label}<input name={name} required={required} maxLength={{ specialization: 100, district: 80, languages: 80, crops: 200 }[name]} defaultValue={user.expertProfile?.[name]} placeholder={hint} className={field} /></label>)}</div>
      <label className="grid gap-1.5 text-[13px] font-bold text-canopy">Short introduction and qualifications<textarea name="bio" maxLength={500} rows={4} defaultValue={user.expertProfile?.bio} className={field} /></label>
      <Pressable type="submit" disabled={busy} className="justify-self-start">{user.expertProfile ? "Update profile" : "Join the directory"}</Pressable>
    </form>
  </div>;
}
