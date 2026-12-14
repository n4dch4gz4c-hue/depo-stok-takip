import { productsForExport } from "@/lib/data";
import { istanbulStamp } from "@/lib/format";
import { gate, json } from "@/lib/http";
import { productsCsv, productsXls } from "@/lib/spreadsheet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await gate(request, false);
  if (auth instanceof Response) return auth;
  const url = new URL(request.url);
  const format = url.searchParams.get("format") ?? "csv";
  if (format !== "csv" && format !== "xls") return json({ error: "Dosya türü csv veya xls olmalı." }, 400);
  const result = await productsForExport(auth.stage, {
    q: url.searchParams.get("q") ?? "",
    category: url.searchParams.get("category") ?? "",
    critical: url.searchParams.get("critical") === "1",
  });
  if (!result.ok) return json({ error: result.error }, result.status);
  const body = format === "xls" ? productsXls(result.products) : productsCsv(result.products);
  const filename = `depo-urunler-${istanbulStamp()}.${format}`;
  return new Response(body, {
    headers: {
      "content-type": format === "xls" ? "application/vnd.ms-excel; charset=utf-8" : "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "private, no-store",
    },
  });
}
