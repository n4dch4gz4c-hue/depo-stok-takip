import { createMovement, listMovements } from "@/lib/data";
import { istanbulDayEnd, istanbulDayStart } from "@/lib/format";
import { gate, json } from "@/lib/http";
import type { MoveType } from "@/lib/stock";
import { parseId, parseMovement } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function moveType(value: string | null): MoveType | "" | "bad" {
  if (!value) return "";
  if (value === "giris" || value === "cikis" || value === "sayim") return value;
  return "bad";
}

export async function GET(request: Request) {
  const auth = await gate(request, false);
  if (auth instanceof Response) return auth;
  const url = new URL(request.url);
  const type = moveType(url.searchParams.get("type"));
  if (type === "bad") return json({ error: "Hareket türü geçersiz." }, 400);
  const fromRaw = url.searchParams.get("from");
  const toRaw = url.searchParams.get("to");
  const from = fromRaw ? istanbulDayStart(fromRaw) : null;
  const to = toRaw ? istanbulDayEnd(toRaw) : null;
  if ((fromRaw && !from) || (toRaw && !to)) return json({ error: "Tarih geçersiz." }, 400);
  const productId = url.searchParams.get("productId") ?? "";
  if (productId && !parseId(productId)) return json({ error: "Ürün bulunamadı." }, 404);
  const result = await listMovements(
    auth.stage,
    { q: url.searchParams.get("q") ?? "", type, productId, from, to },
    { offset: Number(url.searchParams.get("offset") ?? "0"), limit: Number(url.searchParams.get("limit") ?? "40") },
  );
  if (!result.ok) return json({ error: result.error }, result.status);
  return json({ movements: result.movements, total: result.total });
}

export async function POST(request: Request) {
  const auth = await gate(request, true);
  if (auth instanceof Response) return auth;
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const parsed = parseMovement(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  const result = await createMovement(auth.stage, parsed.value, auth.label);
  if (!result.ok) return json({ error: result.error, detail: result.detail, code: result.code }, result.status);
  return json({ movement: result.movement }, 201);
}

async function readBody(request: Request): Promise<unknown | Response> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) return json({ error: "Geçersiz istek." }, 415);
  try {
    return await request.json();
  } catch {
    return json({ error: "Geçersiz istek." }, 400);
  }
}
