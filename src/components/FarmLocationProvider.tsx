import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { LOCATION_KEY, LocationContext, savedLocation } from "@/hooks/useFarmLocation";
import type { FarmLocation } from "@/services/location";

export function FarmLocationProvider({ children }: { children: ReactNode }) {
  const [location, setStoredLocation] = useState<FarmLocation | null>(savedLocation);
  useEffect(() => {
    const refresh = (event: StorageEvent) => { if (event.key === LOCATION_KEY) setStoredLocation(savedLocation()); };
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  function setLocation(value: FarmLocation | null) {
    setStoredLocation(value);
    try {
      if (value) localStorage.setItem(LOCATION_KEY, JSON.stringify(value));
      else localStorage.removeItem(LOCATION_KEY);
    } catch { /* Browser storage may be unavailable. */ }
  }
  return <LocationContext.Provider value={{ location, setLocation }}>{children}</LocationContext.Provider>;
}
