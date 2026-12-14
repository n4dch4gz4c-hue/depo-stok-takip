import { movementsForExport } from "@/lib/data";
import { istanbulDayEnd, istanbulDayStart, istanbulStamp } from "@/lib/format";
import { gate, json } from "@/lib/http";
import type { MoveType } from "@/lib/stock";
import { movementsCsv, movementsXls } from "@/lib/spreadsheet";
import { parseId } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await gate(request, false);
  if (auth instanceof Response) return auth;
  const url = new URL(request.url);
  const format = url.searchParams.get("format") ?? "csv";
  if (format !== "csv" && format !== "xls") return json({ error: "Dosya türü csv veya xls olmalı." }, 400);
  const typeRaw = url.searchParams.get("type");
  const type: MoveType | "" = typeRaw === "giris" || typeRaw === "cikis" || typeRaw === "sayim" ? typeRaw : "";
  if (typeRaw && !type) return json({ error: "Hareket türü geçersiz." }, 400);
  const fromRaw = url.searchParams.get("from");
  const toRaw = url.searchParams.get("to");
  const from = fromRaw ? istanbulDayStart(fromRaw) : null;
  const to = toRaw ? istanbulDayEnd(toRaw) : null;
  if ((fromRaw && !from) || (toRaw && !to)) return json({ error: "Tarih geçersiz." }, 400);
  const productId = url.searchParams.get("productId") ?? "";
  if (productId && !parseId(productId)) return json({ error: "Ürün bulunamadı." }, 404);
  const result = await movementsForExport(auth.stage, {
    q: url.searchParams.get("q") ?? "",
    type,
    productId,
    from,
    to,
  });
  if (!result.ok) return json({ error: result.error }, result.status);
  const body = format === "xls" ? movementsXls(result.movements) : movementsCsv(result.movements);
  const filename = `depo-hareketler-${istanbulStamp()}.${format}`;
  return new Response(body, {
    headers: {
      "content-type": format === "xls" ? "application/vnd.ms-excel; charset=utf-8" : "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "private, no-store",
    },
  });
}
