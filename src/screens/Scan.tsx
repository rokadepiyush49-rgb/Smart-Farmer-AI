import { useState } from "react";
import { Link } from "react-router-dom";
import { Camera } from "lucide-react";
import { Card, ScreenHeader } from "@/components/ui";
import { Pressable } from "@/motion/Pressable";
import { api } from "@/services/shared";

export default function Scan() {
  const [photo, setPhoto] = useState<File | null>(null);
  const [status, setStatus] = useState("");
  const [review, setReview] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!photo) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const crop = String(form.get("crop") || "").trim();
    const issue = String(form.get("issue") || "").trim();
    if (!crop || !issue) return;
    if (!photo.type.startsWith("image/") || photo.size > 750_000) {
      setStatus("Choose an image smaller than 750 KB.");
      return;
    }
    try {
      const image = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(photo);
      });
      const result = await api<{ aiReview: string | null }>("consultations", { crop, issue, photo: image, aiConsent: form.get("aiConsent") === "on" });
      formElement.reset();
      setPhoto(null);
      setReview(result.aiReview || "");
      setStatus(result.aiReview ? "AI observations saved with your expert request." : form.get("aiConsent") === "on" ? "Expert request saved. AI observations were unavailable; the expert can still review your photo." : "Review request sent to the expert portal.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save the request. Please try again.");
    }
  }

  return (
    <div className="min-h-dvh">
      <ScreenHeader title="Check your crop" subtitle="Request an expert review" />
      <div className="px-5 pb-32">
        <Card className="mt-3 bg-gradient-to-b from-wash to-cream text-center">
          <Camera className="mx-auto h-16 w-16 text-leaf" />
          <h2 className="mt-4 font-display text-xl font-extrabold text-canopy">Show an expert the affected leaf</h2>
          <p className="mt-2 text-sm text-muted">Take a clear photo in daylight and describe what you see.</p>
        </Card>
        <form onSubmit={submit} className="mt-5 grid gap-3">
          <label className="grid gap-1 text-sm font-bold text-canopy">Crop
            <input name="crop" required maxLength={60} className="rounded-2xl bg-surface p-4" />
          </label>
          <label className="grid gap-1 text-sm font-bold text-canopy">Leaf photo
            <input type="file" accept="image/*" capture="environment" required onChange={(event) => setPhoto(event.target.files?.[0] || null)} className="rounded-2xl bg-surface p-4 text-sm" />
          </label>
          <label className="grid gap-1 text-sm font-bold text-canopy">What do you see?
            <textarea name="issue" required maxLength={500} className="min-h-28 rounded-2xl bg-surface p-4" />
          </label>
          <label className="flex items-start gap-2 text-sm text-canopy"><input name="aiConsent" type="checkbox" className="mt-1" /><span>Also send this photo and description to Gemini for AI observations. The expert and admin can see the result.</span></label>
          <Pressable type="submit" size="xl" block>Request review</Pressable>
        </form>
        {status && <p role="status" className="mt-4 rounded-2xl bg-wash p-4 text-sm text-canopy">{status}</p>}
        {review && <Card className="mt-4"><h3 className="font-bold text-canopy">AI photo observations</h3><p className="mt-2 whitespace-pre-line text-sm text-canopy">{review}</p><p className="mt-2 text-xs text-muted">This is not a disease diagnosis. Ask the expert before treatment.</p></Card>}
        <p className="mt-4 text-xs text-muted">Photos are saved for signed-in experts. AI analysis happens only if you check the box, and may be unavailable.</p>
        <Link to="/workspace" className="mt-4 block font-bold text-leaf underline">View requests and replies</Link>
      </div>
    </div>
  );
}
