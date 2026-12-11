import { getJson } from "@/lib/http";

export type FarmLocation = { lat: number; lon: number; label: string };

type Place = { id: number; name: string; admin1?: string; country: string; latitude: number; longitude: number };

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<(FarmLocation & { id: number })[]> {
  const name = query.trim();
  if (name.length < 2 || name.length > 80) return [];
  const params = new URLSearchParams({ name, count: "5", language: "en", format: "json" });
  const data = await getJson<{ results?: Place[] }>(`https://geocoding-api.open-meteo.com/v1/search?${params}`, { signal });
  return (data.results || []).filter((place) => Number.isFinite(place.latitude) && Number.isFinite(place.longitude))
    .map((place) => ({ id: place.id, lat: place.latitude, lon: place.longitude,
      label: [place.name, place.admin1, place.country].filter(Boolean).join(", ") }));
}

type ReverseResult = {
  city?: string; locality?: string; principalSubdivision?: string; countryName?: string;
  localityInfo?: { administrative?: { name?: string; adminLevel?: number }[] };
};

/**
 * Names the place at the device's own GPS position (village or town, district, state).
 * Uses BigDataCloud's free client-side reverse geocoding, which needs no key and is meant
 * for exactly this: a browser looking up its own current location.
 */
export async function nameForPosition(lat: number, lon: number, signal?: AbortSignal): Promise<string | null> {
  const params = new URLSearchParams({ latitude: lat.toFixed(5), longitude: lon.toFixed(5), localityLanguage: "en" });
  const data = await getJson<ReverseResult>(`https://api.bigdatacloud.net/data/reverse-geocode-client?${params}`, { signal, timeoutMs: 8000 });
  const admin = data.localityInfo?.administrative || [];
  const district = admin.find((item) => item.adminLevel === 5)?.name;
  const place = data.locality || data.city;
  const parts = [place, district, data.principalSubdivision || data.countryName]
    .map((part) => part?.trim())
    .filter((part, index, all): part is string => !!part && all.indexOf(part) === index);
  return parts.length ? parts.join(", ").slice(0, 120) : null;
}

/** Labels saved before place names were looked up look like "Current location (20.75, 78.60)". */
export const isCoordinateLabel = (label: string) => /^Current location \(-?\d/.test(label);
