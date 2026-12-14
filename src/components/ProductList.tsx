"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ProductJson } from "@/lib/data";
import { useGet } from "./api";
import { ProductRow } from "./Dashboard";

type Payload = { products: ProductJson[]; categories: string[] };

export function ProductList({ criticalOnly = false }: { criticalOnly?: boolean }) {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [category, setCategory] = useState("");
  const [critical, setCritical] = useState(criticalOnly);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(q), 250);
    return () => window.clearTimeout(timer);
  }, [q]);

  const params = new URLSearchParams();
  if (debounced) params.set("q", debounced);
  if (category) params.set("category", category);
  if (critical) params.set("critical", "1");
  const query = params.toString();
  const { loading, error, data } = useGet<Payload>(`/api/products${query ? `?${query}` : ""}`);
  const exportQuery = query ? `&${query}` : "";

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Ürünler</h1>
          <p className="page-sub">Stok kodu, raf ve eldeki miktar.</p>
        </div>
        <div className="actions">
          <a className="btn ghost" href={`/api/export/products?format=csv${exportQuery}`}>
            CSV
          </a>
          <a className="btn ghost" href={`/api/export/products?format=xls${exportQuery}`}>
            Excel
          </a>
          <Link className="btn primary" href="/urunler/yeni">
            Yeni ürün
          </Link>
        </div>
      </div>
      <div className="filters">
        <label className="field grow">
          <span>Ara</span>
          <input
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Ad, stok kodu, barkod, raf"
            inputMode="search"
          />
        </label>
        <label className="field">
          <span>Kategori</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">Tümü</option>
            {(data?.categories ?? []).map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className={critical ? "btn small primary" : "btn small ghost"} onClick={() => setCritical((value) => !value)}>
          Kritik
        </button>
      </div>
      {error ? <p className="alert">{error}</p> : null}
      {loading && !data ? <p className="muted">Yükleniyor…</p> : null}
      {data && data.products.length === 0 ? (
        <div className="empty">
          <h2>Eşleşen ürün yok</h2>
          <p>Aramayı değiştirin veya yeni bir ürün ekleyin.</p>
          <Link className="btn primary" href="/urunler/yeni">
            Yeni ürün
          </Link>
        </div>
      ) : null}
      {data && data.products.length > 0 ? (
        <>
          <p className="muted count">{data.products.length} ürün</p>
          <div className="list">
            {data.products.map((product) => (
              <ProductRow key={product.id} product={product} />
            ))}
          </div>
        </>
      ) : null}
    </>
  );
}
