import { deleteMovement, getMovement, updateMovement } from "@/lib/data";
import { gate, json } from "@/lib/http";
import { parseId, parseMovement } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await gate(request, false);
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!parseId(id)) return json({ error: "Hareket bulunamadı." }, 404);
  const result = await getMovement(auth.stage, id);
  if (!result.ok) return json({ error: result.error }, result.status);
  return json({ movement: result.movement });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await gate(request, true);
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!parseId(id)) return json({ error: "Hareket bulunamadı." }, 404);
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const parsed = parseMovement(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  const result = await updateMovement(auth.stage, id, parsed.value);
  if (!result.ok) return json({ error: result.error, detail: result.detail, code: result.code }, result.status);
  return json({ movement: result.movement });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await gate(request, true);
  if (auth instanceof Response) return auth;
  const { id } = await context.params;
  if (!parseId(id)) return json({ error: "Hareket bulunamadı." }, 404);
  const result = await deleteMovement(auth.stage, id);
  if (!result.ok) return json({ error: result.error, detail: result.detail, code: result.code }, result.status);
  return json({ ok: true });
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
