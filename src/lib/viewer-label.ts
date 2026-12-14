export const GUEST_NAME = "Misafir";

export type ViewerLabel = {
  verified: boolean;
  label: string;
  stage: "production" | "preview";
  kind: "person" | "key";
};

export function labelFromIdentity(identity: {
  verified?: boolean;
  kind?: string;
  name?: string;
  stage?: string;
} | null | undefined): ViewerLabel {
  if (!identity || identity.verified !== true) {
    return { verified: false, label: GUEST_NAME, stage: "production", kind: "person" };
  }
  const stage = identity.stage === "preview" ? "preview" : "production";
  const kind = identity.kind === "key" ? "key" : "person";
  const name = typeof identity.name === "string" ? identity.name.trim() : "";
  if (kind === "key") {
    return { verified: true, label: name ? `Anahtar · ${name}` : "API anahtarı", stage, kind };
  }
  return { verified: true, label: name || "Kullanıcı", stage, kind };
}

export function actorName(value: string | null | undefined): string {
  const name = value?.trim() ?? "";
  return name || GUEST_NAME;
}
