import type { Category, PackagingType, Product, Service } from "@/lib/catalogue";

// What the owner's endpoints (/api/v1/admin/**) return: the shop's fields plus whether the thing is switched on.
export type AdminProduct = Product & { active: boolean };
export type AdminService = Service & { active: boolean };
export type AdminCategory = Category & { sortOrder: number };

export const PACKAGING_OPTIONS: { value: PackagingType; label: string }[] = [
  { value: "DROPPER", label: "Dropper bottle (serums)" },
  { value: "JAR", label: "Jar (creams and butters)" },
  { value: "TUBE", label: "Tube (sun care)" },
  { value: "SOAP", label: "Soap bar and box" },
  { value: "OIL_BOTTLE", label: "Slim bottle (hair oil)" },
];

export const KIND_OPTIONS = [
  { value: "TREATMENT", label: "Treatment" },
  { value: "CONSULTATION", label: "Consultation" },
] as const;
