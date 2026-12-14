import { ProductList } from "@/components/ProductList";

export const metadata = { title: "Ürünler" };

export default async function Page({ searchParams }: { searchParams: Promise<{ kritik?: string }> }) {
  const params = await searchParams;
  return <ProductList criticalOnly={params.kritik === "1"} />;
}
