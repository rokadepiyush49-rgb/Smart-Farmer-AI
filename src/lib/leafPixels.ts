/** Centre-crops and resizes a photo to the 160 x 160 RGB input the leaf disease model expects, as base64 bytes. */
export async function leafPixels(file: Blob, size = 160): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw Error("Canvas is unavailable.");
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
    const rgba = context.getImageData(0, 0, size, size).data;
    const rgb = new Uint8Array(size * size * 3);
    for (let i = 0, j = 0; i < rgba.length; i += 4) { rgb[j++] = rgba[i]; rgb[j++] = rgba[i + 1]; rgb[j++] = rgba[i + 2]; }
    let binary = "";
    for (let i = 0; i < rgb.length; i += 0x8000) binary += String.fromCharCode(...rgb.subarray(i, i + 0x8000));
    return btoa(binary);
  } finally { bitmap.close(); }
}

/** Shrinks a photo to a JPEG data URL (longest side `max` pixels) for the optional AI look. */
export async function smallPhoto(file: Blob, max = 768): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw Error("Canvas is unavailable.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally { bitmap.close(); }
}

const CROP_ALIASES: Record<string, string> = {
  paddy: "Rice", dhan: "Rice", chawal: "Rice", gehun: "Wheat", gehu: "Wheat", kapas: "Cotton", ganna: "Sugarcane", oos: "Sugarcane",
  urad: "Black gram (urad)", "black gram": "Black gram (urad)", blackgram: "Black gram (urad)", "urad dal": "Black gram (urad)",
  maize: "Corn (maize)", corn: "Corn (maize)", makka: "Corn (maize)", "bell pepper": "Pepper, bell", capsicum: "Pepper, bell", shimla: "Pepper, bell",
  aloo: "Potato", batata: "Potato", tamatar: "Tomato", soya: "Soybean", "soya bean": "Soybean", santra: "Orange", angoor: "Grape", draksha: "Grape",
};

/** The leaf model's crop name for what the farmer typed, or null if the model does not know that crop. */
export function modelCropFor(typed: string, supported: string[]): string | null {
  const key = typed.trim().toLowerCase().replace(/\s+/g, " ");
  if (!key) return null;
  const direct = supported.find((crop) => crop.toLowerCase() === key || crop.toLowerCase().split(/[ ,(]+/)[0] === key);
  if (direct) return direct;
  const alias = CROP_ALIASES[key];
  return alias && supported.includes(alias) ? alias : null;
}
