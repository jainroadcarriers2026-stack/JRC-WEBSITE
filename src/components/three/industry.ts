export type Industry = "metals" | "paper" | "defence" | "railways" | "hospitality" | "paints";
export const INDUSTRIES: { id: Industry; name: string; material: string; note: string }[] = [
  { id: "metals", name: "Metals", material: "Metals & steel", note: "Coils and bar bundles" },
  { id: "paper", name: "Paper", material: "Paper & paperboards", note: "Reels and boards" },
  { id: "defence", name: "Defence", material: "Defence stores", note: "Sealed stores" },
  { id: "railways", name: "Railways", material: "Railway components", note: "Wheelsets and components" },
  { id: "hospitality", name: "Hospitality", material: "Hospitality goods", note: "Cartons and furnishings" },
  { id: "paints", name: "Paints", material: "Paints & coatings", note: "Drums and pails" },
];
export const industryOf = (material: string): Industry | undefined =>
  INDUSTRIES.find((i) => material.toLowerCase().includes(i.material.split(" ")[0].toLowerCase()) || material.toLowerCase().includes(i.id.replace(/s$/, "")))?.id;
