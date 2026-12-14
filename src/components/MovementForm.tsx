"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  formatMilli,
  istanbulDateInput,
  istanbulTimeInput,
  milliToInput,
  parseHappenedAt,
  partyLabel,
  quantityLabel,
  TYPE_LABEL,
} from "@/lib/format";
import { negativeDetail } from "@/lib/messages";
import { parseMilli, replay, shortfall, type MoveType, type StockMove } from "@/lib/stock";
import type { MovementJson, ProductJson } from "@/lib/data";
import { Alert } from "./Alert";
import { api, useGet } from "./api";

type Catalog = { products: ProductJson[] };
type ProductPayload = { product: ProductJson; movements: MovementJson[] };

const TYPES: MoveType[] = ["giris", "cikis", "sayim"];

export function MovementForm({
  presetProductId = "",
  presetType = "giris",
  initial,
}: {
  presetProductId?: string;
  presetType?: MoveType;
  initial?: MovementJson;
}) {
  const router = useRouter();
  const catalog = useGet<Catalog>("/api/products");
  const [productId, setProductId] = useState(initial?.productId ?? presetProductId);
  const [type, setType] = useState<MoveType>(initial?.type ?? presetType);
  const [quantity, setQuantity] = useState(initial ? milliToInput(initial.quantityMilli) : "");
  const [day, setDay] = useState(initial ? istanbulDateInput(new Date(initial.happenedAt)) : "");
  const [time, setTime] = useState(initial ? istanbulTimeInput(new Date(initial.happenedAt)) : "");
  const [party, setParty] = useState(initial?.party ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);
  const productState = useGet<ProductPayload>(productId ? `/api/products/${productId}` : null);

  useEffect(() => {
    if (initial) return;
    setDay((current) => current || istanbulDateInput());
    setTime((current) => current || istanbulTimeInput());
  }, [initial]);

  const products = catalog.data?.products ?? [];
  const selected = products.find((product) => product.id === productId) ?? productState.data?.product;
  const filtered = products.filter((product) => {
    const needle = query.trim().toLocaleLowerCase("tr-TR");
    if (!needle) return true;
    return [product.name, product.sku, product.barcode ?? "", product.location].some((value) =>
      value.toLocaleLowerCase("tr-TR").includes(needle),
    );
  });
  const visibleProducts = filtered.slice(0, 8);
  const pickerProducts =
    selected && !visibleProducts.some((product) => product.id === selected.id)
      ? [selected, ...visibleProducts].slice(0, 8)
      : visibleProducts;

  const preview = useMemo(() => {
    if (!selected || !productState.data || productState.data.product.id !== selected.id) return null;
    const milli = parseMilli(quantity);
    const when = parseHappenedAt(`${day} ${time}`);
    if (quantity.trim() !== "" && milli == null) return { kind: "invalid" as const };
    if ((day.trim() !== "" || time.trim() !== "") && !when) return { kind: "invalid" as const };
    if (milli == null || !when) return null;
    if (type !== "sayim" && milli <= 0) return { kind: "zero" as const };
    const base: StockMove[] = productState.data.movements
      .filter((movement) => movement.id !== initial?.id)
      .map((movement) => ({
        id: movement.id,
        type: movement.type,
        milli: movement.quantityMilli,
        happenedAt: Date.parse(movement.happenedAt),
        createdAt: Date.parse(movement.createdAt),
      }));
    const draft: StockMove = {
      id: initial?.id ?? "draft",
      type,
      milli,
      happenedAt: when.getTime(),
      createdAt: initial ? Date.parse(initial.createdAt) : Date.now(),
    };
    const moves = [...base, draft];
    const gap = shortfall(moves);
    if (gap) {
      return { kind: "negative" as const, detail: negativeDetail(gap, selected.unit, draft.id, "save") };
    }
    return { kind: "ok" as const, stock: replay(moves).stockMilli };
  }, [day, time, initial, productState.data, quantity, selected, type]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (preview?.kind !== "ok" || !productId) return;
    setBusy(true);
    setError("");
    setDetail("");
    const result = await api<{ movement: MovementJson }>(initial ? `/api/movements/${initial.id}` : "/api/movements", {
      method: initial ? "PATCH" : "POST",
      body: JSON.stringify({ productId, type, quantity, happenedAt: `${day} ${time}`, note, party }),
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      setDetail(result.detail ?? "");
      return;
    }
    router.push(`/urunler/${result.data.movement.productId}?kaydedildi=1`);
    router.refresh();
  }

  const blocked = preview?.kind !== "ok";

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{initial ? "Hareketi düzenle" : "Yeni hareket"}</h1>
          <p className="page-sub">Çıkış, eldeki stoğun altına inemez.</p>
        </div>
      </div>
      <form className="form" onSubmit={onSubmit}>
        {error ? <Alert title={error} detail={detail} /> : null}
        <div className="type-switch" role="radiogroup" aria-label="Hareket türü">
          {TYPES.map((item) => (
            <button
              key={item}
              type="button"
              role="radio"
              aria-checked={type === item}
              className={type === item ? `on ${item}` : item}
              onClick={() => setType(item)}
            >
              {TYPE_LABEL[item]}
            </button>
          ))}
        </div>
        <label className="field">
          <span>Ürün</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ad, stok kodu veya barkod" />
        </label>
        <div className="picker" role="listbox" aria-label="Ürün seç">
          {pickerProducts.map((product) => (
            <button
              key={product.id}
              type="button"
              className={product.id === productId ? "picker-item on" : "picker-item"}
              onClick={() => setProductId(product.id)}
            >
              <span>{product.name}</span>
              <small>
                {product.sku} · {formatMilli(product.stockMilli)} {product.unit}
                {product.location ? ` · ${product.location}` : ""}
              </small>
            </button>
          ))}
          {pickerProducts.length === 0 ? <p className="muted">Ürün bulunamadı.</p> : null}
        </div>
        <div className="form-grid">
          <label className="field">
            <span>{quantityLabel(type)}</span>
            <input value={quantity} onChange={(event) => setQuantity(event.target.value)} inputMode="decimal" placeholder="Örn. 12 veya 1,5" required />
            {type === "sayim" ? <small>Depodaki gerçek miktar. Stok bu değere çekilir.</small> : <small>Ondalık için virgül kullanın.</small>}
          </label>
          <label className="field">
            <span>Tarih</span>
            <input value={day} onChange={(event) => setDay(event.target.value)} inputMode="numeric" placeholder="14.12.2026" required />
            <small>Gün.ay.yıl. Saat Europe/Istanbul olarak kaydedilir.</small>
          </label>
          <label className="field">
            <span>Saat</span>
            <input value={time} onChange={(event) => setTime(event.target.value)} inputMode="numeric" placeholder="16:30" required />
          </label>
          <label className="field">
            <span>{partyLabel(type)}</span>
            <input value={party} onChange={(event) => setParty(event.target.value)} maxLength={200} />
          </label>
          <label className="field">
            <span>Not</span>
            <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={2000} />
          </label>
        </div>
        {preview?.kind === "negative" ? <Alert title="Stok eksiye düşemez" detail={preview.detail} /> : null}
        {preview?.kind === "zero" ? <Alert title="Miktar sıfırdan büyük olmalı." /> : null}
        {preview?.kind === "invalid" ? <Alert title="Miktar veya tarih geçersiz. Tarih 14.12.2026, saat 16:30 biçimindedir." /> : null}
        {preview?.kind === "ok" && selected ? (
          <p className="preview-box">
            İşlem sonrası stok: <strong>{formatMilli(preview.stock)} {selected.unit}</strong>
          </p>
        ) : null}
        <div className="form-actions">
          <Link className="btn ghost" href={productId ? `/urunler/${productId}` : "/hareketler"}>
            Vazgeç
          </Link>
          <button className="btn primary" type="submit" disabled={busy || blocked}>
            {busy ? "Kaydediliyor…" : type === "giris" ? "Girişi kaydet" : type === "cikis" ? "Çıkışı kaydet" : "Sayımı kaydet"}
          </button>
        </div>
      </form>
    </>
  );
}
