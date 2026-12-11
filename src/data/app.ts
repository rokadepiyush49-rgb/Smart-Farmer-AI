import type { CropId } from "@/components/CropGlyph";

// Crop names are selectable categories, not the farmer's saved crop record.
export const crops: { id: CropId; name: string }[] = [
  { id: "wheat", name: "Wheat" }, { id: "rice", name: "Rice" },
  { id: "maize", name: "Maize" }, { id: "tomato", name: "Tomato" },
  { id: "potato", name: "Potato" }, { id: "soybean", name: "Soybean" },
  { id: "cotton", name: "Cotton" }, { id: "onion", name: "Onion" },
];

export const suggestedQuestions = [
  { icon: "🌱", text: "What information should I record about my farm?" },
  { icon: "🐛", text: "How should I describe crop symptoms to an expert?" },
  { icon: "💧", text: "What should I check before irrigating?" },
];
