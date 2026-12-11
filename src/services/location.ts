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
