import { createContext, useContext } from "react";
import type { FarmLocation } from "@/services/location";

export const LOCATION_KEY = "smart-farmer-weather-location";
export const LocationContext = createContext<{ location: FarmLocation | null; setLocation: (value: FarmLocation | null) => void } | null>(null);

export function savedLocation(): FarmLocation | null {
  try {
    const value = JSON.parse(localStorage.getItem(LOCATION_KEY) || "null");
    return value && Number.isFinite(value.lat) && Math.abs(value.lat) <= 90 &&
      Number.isFinite(value.lon) && Math.abs(value.lon) <= 180 && typeof value.label === "string" && value.label.length <= 120
      ? value : null;
  } catch { return null; }
}

export function useFarmLocation() {
  const context = useContext(LocationContext);
  if (!context) throw Error("FarmLocationProvider is missing");
  return context;
}
