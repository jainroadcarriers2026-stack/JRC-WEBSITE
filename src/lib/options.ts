export const MATERIALS = [
  "Metals & steel",
  "Paper & paperboards",
  "Defence stores",
  "Railway components",
  "Hospitality goods",
  "Paints & coatings",
  "Machinery",
  "General cargo",
  "Other",
] as const;

export const VEHICLES = [
  "Recommend a vehicle",
  "Mini truck",
  "14-ft truck",
  "17-ft truck",
  "19-ft truck",
  "20-ft truck",
  "22-ft truck",
  "24-ft truck",
  "32-ft truck",
  "Open truck",
  "Closed truck",
  "Trailer",
  "Other",
] as const;

export const FREQUENCIES = ["One-time", "Daily", "Weekly", "Monthly", "Regular contract", "Other"] as const;
export const CONTACT_METHODS = ["Phone call", "WhatsApp", "Email"] as const;
export const WEIGHT_UNITS = ["KG", "MT"] as const;
export const SPACE_UNITS = ["sq. ft.", "pallets", "MT"] as const;
export const INVENTORY_UNITS = ["KG", "MT", "pallets", "units"] as const;

export const DURATIONS = [
  "Under 15 days",
  "15–30 days",
  "1–3 months",
  "3–6 months",
  "6–12 months",
  "1 year+",
  "Flexible",
] as const;

export const STORAGE_TYPES = ["Shared", "Dedicated", "Floor", "Pallet / rack", "Industrial", "Not sure"] as const;
export const HANDLING = ["Loading", "Unloading", "Forklift", "Crane", "Labour", "None", "Other"] as const;
export const TRANSPORT = ["Yes", "No", "To be discussed"] as const;

const HAZARD =
  /\b(hazard\w*|flammab\w*|explosiv\w*|corrosiv\w*|toxic|radioactiv\w*|acids?|chemicals?|solvents?|thinners?|ammunition|lpg|petrol|diesel|gas cylinders?)\b/i;

export const looksHazardous = (text: string) => HAZARD.test(text);
export const looksDefence = (text: string) => /\b(defen[cs]e|military|army|navy|ordnance|ammunition)\b/i.test(text);
