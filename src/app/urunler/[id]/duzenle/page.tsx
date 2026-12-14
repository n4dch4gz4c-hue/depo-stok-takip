import { ProductForm } from "@/components/ProductForm";

export const metadata = { title: "Ürünü düzenle" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProductForm productId={id} />;
}
