import { parseHappenedAt } from "./format";
import { parseMilli, type MoveType } from "./stock";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TYPES = new Set<MoveType>(["giris", "cikis", "sayim"]);

export type ProductInput = {
  name: string;
  sku: string;
  barcode: string | null;
  category: string;
  unit: string;
  location: string;
  minStockMilli: number;
  notes: string;
};

export type MovementInput = {
  productId: string;
  type: MoveType;
  milli: number;
  happenedAt: Date;
  note: string;
  party: string;
};

type Ok<T> = { ok: true; value: T };
type Err = { ok: false; error: string };

function record(body: unknown): Record<string, unknown> | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  return body as Record<string, unknown>;
}

function text(value: unknown, max: number, label: string, required: boolean): Ok<string> | Err {
  if (value == null) value = "";
  if (typeof value !== "string") return { ok: false, error: `${label} metin olmalı.` };
  const trimmed = value.trim();
  if (required && trimmed === "") return { ok: false, error: `${label} gerekli.` };
  if (trimmed.length > max) return { ok: false, error: `${label} en fazla ${max} karakter olabilir.` };
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(trimmed)) {
    return { ok: false, error: `${label} geçersiz karakter içeriyor.` };
  }
  return { ok: true, value: trimmed };
}

export function parseProduct(body: unknown): Ok<ProductInput> | Err {
  const input = record(body);
  if (!input) return { ok: false, error: "Geçersiz istek." };
  const name = text(input.name, 200, "Ürün adı", true);
  if (!name.ok) return name;
  const sku = text(input.sku, 64, "Stok kodu", true);
  if (!sku.ok) return sku;
  const barcode = text(input.barcode, 64, "Barkod", false);
  if (!barcode.ok) return barcode;
  const category = text(input.category, 80, "Kategori", false);
  if (!category.ok) return category;
  const unit = text(input.unit, 32, "Birim", true);
  if (!unit.ok) return unit;
  const location = text(input.location, 80, "Raf / konum", false);
  if (!location.ok) return location;
  const notes = text(input.notes, 2000, "Not", false);
  if (!notes.ok) return notes;
  const minRaw = input.minStock;
  const minStockMilli = minRaw == null || (typeof minRaw === "string" && minRaw.trim() === "") ? 0 : parseMilli(minRaw);
  if (minStockMilli == null) return { ok: false, error: "Minimum stok geçersiz. Örnek: 10 veya 1,5" };
  return {
    ok: true,
    value: {
      name: name.value,
      sku: sku.value,
      barcode: barcode.value === "" ? null : barcode.value,
      category: category.value,
      unit: unit.value,
      location: location.value,
      minStockMilli,
      notes: notes.value,
    },
  };
}

export function parseMovement(body: unknown): Ok<MovementInput> | Err {
  const input = record(body);
  if (!input) return { ok: false, error: "Geçersiz istek." };
  if (typeof input.productId !== "string" || !UUID.test(input.productId)) {
    return { ok: false, error: "Ürün seçin." };
  }
  if (typeof input.type !== "string" || !TYPES.has(input.type as MoveType)) {
    return { ok: false, error: "Hareket türü geçersiz." };
  }
  const type = input.type as MoveType;
  const milli = parseMilli(input.quantity);
  if (milli == null) return { ok: false, error: "Miktar geçersiz. Örnek: 12 veya 1,5" };
  if (type !== "sayim" && milli <= 0) return { ok: false, error: "Miktar sıfırdan büyük olmalı." };
  const happenedAt = parseHappenedAt(input.happenedAt);
  if (!happenedAt) return { ok: false, error: "Tarih geçersiz." };
  const note = text(input.note, 2000, "Not", false);
  if (!note.ok) return note;
  const partyLabel = type === "giris" ? "Tedarikçi" : type === "cikis" ? "Müşteri" : "İlgili kişi";
  const party = text(input.party, 200, partyLabel, false);
  if (!party.ok) return party;
  return {
    ok: true,
    value: { productId: input.productId, type, milli, happenedAt, note: note.value, party: party.value },
  };
}

export function parseId(value: string): string | null {
  return UUID.test(value) ? value : null;
}
