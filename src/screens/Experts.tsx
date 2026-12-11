import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, UserRound } from "lucide-react";
import { Card, ScreenHeader } from "@/components/ui";
import { useAccount } from "@/hooks/useAccount";
import { api } from "@/services/shared";
import type { Expert } from "@/services/shared";

export default function Experts() {
  const { user, loading } = useAccount();
  const [experts, setExperts] = useState<Expert[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;
    void api<{ experts: Expert[] }>("experts").then(({ experts }) => { if (active) setExperts(experts); }).catch((failure) => { if (active) setError(failure instanceof Error ? failure.message : "Could not load experts."); });
    return () => { active = false; };
  }, [user]);

  const needle = query.trim().toLowerCase();
  const shown = (experts || []).filter((expert) => !needle || [expert.name, ...Object.values(expert.expertProfile)].join(" ").toLowerCase().includes(needle));

  return <div className="min-h-dvh text-canopy">
    <ScreenHeader title="Agricultural experts" subtitle="Experts registered on Smart Farmer AI" />
    <div className="px-5 pb-32">
      {loading ? <p className="mt-4 text-sm text-muted">Loading…</p> : !user ? <Card className="mt-4"><p className="text-sm">Sign in to see the expert directory.</p><Link to="/workspace" className="mt-3 inline-block font-bold text-leaf underline">Sign in</Link></Card> : <>
        <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search experts" placeholder="Search by crop, district, language…" className="mt-4 w-full rounded-2xl bg-surface p-4" />
        {error && <p role="alert" className="mt-3 text-sm text-clay">{error}</p>}
        {experts && experts.length === 0 && <Card className="mt-4"><p className="text-sm">No experts have joined the directory yet. Expert accounts can add a profile from their portal. You can still send a request to all experts.</p><Link to="/scan" className="mt-3 inline-block font-bold text-leaf underline">Request a review</Link></Card>}
        <div className="mt-4 grid gap-3">{shown.map((expert) => <Card key={expert.id}>
          <div className="flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-wash text-leaf"><UserRound className="h-5 w-5" /></span><div className="min-w-0">
            <p className="font-display text-lg font-extrabold">{expert.name}</p>
            <p className="text-sm font-bold">{expert.expertProfile.specialization}</p>
            <p className="mt-1 flex items-center gap-1 text-xs text-muted"><MapPin className="h-3 w-3" />{expert.expertProfile.district}{expert.expertProfile.languages ? ` · ${expert.expertProfile.languages}` : ""}</p>
            {expert.expertProfile.crops && <p className="mt-1 text-xs">Crops: {expert.expertProfile.crops}</p>}
            {expert.expertProfile.bio && <p className="mt-2 text-sm">{expert.expertProfile.bio}</p>}
            <Link to={`/scan?expert=${encodeURIComponent(expert.id)}`} className="mt-3 inline-block text-sm font-bold text-leaf underline">Ask {expert.name}</Link>
          </div></div>
        </Card>)}</div>
        <p className="mt-4 text-xs text-muted">Profiles are written by the experts themselves. Smart Farmer AI has not verified their qualifications.</p>
      </>}
    </div>
  </div>;
}
