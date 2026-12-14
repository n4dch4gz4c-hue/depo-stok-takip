import { dashboard } from "@/lib/data";
import { gate, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await gate(request, false);
  if (auth instanceof Response) return auth;
  const result = await dashboard(auth.stage);
  if (!result.ok) return json({ error: result.error }, result.status);
  return json({
    productCount: result.productCount,
    criticalCount: result.criticalCount,
    stockedCount: result.stockedCount,
    byUnit: result.byUnit,
    critical: result.critical,
    recent: result.recent,
  });
}
