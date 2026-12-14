import { MovementForm } from "@/components/MovementForm";
import type { MoveType } from "@/lib/stock";

export const metadata = { title: "Yeni hareket" };

export default async function Page({ searchParams }: { searchParams: Promise<{ urun?: string; tur?: string }> }) {
  const params = await searchParams;
  const type: MoveType = params.tur === "cikis" || params.tur === "sayim" ? params.tur : "giris";
  return <MovementForm presetProductId={params.urun ?? ""} presetType={type} />;
}
