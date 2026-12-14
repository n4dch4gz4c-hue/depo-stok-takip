import { importStockList } from "@/lib/data";
import { parseHappenedAt } from "@/lib/format";
import { gate, json } from "@/lib/http";
import { parseMilli } from "@/lib/stock";
import { parseId } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: Request) {
  const auth = await gate(request, true);
  if (auth instanceof Response) return auth;
  const typeHeader = request.headers.get("content-type") ?? "";
  if (!typeHeader.includes("application/json")) return json({ error: "Geçersiz istek." }, 415);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Geçersiz istek." }, 400);
  }
  if (typeof body !== "object" || body === null) return json({ error: "Geçersiz istek." }, 400);
  const record = body as {
    type?: unknown;
    happenedAt?: unknown;
    party?: unknown;
    note?: unknown;
    images?: unknown;
    rows?: unknown;
  };
  if (record.type !== "giris" && record.type !== "sayim") return json({ error: "Hareket türü geçersiz." }, 400);
  const happenedAt = parseHappenedAt(record.happenedAt);
  if (!happenedAt) return json({ error: "Tarih geçersiz." }, 400);
  const party = typeof record.party === "string" ? record.party.trim() : "";
  const note = typeof record.note === "string" ? record.note.trim() : "";
  if (party.length > 200) return json({ error: "Tedarikçi en fazla 200 karakter olabilir." }, 400);
  if (note.length > 1800) return json({ error: "Not en fazla 1800 karakter olabilir." }, 400);
  if (!Array.isArray(record.rows)) return json({ error: "Geçersiz istek." }, 400);
  const rows = [];
  for (const row of record.rows) {
    if (typeof row !== "object" || row === null) return json({ error: "Geçersiz satır." }, 400);
    const item = row as { name?: unknown; quantity?: unknown; unit?: unknown; productId?: unknown; category?: unknown };
    const name = typeof item.name === "string" ? item.name.trim() : "";
    const unit = typeof item.unit === "string" ? item.unit.trim() : "";
    const category = typeof item.category === "string" ? item.category.trim() : "Genel";
    const milli = parseMilli(item.quantity);
    if (!name || name.length > 200) return json({ error: "Ürün adı gerekli." }, 400);
    if (!unit || unit.length > 32) return json({ error: "Birim gerekli." }, 400);
    if (category.length > 80) return json({ error: "Kategori çok uzun." }, 400);
    if (milli == null) return json({ error: `${name} için miktar geçersiz.` }, 400);
    const productId = typeof item.productId === "string" && item.productId ? item.productId : null;
    if (productId && !parseId(productId)) return json({ error: "Ürün bulunamadı." }, 404);
    rows.push({ name, unit, milli, productId, category: category || "Genel" });
  }
  const images: { mime: string; bytes: Uint8Array }[] = [];
  if (Array.isArray(record.images)) {
    if (record.images.length > 6) return json({ error: "En fazla 6 fotoğraf eklenebilir." }, 400);
    for (const image of record.images) {
      if (typeof image !== "object" || image === null) return json({ error: "Geçersiz fotoğraf." }, 400);
      const file = image as { mime?: unknown; data?: unknown };
      const mime = typeof file.mime === "string" ? file.mime : "";
      const data = typeof file.data === "string" ? file.data : "";
      if (!MIME.has(mime)) return json({ error: "Yalnızca JPG, PNG veya WebP yükleyin." }, 400);
      const bytes = Buffer.from(data, "base64");
      if (bytes.length === 0 || bytes.length > 4_000_000) return json({ error: "Fotoğraf çok büyük." }, 400);
      images.push({ mime, bytes });
    }
  }
  const result = await importStockList(auth.stage, {
    type: record.type,
    happenedAt,
    party,
    note,
    images,
    rows,
    actorName: auth.label,
  });
  if (!result.ok) return json({ error: result.error, detail: result.detail, code: result.code }, result.status);
  return json({ importId: result.importId, count: result.count, createdProducts: result.createdProducts }, 201);
}
