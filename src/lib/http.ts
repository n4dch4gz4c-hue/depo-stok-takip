import "server-only";
import { getIdentity } from "../../cursor/identity";
import { labelFromIdentity } from "./viewer-label";

export type Stage = "production" | "preview";

export type Gate = {
  stage: Stage;
  label: string;
  kind: "person" | "key";
};

export function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}

export async function gate(request: Request, write: boolean): Promise<Gate | Response> {
  if (write) {
    const denied = csrf(request);
    if (denied) return denied;
  }
  const viewer = labelFromIdentity(await getIdentity(request));
  return { stage: viewer.stage, label: viewer.label, kind: viewer.kind };
}

function csrf(request: Request): Response | null {
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return null;
  if (site) return json({ error: "İstek reddedildi." }, 403);
  const origin = request.headers.get("origin");
  if (origin == null || origin === "" || origin === "null") {
    return json({ error: "İstek reddedildi." }, 403);
  }
  return null;
}
