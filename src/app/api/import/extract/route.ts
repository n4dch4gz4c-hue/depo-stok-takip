import { listProducts } from "@/lib/data";
import { gate, json } from "@/lib/http";
import { bestMatch } from "@/lib/match";
import { readStockPhotos, VisionError } from "@/lib/vision";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const UNIT_MAP: Record<string, string> = { lt: "litre", l: "litre", gr: "g" };

function decodeImages(body: unknown): { mime: string; data: Uint8Array }[] | Response {
  if (typeof body !== "object" || body === null || !("images" in body) || !Array.isArray(body.images)) {
    return json({ error: "Geçersiz istek." }, 400);
  }
  if (body.images.length === 0) return json({ error: "Fotoğraf seçin." }, 400);
  if (body.images.length > 6) return json({ error: "En fazla 6 fotoğraf eklenebilir." }, 400);
  const images: { mime: string; data: Uint8Array }[] = [];
  for (const image of body.images) {
    if (typeof image !== "object" || image === null) return json({ error: "Geçersiz fotoğraf." }, 400);
    const record = image as { mime?: unknown; data?: unknown };
    const mime = typeof record.mime === "string" ? record.mime : "";
    const data = typeof record.data === "string" ? record.data : "";
    if (!MIME.has(mime) || data.length === 0) return json({ error: "Yalnızca JPG, PNG veya WebP yükleyin." }, 400);
    const bytes = Buffer.from(data, "base64");
    if (bytes.length === 0 || bytes.length > 4_000_000) return json({ error: "Fotoğraf çok büyük. Daha yakından veya daha az sayfa deneyin." }, 400);
    images.push({ mime, data: bytes });
  }
  return images;
}

export async function POST(request: Request) {
  const auth = await gate(request, true);
  if (auth instanceof Response) return auth;
  const type = request.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) return json({ error: "Geçersiz istek." }, 415);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Geçersiz istek." }, 400);
  }
  const images = decodeImages(body);
  if (images instanceof Response) return images;
  try {
    const read = await readStockPhotos(images);
    const products = await listProducts(auth.stage, { q: "", category: "", critical: false });
    if (!products.ok) return json({ error: products.error }, products.status);
    const candidates = products.products.map((product) => ({
      id: product.id,
      name: product.name,
      unit: product.unit,
      category: product.category,
    }));
    const rows = read.rows.map((row) => {
      const match = bestMatch(row.name, candidates);
      const rawUnit = row.unit ? UNIT_MAP[row.unit] ?? row.unit : "";
      return {
        name: match?.name ?? row.name,
        quantity: row.quantity,
        unit: rawUnit || match?.unit || "adet",
        productId: match?.id ?? "",
        matchName: match?.name ?? "",
        category: match?.category ?? "Genel",
      };
    });
    return json({ date: read.date, reader: read.reader, rows });
  } catch (error) {
    if (error instanceof VisionError) {
      const status = error.code === "missing_key" ? 503 : 502;
      return json({ error: error.message, code: error.code }, status);
    }
    console.error("import extract failed", error instanceof Error ? error.name : "error");
    return json({ error: "Fotoğraf okunamadı." }, 500);
  }
}
