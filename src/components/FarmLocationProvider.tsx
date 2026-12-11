import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { LOCATION_KEY, LocationContext, savedLocation } from "@/hooks/useFarmLocation";
import { isCoordinateLabel, nameForPosition } from "@/services/location";
import type { FarmLocation } from "@/services/location";

export function FarmLocationProvider({ children }: { children: ReactNode }) {
  const [location, setStoredLocation] = useState<FarmLocation | null>(savedLocation);
  useEffect(() => {
    const refresh = (event: StorageEvent) => { if (event.key === LOCATION_KEY) setStoredLocation(savedLocation()); };
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  // A current location saved before place names were looked up shows raw coordinates; name it once.
  const unnamed = location && isCoordinateLabel(location.label) ? location : null;
  useEffect(() => {
    if (!unnamed) return;
    const controller = new AbortController();
    void nameForPosition(unnamed.lat, unnamed.lon, controller.signal).then((label) => {
      if (label) setLocation({ ...unnamed, label });
    }).catch(() => { /* Keep the coordinates if the lookup is unavailable. */ });
    return () => controller.abort();
  }, [unnamed]);
  function setLocation(value: FarmLocation | null) {
    setStoredLocation(value);
    try {
      if (value) localStorage.setItem(LOCATION_KEY, JSON.stringify(value));
      else localStorage.removeItem(LOCATION_KEY);
    } catch { /* Browser storage may be unavailable. */ }
  }
  return <LocationContext.Provider value={{ location, setLocation }}>{children}</LocationContext.Provider>;
}
