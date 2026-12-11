import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Card, ScreenHeader } from "@/components/ui";
import { api } from "@/services/shared";
import type { Listing } from "@/services/shared";

export default function OrderTracking() {
  const { id } = useParams();
  const [listing, setListing] = useState<Listing | null>(null);
  const [message, setMessage] = useState("Loading offer…");
  useEffect(() => {
    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) { queueMicrotask(() => setMessage("No saved offer has this link.")); return; }
    let active = true;
    const refresh = () => void api<{ listing: Listing }>(`listing/${id}`).then(({ listing }) => { if (active) { setListing(listing); setMessage(""); } }).catch((error) => { if (active) setMessage(error instanceof Error ? error.message : "Could not load offer."); });
    refresh();
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") refresh(); }, 30_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [id]);
  return <div className="min-h-dvh"><ScreenHeader title="Harvest offer" subtitle="Saved order status" /><div className="px-5 pb-32">
    {message && <p role="status" className="rounded-2xl bg-wash p-4 text-sm text-canopy">{message}</p>}
    {listing && <Card className="text-canopy"><h2 className="font-display text-xl font-extrabold">{listing.crop}</h2><p className="mt-2 text-sm">{listing.quantity} quintals · ₹{listing.price}/quintal</p><p className="mt-3 font-bold text-leaf">{listing.status === "available" ? "Available for a factory order" : listing.status === "ordered" ? "Ordered by a factory" : "Marked completed by the factory"}</p><p className="mt-3 text-sm text-muted">Payment and delivery tracking are not connected.</p></Card>}
    <Link to="/workspace" className="mt-4 inline-block font-bold text-leaf underline">My requests and offers</Link>
  </div></div>;
}
