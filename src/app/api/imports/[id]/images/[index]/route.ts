import { readImportImage } from "@/lib/data";
import { gate } from "@/lib/http";
import { parseId } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string; index: string }> }) {
  const auth = await gate(request, false);
  if (auth instanceof Response) return auth;
  const { id, index } = await context.params;
  if (!parseId(id) || !/^\d+$/.test(index)) return new Response("Fotoğraf bulunamadı.", { status: 404 });
  const result = await readImportImage(auth.stage, id, Number(index));
  if (!result.ok) return new Response(result.error, { status: result.status, headers: { "cache-control": "private, no-store" } });
  const body = Uint8Array.from(result.bytes);
  return new Response(body, {
    headers: {
      "content-type": result.contentType,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
