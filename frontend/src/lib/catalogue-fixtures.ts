import type { AdminProduct, AdminService } from "@/lib/admin-types";

// Products and services as the owner's endpoints send them, for tests (and nothing else).
export function aProduct(overrides: Partial<AdminProduct> = {}): AdminProduct {
  return {
    id: 4,
    name: "Vitamin C Serum",
    description: "A light serum with vitamin C.",
    howToUse: "Two drops on clean skin.",
    sizeLabel: "15 ml",
    price: "2400.00",
    categoryId: 1,
    categoryName: "Serums",
    packagingType: "DROPPER",
    imageUrl: null,
    imageAlt: null,
    inStock: true,
    active: true,
    ...overrides,
  };
}

export function aService(overrides: Partial<AdminService> = {}): AdminService {
  return {
    id: 2,
    name: "Hydra Facial",
    description: "A deep cleansing facial.",
    price: "15000.00",
    durationMinutes: 60,
    kind: "TREATMENT",
    active: true,
    ...overrides,
  };
}
