import { useEffect, useState } from "react";
import { api } from "@/services/shared";
import type { Account } from "@/services/shared";

export function useAccount() {
  const [user, setUser] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const refresh = () => {
      void api<{ user: Account | null }>("me").then(({ user }) => {
        if (active) { setUser(user); setError(""); setLoading(false); }
      }).catch(() => { if (active) { setError("Could not load your account."); setLoading(false); } });
    };
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("smart-farmer-auth", refresh);
    return () => { active = false; window.removeEventListener("focus", refresh); window.removeEventListener("smart-farmer-auth", refresh); };
  }, []);
  return { user, loading, error };
}
