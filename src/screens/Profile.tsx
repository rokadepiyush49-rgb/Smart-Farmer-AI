import { Link } from "react-router-dom";
import { MapPin, UserRound } from "lucide-react";
import { Card } from "@/components/ui";
import { useAccount } from "@/hooks/useAccount";

export default function Profile() {
  const { user, loading, error } = useAccount();
  return <div className="px-5 pt-6 pb-32 text-canopy">
    <h1 className="font-display text-[26px] font-extrabold">Profile</h1>
    {loading && <p className="mt-3 text-sm text-muted">Loading your account…</p>}
    {error && <p role="alert" className="mt-3 text-sm text-clay">{error}</p>}
    {!loading && !user && <Card className="mt-5"><p>Sign in to see your own profile and farm.</p><Link to="/workspace" className="mt-3 inline-block font-bold text-leaf underline">Sign in</Link></Card>}
    {user && <>
      <div className="mt-5 flex items-center gap-4 rounded-[28px] bg-canopy p-5 text-white"><span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/15"><UserRound /></span><div className="min-w-0"><p className="font-display text-xl font-extrabold">{user.name}</p><p className="break-all text-sm text-white/75">{user.email}</p><p className="mt-1 text-xs uppercase text-white/65">{user.role}</p></div></div>
      <Card className="mt-5"><h2 className="font-display text-lg font-extrabold">My farm</h2>{user.farm ? <><p className="mt-2 flex items-center gap-1 text-sm"><MapPin className="h-4 w-4" />{user.farm.village}</p><p className="mt-2 text-sm">{user.farm.crop} · {user.farm.area} acres · {user.farm.soil}</p></> : <p className="mt-2 text-sm text-muted">No farm details saved yet.</p>}<Link to="/farm" className="mt-3 inline-block font-bold text-leaf underline">{user.farm ? "Edit farm details" : "Add farm details"}</Link></Card>
      <div className="mt-5 grid gap-3"><Link to="/workspace" className="rounded-2xl bg-wash p-4 font-bold text-leaf">Requests, offers and account settings →</Link><Link to="/weather" className="rounded-2xl bg-wash p-4 font-bold text-leaf">Choose weather location →</Link></div>
    </>}
  </div>;
}
