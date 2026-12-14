import { listProducts, createProduct } from "@/lib/data";
import { gate, json } from "@/lib/http";
import { parseProduct } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await gate(request, false);
  if (auth instanceof Response) return auth;
  const url = new URL(request.url);
  const result = await listProducts(auth.stage, {
    q: url.searchParams.get("q") ?? "",
    category: url.searchParams.get("category") ?? "",
    critical: url.searchParams.get("critical") === "1",
  });
  if (!result.ok) return json({ error: result.error }, result.status);
  return json({ products: result.products, categories: result.categories });
}

export async function POST(request: Request) {
  const auth = await gate(request, true);
  if (auth instanceof Response) return auth;
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const parsed = parseProduct(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  const result = await createProduct(auth.stage, parsed.value);
  if (!result.ok) return json({ error: result.error, detail: result.detail, code: result.code }, result.status);
  return json({ product: result.product }, 201);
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
