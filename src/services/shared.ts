export type Role = "farmer" | "expert" | "factory" | "admin";
export type Account = { id: string; email: string; name: string; role: Role; farm?: { village: string; area: number; soil: string; crop: string; previousCrop: string; sownOn: string; irrigation?: string; soilPh?: number | null; soilTestDate?: string } | null };
export type Consultation = { id: string; farmer_id: string; crop: string; issue: string; photo: string | null; aiReview?: string | null; aiVerdict?: "supported" | "incorrect" | "insufficient" | null; reply: string | null; status: "open" | "answered" };
export type Listing = { id: string; farmer_id: string; crop: string; quantity: number; price: number; buyer_id: string | null; status: "available" | "ordered" | "completed" };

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
