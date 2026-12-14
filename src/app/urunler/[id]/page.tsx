import { Suspense } from "react";
import { ProductDetail } from "@/components/ProductDetail";

export const metadata = { title: "Ürün" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<p className="muted">Yükleniyor…</p>}>
      <ProductDetail id={id} />
    </Suspense>
  );
}
