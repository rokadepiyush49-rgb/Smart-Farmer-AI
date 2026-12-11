import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { clientAddress } from "./net.mjs";

if (existsSync(".env.server.local")) loadEnvFile(".env.server.local");

const requests = new Map();
const modelUrl = "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent";

export async function reviewCropPhoto(crop, issue, photo) {
  if (!process.env.GEMINI_API_KEY) return null;
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(photo);
  if (!match || photo.length > 1_000_000) throw Error("Invalid crop photo");
  const upstream = await fetch(modelUrl, {
    method: "POST", signal: AbortSignal.timeout(30_000),
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: "Describe only what is visually observable in this crop photo. Use plain text, at most 120 words. Mention that a single photo cannot confirm a disease or treatment. Do not prescribe pesticides, doses, or assert a diagnosis. If the image is unclear or not a plant, say so. Recommend a local agricultural expert for decisions." }] },
      contents: [{ role: "user", parts: [{ text: `Crop reported by farmer: ${crop}. Symptoms reported: ${issue}. What is visible in the image?` }, { inlineData: { mimeType: `image/${match[1]}`, data: match[2] } }] }],
      generationConfig: { maxOutputTokens: 300 },
    }),
  });
  if (!upstream.ok) throw Error(`Gemini image review HTTP ${upstream.status}`);
  const result = await upstream.json();
  return result.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("").trim().slice(0, 2000) || null;
}

/** Opt-in Gemini look at a leaf photo, for crops the trained leaf model does not cover. */
export async function lookAtLeafPhoto(crop, photo) {
  if (!process.env.GEMINI_API_KEY) return null;
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(photo);
  if (!match || photo.length > 1_000_000) throw Object.assign(Error("Send a JPEG, PNG or WebP photo under 700 KB."), { status: 400 });
  const upstream = await fetch(modelUrl, {
    method: "POST", signal: AbortSignal.timeout(30_000),
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: "You look at a crop leaf photo sent by a farmer in India. Plain text without Markdown, at most 150 words, in three short parts. Seen: what is visible (spots, colour changes, holes, insects, mould). Possibly: up to 3 problems that commonly look like this on the named crop, each worded as a possibility, never as a diagnosis. Next: say that one photo cannot confirm a disease and that the farmer should send it to an agricultural expert. Do not name pesticides or doses. If the photo is unclear, not a plant, or does not look like the named crop, say so instead." }] },
      contents: [{ role: "user", parts: [{ text: `Crop named by the farmer: ${crop}.` }, { inlineData: { mimeType: `image/${match[1]}`, data: match[2] } }] }],
      generationConfig: { maxOutputTokens: 400 },
    }),
  });
  if (!upstream.ok) throw Object.assign(Error(`Gemini leaf look HTTP ${upstream.status}`), { upstreamStatus: upstream.status });
  const result = await upstream.json();
  return result.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("").trim().slice(0, 2000) || null;
}

export function assistantMiddleware(req, res, next) {
  if (req.url !== "/api/assistant") return next();
  const origin = req.headers.origin;
  if (req.method !== "POST" || req.headers["content-type"]?.split(";")[0] !== "application/json" ||
      (origin && origin !== `http://${req.headers.host}` && origin !== `https://${req.headers.host}`)) {
    res.writeHead(403).end();
    return;
  }

  const now = Date.now();
  const address = clientAddress(req);
  const recent = (requests.get(address) || []).filter((time) => now - time < 60_000);
  if (recent.length >= 10) {
    res.writeHead(429, { "Content-Type": "application/json" }).end(JSON.stringify({ error: "Please wait a minute before asking again." }));
    return;
  }
  requests.set(address, [...recent, now]);

  let body = "";
  let tooLarge = false;
  req.on("data", (chunk) => {
    if (tooLarge) return;
    body += chunk;
    if (Buffer.byteLength(body) > 10_000) {
      tooLarge = true;
      res.writeHead(413, { "Content-Type": "application/json" }).end(JSON.stringify({ error: "Question is too large." }));
    }
  });
  req.on("end", async () => {
    if (tooLarge) return;
    let question;
    try {
      question = JSON.parse(body).question;
      if (typeof question !== "string" || !question.trim() || question.length > 2000) throw Error();
    } catch {
      res.writeHead(400, { "Content-Type": "application/json" }).end(JSON.stringify({ error: "Enter a question of up to 2,000 characters." }));
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.writeHead(503, { "Content-Type": "application/json" }).end(JSON.stringify({ error: "AI assistant is not configured." }));
      return;
    }
    let upstreamStatus = 0;
    try {
      let upstream;
      for (let attempt = 0; attempt < 2; attempt++) {
        upstream = await fetch(modelUrl, {
          method: "POST",
          signal: AbortSignal.timeout(30_000),
          headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: "You are a farm information assistant in India. Answer concisely in plain text without Markdown. Do not invent current prices, weather, sources, diagnoses, pesticide doses or certainty. Ask for crop, location and symptoms when needed. Recommend a local agricultural expert for treatment decisions." }] },
            contents: [{ role: "user", parts: [{ text: question.trim() }] }],
            generationConfig: { maxOutputTokens: 700 },
          }),
        });
        if (upstream.status !== 503 || attempt === 1) break;
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
      upstreamStatus = upstream.status;
      if (!upstream.ok) throw Error(`Gemini HTTP ${upstream.status}`);
      const result = await upstream.json();
      const answer = result.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("").trim();
      if (!answer) throw Error("Empty Gemini response");
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ answer }));
    } catch (error) {
      console.error("Assistant request failed:", error instanceof Error ? error.message : "Unknown error");
      const timedOut = error?.name === "TimeoutError";
      res.writeHead(timedOut ? 504 : upstreamStatus === 503 ? 503 : upstreamStatus === 429 ? 429 : 502, { "Content-Type": "application/json" }).end(JSON.stringify({
        error: timedOut ? "The AI response took too long. Please try again." : upstreamStatus === 503 ? "Gemini is busy. Please try again shortly." : upstreamStatus === 429 ? "Gemini usage limit reached. Please try again later." : "AI assistant is unavailable. Please try again.",
      }));
    }
  });
}
