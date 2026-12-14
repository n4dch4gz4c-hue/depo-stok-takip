import catalog from "./catalog.json";

export type CatalogItem = {
  sku: string;
  name: string;
  category: string;
  unit: string;
};

export const CATALOG = catalog as CatalogItem[];

export const CATALOG_CATEGORIES = ["Ambalaj", "İçecek", "Temizlik", "Gıda", "Sarf"] as const;
