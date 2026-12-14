"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { UNITS, milliToInput } from "@/lib/format";
import type { ProductJson } from "@/lib/data";
import { Alert } from "./Alert";
import { api, useGet } from "./api";

export function ProductForm({ productId }: { productId?: string }) {
  const router = useRouter();
  const existing = useGet<{ product: ProductJson }>(productId ? `/api/products/${productId}` : null);
  const catalog = useGet<{ categories: string[] }>("/api/products");
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [barcode, setBarcode] = useState("");
  const [category, setCategory] = useState("");
  const [unit, setUnit] = useState("adet");
  const [location, setLocation] = useState("");
  const [minStock, setMinStock] = useState("");
  const [notes, setNotes] = useState("");
  const [ready, setReady] = useState(!productId);
  const [error, setError] = useState("");
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!existing.data) return;
    const product = existing.data.product;
    setName(product.name);
    setSku(product.sku);
    setBarcode(product.barcode ?? "");
    setCategory(product.category);
    setUnit(product.unit);
    setLocation(product.location);
    setMinStock(product.minStockMilli > 0 ? milliToInput(product.minStockMilli) : "");
    setNotes(product.notes);
    setReady(true);
  }, [existing.data]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setDetail("");
    const result = await api<{ product: ProductJson }>(productId ? `/api/products/${productId}` : "/api/products", {
      method: productId ? "PATCH" : "POST",
      body: JSON.stringify({ name, sku, barcode, category, unit, location, minStock, notes }),
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      setDetail(result.detail ?? "");
      return;
    }
    router.push(`/urunler/${result.data.product.id}?kaydedildi=1`);
    router.refresh();
  }

  if (productId && existing.loading && !ready) return <p className="muted">Yükleniyor…</p>;
  if (productId && existing.error && !existing.data) {
    return (
      <div className="empty">
        <h1>Ürün bulunamadı</h1>
        <p>{existing.error}</p>
        <Link className="btn primary" href="/urunler">
          Ürünlere dön
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{productId ? "Ürünü düzenle" : "Yeni ürün"}</h1>
          <p className="page-sub">Stok, hareketlerden hesaplanır. Minimum, kritik uyarı içindir.</p>
        </div>
      </div>
      <form className="form" onSubmit={onSubmit}>
        {error ? <Alert title={error} detail={detail} /> : null}
        <div className="form-grid">
          <label className="field">
            <span>Ürün adı</span>
            <input value={name} onChange={(event) => setName(event.target.value)} maxLength={200} required />
          </label>
          <label className="field">
            <span>Stok kodu</span>
            <input value={sku} onChange={(event) => setSku(event.target.value)} maxLength={64} required />
          </label>
          <label className="field">
            <span>Barkod</span>
            <input value={barcode} onChange={(event) => setBarcode(event.target.value)} maxLength={64} inputMode="numeric" />
          </label>
          <label className="field">
            <span>Kategori</span>
            <input value={category} onChange={(event) => setCategory(event.target.value)} maxLength={80} list="categories" />
            <datalist id="categories">
              {(catalog.data?.categories ?? []).map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </label>
          <label className="field">
            <span>Birim</span>
            <input value={unit} onChange={(event) => setUnit(event.target.value)} maxLength={32} list="units" required />
            <datalist id="units">
              {UNITS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </label>
          <label className="field">
            <span>Raf / konum</span>
            <input value={location} onChange={(event) => setLocation(event.target.value)} maxLength={80} placeholder="Raf A-01" />
          </label>
          <label className="field">
            <span>Minimum stok</span>
            <input value={minStock} onChange={(event) => setMinStock(event.target.value)} inputMode="decimal" placeholder="Boş bırakılabilir" />
            <small>Doluysa stok bu değere inince kritik görünür. Boşsa uyarı olmaz.</small>
          </label>
          <label className="field wide">
            <span>Not</span>
            <textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={2000} rows={3} />
          </label>
        </div>
        <div className="form-actions">
          <Link className="btn ghost" href={productId ? `/urunler/${productId}` : "/urunler"}>
            Vazgeç
          </Link>
          <button className="btn primary" type="submit" disabled={busy}>
            {busy ? "Kaydediliyor…" : "Kaydet"}
          </button>
        </div>
      </form>
    </>
  );
}
