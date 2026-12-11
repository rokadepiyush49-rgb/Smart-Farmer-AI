import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Camera, ImageIcon, Leaf, Sparkles, Sun } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Card, ScreenHeader } from "@/components/ui";
import { Pressable } from "@/motion/Pressable";
import { api } from "@/services/shared";
import type { Expert, LeafPrediction } from "@/services/shared";
import { leafPixels, modelCropFor, smallPhoto } from "@/lib/leafPixels";
import { useLanguage } from "@/i18n/context";

type LeafCheck = { top: LeafPrediction[]; lowConfidence: boolean; model: { heldOutAccuracy: number; trainedOn: string; topCropAccuracy?: number | null }; supportedCrops: string[]; cropsWithoutHealthy?: string[] };
type LeafInfo = { crops: string[]; cropsWithoutHealthy?: string[] };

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
  const [preview, setPreview] = useState("");
  const [cropName, setCropName] = useState("");
  const [info, setInfo] = useState<LeafInfo | null>(null);
  const [aiLook, setAiLook] = useState("");
  const [aiLookNote, setAiLookNote] = useState("");
  const reduce = useReducedMotion();
  useEffect(() => { void fetch("/api/disease/info").then((r) => r.ok ? r.json() : null).then(setInfo).catch(() => setInfo(null)); }, []);
  const known = info ? modelCropFor(cropName, info.crops) : null;
  const unknownCrop = Boolean(info && cropName.trim().length > 1 && !known);
  const mismatch = Boolean(check && known && check.top[0]?.crop !== known);

  async function askAi() {
    if (!photo) { setAiLookNote("Take or choose a leaf photo first."); return; }
    if (!cropName.trim()) { setAiLookNote("Enter the crop name first."); return; }
    setAiLook(""); setAiLookNote("Asking the AI to look at the photo…");
    try {
      const response = await fetch("/api/disease/ai-look", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ crop: cropName.trim(), photo: await smallPhoto(photo) }) });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "The AI look is unavailable.");
      setAiLook(result.observations); setAiLookNote("");
    } catch (failure) { setAiLookNote(failure instanceof Error ? failure.message : "The AI look is unavailable. You can still ask an expert."); }
  }

  async function choosePhoto(file: File | null) {
    setPhoto(file); setPixels(""); setStatus("");
    setPreview((old) => { if (old) URL.revokeObjectURL(old); return file && file.type.startsWith("image/") ? URL.createObjectURL(file) : ""; }); setCheck(null); setCheckNote(""); setAiLook(""); setAiLookNote("");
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
    if (!photo) { setStatus("Take or choose a leaf photo first."); return; }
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
      setPreview("");
      setPixels("");
      setCheck(null);
      setCropName("");
      setAiLook("");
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
        <div className="mt-3 rounded-[28px] bg-gradient-to-b from-wash to-cream p-5 text-center">
          <div className="relative mx-auto grid aspect-square w-full max-w-[220px] place-items-center overflow-hidden rounded-[28px] border-[3px] border-dashed border-leaf/30">
            {preview ? <img src={preview} alt="Chosen leaf" className="h-full w-full object-cover" /> : <span className="grid h-[72%] w-[72%] place-items-center rounded-full bg-wash-deep/60"><LeafArt /></span>}
            {checkNote === "Checking the leaf…" && !reduce && <motion.span className="absolute inset-x-0 h-[3px] bg-sprout shadow-[0_0_16px_4px_rgba(52,199,123,0.9)]" animate={{ top: ["6%", "92%", "6%"] }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }} />}
          </div>
          <h2 className="mt-5 font-display text-[22px] font-extrabold leading-tight text-canopy">{t("scan.heroTitle")}</h2>
          <p className="mt-2 text-sm text-muted">{t("scan.heroText")}</p>
          <div className="mt-4 grid grid-cols-3 gap-2">{[{ icon: Sun, label: "Good light" }, { icon: Leaf, label: "One leaf" }, { icon: Camera, label: "Close up" }].map(({ icon: Icon, label }) => <div key={label} className="rounded-2xl bg-surface px-1 py-3 shadow-soft"><Icon className="mx-auto h-4.5 w-4.5 text-leaf" /><p className="mt-1.5 text-[12px] font-bold text-canopy">{label}</p></div>)}</div>
        </div>
        <form onSubmit={submit} className="mt-5 grid gap-3">
          <label className="grid gap-1 text-sm font-bold text-canopy">{t("scan.crop")}
            <input name="crop" required maxLength={60} value={cropName} onChange={(event) => setCropName(event.target.value)} className="rounded-2xl bg-surface p-4 font-normal shadow-soft" />
          </label>
          {info && <p className="-mt-1 px-1 text-xs text-muted">{unknownCrop
            ? `The trained leaf model does not know ${cropName.trim()} yet. After choosing a photo, you can ask the AI to look at it, and an expert will check it.`
            : `Leaf model crops: ${info.crops.join(", ")}.`}</p>}
          <div className="grid grid-cols-2 gap-2">
            <label className="flex h-16 cursor-pointer items-center justify-center gap-2 rounded-[20px] bg-leaf px-3 text-[15px] font-bold text-white shadow-[0_10px_24px_-8px_rgba(27,122,69,0.65)] focus-within:ring-4 focus-within:ring-sprout/40">
              <Camera className="h-5 w-5 shrink-0" />Take photo
              <input type="file" accept="image/*" capture="environment" onChange={(event) => void choosePhoto(event.target.files?.[0] || null)} className="sr-only" />
            </label>
            <label className="flex h-16 cursor-pointer items-center justify-center gap-2 rounded-[20px] bg-wash px-3 text-[15px] font-bold text-leaf-dark focus-within:ring-4 focus-within:ring-sprout/40">
              <ImageIcon className="h-5 w-5 shrink-0" />Gallery
              <input type="file" accept="image/*" onChange={(event) => void choosePhoto(event.target.files?.[0] || null)} className="sr-only" />
            </label>
          </div>
          <p className="-mt-1 truncate px-1 text-xs text-muted">{t("scan.photo")}: {photo ? photo.name : "none chosen yet"}</p>
          {checkNote && <p role="status" className="rounded-2xl bg-wash p-3 text-sm text-canopy">{checkNote}</p>}
          {check && !unknownCrop && <Card>
            <h3 className="font-bold text-canopy">{t("scan.modelTitle")}</h3>
            <ol className="mt-2 grid gap-2">{check.top.map((guess) => <li key={guess.label} className="flex justify-between gap-3 rounded-xl bg-cream p-3 text-sm text-canopy"><span className="font-bold">{guess.crop}: {guess.condition}</span><span>{Math.round(guess.probability * 100)}%</span></li>)}</ol>
            {check.lowConfidence && <p role="alert" className="mt-2 rounded-xl bg-clay-wash p-3 text-sm">The model is not confident about this photo. Retake it in daylight with one leaf filling the frame, and rely on the expert.</p>}
            {mismatch && <p role="alert" className="mt-2 rounded-xl bg-clay-wash p-3 text-sm">You said {cropName.trim()}, but the model thinks this looks like {check.top[0].crop}. Retake the photo with one {cropName.trim()} leaf filling the frame.</p>}
            {check.cropsWithoutHealthy?.includes(check.top[0]?.crop) && <p className="mt-2 rounded-xl bg-cream p-3 text-sm text-canopy">The model has no healthy {check.top[0].crop} photos, so it cannot say this leaf is healthy.</p>}
            <p className="mt-2 text-xs text-muted">Trained on public leaf photo datasets ({Math.round(check.model.heldOutAccuracy * 100)}% correct on held-out photos{check.model.topCropAccuracy != null ? `, ${Math.round(check.model.topCropAccuracy * 100)}% for ${check.top[0].crop}` : ""}). Most training photos are close-ups, so field photos are harder. This is not a diagnosis. The result is sent with your request so the expert can check it.</p>
          </Card>}
          {photo && (unknownCrop || mismatch || check?.lowConfidence || (!check && checkNote && checkNote !== "Checking the leaf…")) && <Card>
            <h3 className="flex items-center gap-2 font-bold text-canopy"><Sparkles className="h-4.5 w-4.5 text-leaf" />AI look at the photo (optional)</h3>
            <p className="mt-1 text-xs text-muted">Sends this photo and the crop name to Gemini, a general AI model from Google. It is not trained on crop disease photos, can be wrong, and is not a diagnosis.</p>
            {!aiLook && <button type="button" onClick={() => void askAi()} disabled={aiLookNote === "Asking the AI to look at the photo…"} className="mt-3 rounded-2xl bg-wash px-4 py-3 text-sm font-bold text-leaf-dark disabled:opacity-60">Ask AI to look</button>}
            {aiLookNote && <p role="status" className="mt-2 text-sm text-canopy">{aiLookNote}</p>}
            {aiLook && <p className="mt-3 whitespace-pre-line rounded-xl bg-cream p-3 text-sm text-canopy">{aiLook}</p>}
          </Card>}
          <label className="grid gap-1 text-sm font-bold text-canopy">{t("scan.issue")}
            <textarea name="issue" required maxLength={500} className="min-h-28 rounded-2xl bg-surface p-4 font-normal shadow-soft" />
          </label>
          {experts.length > 0 && <label className="grid gap-1 text-sm font-bold text-canopy">Send to
            <select value={expertId} onChange={(event) => setExpertId(event.target.value)} className="rounded-2xl bg-surface p-4 font-normal shadow-soft"><option value="">Any available expert</option>{experts.map((expert) => <option key={expert.id} value={expert.id}>{expert.name} · {expert.expertProfile.specialization}</option>)}</select>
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

function LeafArt() {
  return <svg viewBox="0 0 100 100" className="h-[70%] w-[70%]" aria-hidden="true">
    <defs><linearGradient id="leaf-art" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#34c77b" /><stop offset="1" stopColor="#146036" /></linearGradient></defs>
    <path d="M50 92c-21-7-34-26-34-48 0-15 9-29 22-36 6 15 18 21 29 28 12 9 17 19 14 31-3 14-15 22-31 25z" fill="url(#leaf-art)" />
    <path d="M50 92c-4-20-2-40 8-60M52 70c6-4 12-6 19-6M50 54c6-5 12-8 19-9M52 38c4-4 9-7 14-8" stroke="rgba(255,255,255,0.85)" strokeWidth="3" fill="none" strokeLinecap="round" />
  </svg>;
}
