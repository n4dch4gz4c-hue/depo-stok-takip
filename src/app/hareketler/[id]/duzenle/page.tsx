import { EditMovement } from "@/components/EditMovement";

export const metadata = { title: "Hareketi düzenle" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EditMovement id={id} />;
}
