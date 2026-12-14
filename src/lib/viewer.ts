import "server-only";
import { getIdentity } from "../../cursor/identity";
import { labelFromIdentity, type ViewerLabel } from "./viewer-label";

export type Viewer = ViewerLabel;

export async function readViewer(headerSource: { get(name: string): string | null }): Promise<Viewer> {
  return labelFromIdentity(await getIdentity(headerSource));
}
