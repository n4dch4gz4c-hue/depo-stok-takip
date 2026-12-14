import { gate, json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await gate(request, false);
  if (auth instanceof Response) return auth;
  return json({ label: auth.label, kind: auth.kind, stage: auth.stage });
}
