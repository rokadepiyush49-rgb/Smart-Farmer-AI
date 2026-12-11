import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Camera } from "lucide-react";
import { Card, ScreenHeader } from "@/components/ui";
import { Pressable } from "@/motion/Pressable";
import { api } from "@/services/shared";
import type { Expert, LeafPrediction } from "@/services/shared";
import { leafPixels } from "@/lib/leafPixels";
import { useLanguage } from "@/i18n/context";

type LeafCheck = { top: LeafPrediction[]; lowConfidence: boolean; model: { heldOutAccuracy: number; trainedOn: string }; supportedCrops: string[] };

export default function Scan() {
  const { t } = useLanguage();
  const [photo, setPhoto] = useState<File | null>(null);
  const [params] = useSearchParams();
  const [experts, setExperts] = useState<Expert[]>([]);
  const [expertId, setExpertId] = useState(params.get("expert") || "");
  useEffect(() => { void api<{ experts: Expert[] }>("experts").then(({ experts }) => setExperts(experts)).catch(() => setExperts([])); }, []);
  const [status, setStatus] = useState("");
  const [review, setReview] = useState("");
  const [pixels, setPixels] = useState("");
  const [check, setCheck] = useState<LeafCheck | null>(null);
  const [checkNote, setCheckNote] = useState("");

  async function choosePhoto(file: File | null) {
    setPhoto(file); setPixels(""); setCheck(null); setCheckNote("");
    if (!file || !file.type.startsWith("image/")) return;
    try {
      const prepared = await leafPixels(file);
      setPixels(prepared);
      setCheckNote("Checking the leaf…");
      const response = await fetch("/api/disease/classify", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pixels: prepared }) });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "The leaf check is unavailable.");
      setCheck(result); setCheckNote("");
    } catch (failure) { setCheckNote(failure instanceof Error ? failure.message : "The leaf check is unavailable. You can still ask an expert."); }
  }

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
      const result = await api<{ aiReview: string | null }>("consultations", { crop, issue, photo: image, leafPixels: pixels || undefined, expert_id: expertId || undefined, aiConsent: form.get("aiConsent") === "on" });
      formElement.reset();
      setPhoto(null);
      setPixels("");
      setCheck(null);
      setReview(result.aiReview || "");
      setStatus(result.aiReview ? "AI observations saved with your expert request." : form.get("aiConsent") === "on" ? "Expert request saved. AI observations were unavailable; the expert can still review your photo." : "Review request sent to the expert portal.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save the request. Please try again.");
    }
  }

  return (
    <div className="min-h-dvh">
      <ScreenHeader title={t("scan.title")} subtitle={t("scan.subtitle")} />
      <div className="px-5 pb-32">
        <Card className="mt-3 bg-gradient-to-b from-wash to-cream text-center">
          <Camera className="mx-auto h-16 w-16 text-leaf" />
          <h2 className="mt-4 font-display text-xl font-extrabold text-canopy">{t("scan.heroTitle")}</h2>
          <p className="mt-2 text-sm text-muted">{t("scan.heroText")}</p>
        </Card>
        <form onSubmit={submit} className="mt-5 grid gap-3">
          <label className="grid gap-1 text-sm font-bold text-canopy">{t("scan.crop")}
            <input name="crop" required maxLength={60} className="rounded-2xl bg-surface p-4" />
          </label>
          <label className="grid gap-1 text-sm font-bold text-canopy">{t("scan.photo")}
            <input type="file" accept="image/*" capture="environment" required onChange={(event) => void choosePhoto(event.target.files?.[0] || null)} className="rounded-2xl bg-surface p-4 text-sm" />
          </label>
          {checkNote && <p role="status" className="rounded-2xl bg-wash p-3 text-sm text-canopy">{checkNote}</p>}
          {check && <Card>
            <h3 className="font-bold text-canopy">{t("scan.modelTitle")}</h3>
            <ol className="mt-2 grid gap-2">{check.top.map((guess) => <li key={guess.label} className="flex justify-between gap-3 rounded-xl bg-cream p-3 text-sm text-canopy"><span className="font-bold">{guess.crop}: {guess.condition}</span><span>{Math.round(guess.probability * 100)}%</span></li>)}</ol>
            {check.lowConfidence && <p role="alert" className="mt-2 rounded-xl bg-clay-wash p-3 text-sm">The model is not confident about this photo. Retake it in daylight with one leaf filling the frame, and rely on the expert.</p>}
            <p className="mt-2 text-xs text-muted">Trained on PlantVillage lab photos of single leaves ({Math.round(check.model.heldOutAccuracy * 100)}% correct on held-out lab photos). Real field photos are harder, and it only knows these crops: {check.supportedCrops.join(", ")}. This is not a diagnosis. The result is sent with your request so the expert can check it.</p>
          </Card>}
          <label className="grid gap-1 text-sm font-bold text-canopy">{t("scan.issue")}
            <textarea name="issue" required maxLength={500} className="min-h-28 rounded-2xl bg-surface p-4" />
          </label>
          {experts.length > 0 && <label className="grid gap-1 text-sm font-bold text-canopy">Send to
            <select value={expertId} onChange={(event) => setExpertId(event.target.value)} className="rounded-2xl bg-surface p-4 font-normal"><option value="">Any available expert</option>{experts.map((expert) => <option key={expert.id} value={expert.id}>{expert.name} · {expert.expertProfile.specialization}</option>)}</select>
            <Link to="/experts" className="text-xs font-normal text-leaf underline">Browse the expert directory</Link>
          </label>}
          <label className="flex items-start gap-2 text-sm text-canopy"><input name="aiConsent" type="checkbox" className="mt-1" /><span>Also send this photo and description to Gemini for AI observations. The expert and admin can see the result.</span></label>
          <Pressable type="submit" size="xl" block>{t("scan.submit")}</Pressable>
        </form>
        {status && <p role="status" className="mt-4 rounded-2xl bg-wash p-4 text-sm text-canopy">{status}</p>}
        {review && <Card className="mt-4"><h3 className="font-bold text-canopy">AI photo observations</h3><p className="mt-2 whitespace-pre-line text-sm text-canopy">{review}</p><p className="mt-2 text-xs text-muted">This is not a disease diagnosis. Ask the expert before treatment.</p></Card>}
        <p className="mt-4 text-xs text-muted">Photos are saved for signed-in experts. The leaf model runs on the Smart Farmer AI server. Gemini analysis happens only if you check the box, and may be unavailable.</p>
        <Link to="/workspace" className="mt-4 block font-bold text-leaf underline">{t("scan.viewRequests")}</Link>
      </div>
    </div>
  );
}
