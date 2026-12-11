export type Role = "farmer" | "expert" | "factory" | "admin";
export type Account = { id: string; email: string; name: string; role: Role; farm?: { village: string; area: number; soil: string; crop: string; previousCrop: string; sownOn: string; irrigation?: string; soilPh?: number | null; soilN?: number | null; soilP?: number | null; soilK?: number | null; soilTestDate?: string } | null; expertProfile?: ExpertProfile | null };
export type ExpertProfile = { specialization: string; district: string; languages: string; crops: string; bio: string };
export type Expert = { id: string; name: string; expertProfile: ExpertProfile };
export type LeafPrediction = { label: string; crop: string; condition: string; healthy: boolean; probability: number };
export type ModelCheck = { top: LeafPrediction[]; lowConfidence: boolean; model: string; trainedOn: string };
export type Consultation = { id: string; farmer_id: string; crop: string; issue: string; hasPhoto?: boolean; aiReview?: string | null; modelCheck?: ModelCheck | null; requested_expert_name?: string | null; aiVerdict?: "supported" | "incorrect" | "insufficient" | null; reply: string | null; status: "open" | "answered"; createdAt?: string; requested_expert_id?: string | null; expert_id?: string | null };
export type Listing = { id: string; farmer_id: string; crop: string; quantity: number; price: number; availableFrom?: string | null; location?: string | null; buyer_id: string | null; status: "available" | "ordered" | "completed"; createdAt?: string };

export async function api<T>(path: string, data?: object): Promise<T> {
  const response = await fetch(`/api/workflow/${path}`, {
    method: data === undefined ? "GET" : "POST",
    credentials: "same-origin",
    headers: data === undefined ? undefined : { "Content-Type": "application/json" },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Request failed. Please try again.");
  return result as T;
}
