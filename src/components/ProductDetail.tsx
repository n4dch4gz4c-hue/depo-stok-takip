"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { formatDateTime, formatMilli, formatSignedMilli, TYPE_LABEL } from "@/lib/format";
import type { MovementJson, ProductJson } from "@/lib/data";
import { api, useGet } from "./api";
import { ConfirmDialog } from "./Confirm";

type Payload = { product: ProductJson; movements: MovementJson[] };

export function ProductDetail({ id }: { id: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const saved = params.get("kaydedildi") === "1";
  const { loading, error, data, reload } = useGet<Payload>(`/api/products/${id}`);
  const [confirmProduct, setConfirmProduct] = useState(false);
  const [confirmMovement, setConfirmMovement] = useState<MovementJson | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  async function removeProduct() {
    setBusy(true);
    setDeleteError("");
    const result = await api(`/api/products/${id}`, { method: "DELETE" });
    setBusy(false);
    if (!result.ok) {
      setDeleteError(result.detail ? `${result.error} ${result.detail}` : result.error);
      return;
    }
    router.push("/urunler");
    router.refresh();
  }

  async function removeMovement() {
    if (!confirmMovement) return;
    setBusy(true);
    setDeleteError("");
    const result = await api(`/api/movements/${confirmMovement.id}`, { method: "DELETE" });
    setBusy(false);
    if (!result.ok) {
      setDeleteError(result.detail ? `${result.error} ${result.detail}` : result.error);
      return;
    }
    setConfirmMovement(null);
    await reload();
  }

  if (loading && !data) return <p className="muted">Yükleniyor…</p>;
  if (!data) {
    return (
      <div className="empty">
        <h1>Ürün bulunamadı</h1>
        <p>{error || "Bu kayıt yok."}</p>
        <Link className="btn primary" href="/urunler">
          Ürünlere dön
        </Link>
      </div>
    );
  }

  const { product, movements } = data;
  return (
    <>
      <p className="back">
        <Link href="/urunler">Ürünler</Link>
      </p>
      {saved ? <p className="success">Kaydedildi.</p> : null}
      <section className={product.critical ? "hero critical" : "hero"}>
        <div>
          <h1 className="page-title">{product.name}</h1>
          <div className="item-meta">
            <span className="sku">{product.sku}</span>
            {product.barcode ? <span>{product.barcode}</span> : null}
            {product.location ? <span className="loc">{product.location}</span> : null}
            {product.category ? <span>{product.category}</span> : null}
          </div>
          {product.critical ? <p className="badge critical">Kritik stok</p> : null}
        </div>
        <div className="hero-stock">
          <b>{formatMilli(product.stockMilli)}</b>
          <span>{product.unit}</span>
          <small>{product.minStockMilli > 0 ? `minimum ${formatMilli(product.minStockMilli)}` : "minimum yok"}</small>
        </div>
      </section>
      {product.notes ? <p className="note">{product.notes}</p> : null}
      <div className="actions wrap">
        <Link className="btn primary" href={`/hareketler/yeni?urun=${product.id}&tur=giris`}>
          Giriş
        </Link>
        <Link className="btn ghost" href={`/hareketler/yeni?urun=${product.id}&tur=cikis`}>
          Çıkış
        </Link>
        <Link className="btn ghost" href={`/hareketler/yeni?urun=${product.id}&tur=sayim`}>
          Sayım
        </Link>
        <Link className="btn ghost" href={`/urunler/${product.id}/duzenle`}>
          Düzenle
        </Link>
        <button type="button" className="btn danger" onClick={() => { setDeleteError(""); setConfirmProduct(true); }}>
          Sil
        </button>
      </div>
      <section className="section">
        <div className="section-head">
          <h2>Hareket geçmişi</h2>
        </div>
        {movements.length === 0 ? <p className="muted">Bu üründe henüz hareket yok.</p> : null}
        <div className="list">
          {movements.map((movement) => (
            <article key={movement.id} className="item static">
              <div className="item-main">
                <div className="item-title">
                  <span className={`badge ${movement.type}`}>{TYPE_LABEL[movement.type]}</span>
                  {formatDateTime(movement.happenedAt)}
                </div>
                <div className="item-meta">
                  <span>{movement.actorName}</span>
                  {movement.party ? <span>{movement.party}</span> : null}
                  {movement.note ? <span>{movement.note}</span> : null}
                  <span>sonra {formatMilli(movement.stockAfterMilli)} {product.unit}</span>
                  {movement.importId ? (
                    <a href={`/api/imports/${movement.importId}/images/0`} target="_blank" rel="noreferrer">
                      Kaynak fotoğraf
                    </a>
                  ) : null}
                </div>
                <div className="row-actions">
                  <Link href={`/hareketler/${movement.id}/duzenle`}>Düzenle</Link>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError("");
                      setConfirmMovement(movement);
                    }}
                  >
                    Sil
                  </button>
                </div>
              </div>
              <div className="item-stock">
                {movement.type === "sayim" ? (
                  <>
                    <b>{formatMilli(movement.quantityMilli)}</b>
                    <span>{product.unit}</span>
                    <small>fark {formatSignedMilli(movement.deltaMilli)}</small>
                  </>
                ) : (
                  <>
                    <b>{formatSignedMilli(movement.deltaMilli)}</b>
                    <span>{product.unit}</span>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
      {confirmProduct ? (
        <ConfirmDialog
          title="Ürün silinsin mi?"
          body={`“${product.name}” ve bu ürüne ait tüm stok hareketleri silinir. Bu işlem geri alınamaz.`}
          confirmLabel="Ürünü sil"
          busy={busy}
          error={deleteError}
          onClose={() => setConfirmProduct(false)}
          onConfirm={() => void removeProduct()}
        />
      ) : null}
      {confirmMovement ? (
        <ConfirmDialog
          title="Hareket silinsin mi?"
          body="Stok yeniden hesaplanır. Silme, sonraki bir çıkışı eksiye düşürürse işlem durur."
          confirmLabel="Hareketi sil"
          busy={busy}
          error={deleteError}
          onClose={() => setConfirmMovement(null)}
          onConfirm={() => void removeMovement()}
        />
      ) : null}
    </>
  );
}
