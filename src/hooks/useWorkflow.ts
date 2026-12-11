import { useCallback, useEffect, useState } from "react";
import { api } from "@/services/shared";
import type { Account, Consultation, Listing } from "@/services/shared";

/** Account, shared records and a guarded action runner for the farm workflow. */
export function useWorkflow() {
  const [user, setUser] = useState<Account | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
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
    finally { setLoaded(true); }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void refresh());
    // Poll gently (mobile data) and only while the tab is visible; focus still refreshes at once.
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 30_000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [refresh]);

  // Status notes fade after a while so "Signed in." does not follow the user from page to page.
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const act = useCallback(async (path: string, data: object, success = "Saved. Other signed-in portals can see the update.") => {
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
  }, [busy, refresh]);

  return { user, setUser, loaded, consultations, listings, busy, notice, setNotice, act, refresh };
}
