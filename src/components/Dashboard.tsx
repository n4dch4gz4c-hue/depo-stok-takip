"use client";

import Link from "next/link";
import { TYPE_LABEL, formatMilli, formatSignedMilli, formatDateTime } from "@/lib/format";
import type { MovementJson, ProductJson } from "@/lib/data";
import { useGet } from "./api";

type DashboardData = {
  productCount: number;
  criticalCount: number;
  stockedCount: number;
  byUnit: { unit: string; milli: number }[];
  critical: ProductJson[];
  recent: MovementJson[];
};

export function Dashboard() {
  const { loading, error, data, reload } = useGet<DashboardData>("/api/dashboard");
  if (loading && !data) return <p className="muted">Yükleniyor…</p>;
  if (!data) {
    return (
      <div className="empty">
        <h1>Özet açılmadı</h1>
        <p>{error || "Veriler yüklenemedi."}</p>
        <button type="button" className="btn primary" onClick={() => void reload()}>
          Yeniden dene
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Özet</h1>
          <p className="page-sub">Eldeki stok, kritik ürünler ve son hareketler.</p>
        </div>
        <div className="actions">
          <Link className="btn primary" href="/hareketler/yeni?tur=giris">
            Stok girişi
          </Link>
          <Link className="btn ghost" href="/hareketler/yeni?tur=cikis">
            Stok çıkışı
          </Link>
          <Link className="btn ghost" href="/hareketler/yeni?tur=sayim">
            Sayım
          </Link>
          <Link className="btn ghost" href="/yukle">
            Fotoğraftan yükle
          </Link>
        </div>
      </div>

      <section className="stats" aria-label="Sayılar">
        <article className="stat">
          <span>Toplam ürün</span>
          <b>{data.productCount}</b>
        </article>
        <article className="stat">
          <span>Stoklu ürün</span>
          <b>{data.stockedCount}</b>
        </article>
        <article className={data.criticalCount > 0 ? "stat warn" : "stat"}>
          <span>Kritik stok</span>
          <b>{data.criticalCount}</b>
        </article>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Toplam stok</h2>
        </div>
        {data.byUnit.length === 0 ? (
          <p className="muted">Henüz stok yok.</p>
        ) : (
          <div className="unit-row">
            {data.byUnit.map((item) => (
              <span key={item.unit} className="chip">
                <strong>{formatMilli(item.milli)}</strong> {item.unit}
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Kritik stok</h2>
          <Link href="/urunler?kritik=1">Tümünü gör</Link>
        </div>
        {data.critical.length === 0 ? (
          <p className="muted">Minimumun altında ürün yok.</p>
        ) : (
          <div className="list">
            {data.critical.map((product) => (
              <ProductRow key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Son hareketler</h2>
          <Link href="/hareketler">Geçmiş</Link>
        </div>
        {data.recent.length === 0 ? (
          <p className="muted">Henüz hareket yok.</p>
        ) : (
          <div className="list">
            {data.recent.map((movement) => (
              <MovementRow key={movement.id} movement={movement} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export function ProductRow({ product }: { product: ProductJson }) {
  const ratio = product.minStockMilli > 0 ? Math.max(0, Math.min(100, (product.stockMilli / product.minStockMilli) * 100)) : 0;
  return (
    <Link href={`/urunler/${product.id}`} className={product.critical ? "item critical" : "item"}>
      <div className="item-main">
        <div className="item-title">
          {product.name}
          {product.critical ? <span className="badge critical">Kritik</span> : null}
        </div>
        <div className="item-meta">
          <span className="sku">{product.sku}</span>
          {product.location ? <span className="loc">{product.location}</span> : null}
          {product.category ? <span>{product.category}</span> : null}
        </div>
        {product.minStockMilli > 0 ? (
          <span className="meter" aria-hidden="true">
            <span style={{ width: `${ratio}%` }} />
          </span>
        ) : null}
      </div>
      <div className="item-stock">
        <b>{formatMilli(product.stockMilli)}</b>
        <span>{product.unit}</span>
        {product.minStockMilli > 0 ? <small>min {formatMilli(product.minStockMilli)}</small> : null}
      </div>
    </Link>
  );
}

export function MovementRow({ movement }: { movement: MovementJson }) {
  return (
    <Link href={`/urunler/${movement.productId}`} className="item">
      <div className="item-main">
        <div className="item-title">
          <span className={`badge ${movement.type}`}>{TYPE_LABEL[movement.type]}</span>
          {movement.productName}
        </div>
        <div className="item-meta">
          <span>{formatDateTime(movement.happenedAt)}</span>
          <span>{movement.actorName}</span>
          {movement.party ? <span>{movement.party}</span> : null}
          {movement.note ? <span>{movement.note}</span> : null}
        </div>
      </div>
      <div className="item-stock">
        {movement.type === "sayim" ? (
          <>
            <b>{formatMilli(movement.quantityMilli)}</b>
            <span>{movement.unit}</span>
            <small>fark {formatSignedMilli(movement.deltaMilli)}</small>
          </>
        ) : (
          <>
            <b>{formatSignedMilli(movement.deltaMilli)}</b>
            <span>{movement.unit}</span>
          </>
        )}
      </div>
    </Link>
  );
}
