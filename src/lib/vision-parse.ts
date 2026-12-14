export type ParsedPhotoRow = {
  name: string;
  quantity: string;
  unit: string | null;
};

export type ParsedPhotoList = {
  date: string | null;
  rows: ParsedPhotoRow[];
};

export function parseVisionPayload(text: string): ParsedPhotoList {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error("unreadable");
  }
  const value = JSON.parse(text.slice(start, end + 1)) as { date?: unknown; rows?: unknown };
  const date = typeof value.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.date) ? value.date : null;
  const rows: ParsedPhotoRow[] = [];
  if (!Array.isArray(value.rows)) return { date, rows };
  for (const row of value.rows) {
    if (typeof row !== "object" || row === null) continue;
    const record = row as { name?: unknown; quantity?: unknown; unit?: unknown };
    const name = typeof record.name === "string" ? record.name.trim() : "";
    const quantity = typeof record.quantity === "string" || typeof record.quantity === "number" ? String(record.quantity).trim() : "";
    if (!name || !quantity || quantity === "0") continue;
    const unit = typeof record.unit === "string" && record.unit.trim() ? record.unit.trim().toLocaleLowerCase("tr-TR") : null;
    rows.push({ name: name.slice(0, 200), quantity: quantity.slice(0, 32), unit: unit ? unit.slice(0, 32) : null });
  }
  return { date, rows: rows.slice(0, 200) };
}
