"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CATALOG_CATEGORIES } from "@/lib/catalog";
import { UNITS, istanbulDateInput, istanbulTimeInput } from "@/lib/format";
import { parseMilli, type MoveType } from "@/lib/stock";
import type { ProductJson } from "@/lib/data";
import { Alert } from "./Alert";
import { api, useGet } from "./api";

type LocalImage = { id: string; mime: string; data: string; preview: string };
type Draft = {
  key: string;
  name: string;
  quantity: string;
  unit: string;
  productId: string;
  category: string;
};
type Extracted = {
  date: string | null;
  reader: "grok" | "local";
  rows: { name: string; quantity: string; unit: string; productId: string; matchName: string; category: string }[];
};

function isoToTurkish(iso: string): string {
  const [year, month, day] = iso.split("-");
  if (!year || !month || !day) return "";
  return `${day}.${month}.${year}`;
}

async function compress(file: File): Promise<LocalImage | null> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return null;
  const scale = Math.min(1, 2800 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob) return null;
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return { id: crypto.randomUUID(), mime: "image/jpeg", data: btoa(binary), preview: URL.createObjectURL(blob) };
}

export function PhotoImport() {
  const router = useRouter();
  const catalog = useGet<{ products: ProductJson[] }>("/api/products");
  const [images, setImages] = useState<LocalImage[]>([]);
  const [rows, setRows] = useState<Draft[] | null>(null);
  const [reader, setReader] = useState<"grok" | "local" | "">("");
  const [day, setDay] = useState("");
  const [time, setTime] = useState("09:00");
  const [type, setType] = useState<MoveType>("giris");
  const [party, setParty] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState<"read" | "save" | "">("");

  const products = catalog.data?.products ?? [];

  async function addFiles(list: FileList | null) {
    if (!list) return;
    setError("");
    const next = [...images];
    for (const file of Array.from(list)) {
      if (next.length >= 6) break;
      const image = await compress(file);
      if (!image) {
        setError("Bu fotoğraf açılamadı. JPG olarak yeniden çekin.");
        continue;
      }
      next.push(image);
    }
    setImages(next);
    setRows(null);
  }

  async function readPhotos() {
    setBusy("read");
    setError("");
    setDetail("");
    const result = await api<Extracted>("/api/import/extract", {
      method: "POST",
      body: JSON.stringify({ images: images.map((image) => ({ mime: image.mime, data: image.data })) }),
    });
    setBusy("");
    if (!result.ok) {
      setError(result.error);
      setDetail(result.detail ?? "");
      return;
    }
    setReader(result.data.reader);
    setDay(result.data.date ? isoToTurkish(result.data.date) : istanbulDateInput());
    setTime((current) => current || istanbulTimeInput());
    setRows(
      result.data.rows.map((row) => ({
        key: crypto.randomUUID(),
        name: row.name,
        quantity: row.quantity,
        unit: row.unit || "adet",
        productId: row.productId,
        category: row.category || "Genel",
      })),
    );
    if (result.data.rows.length === 0) {
      setError("Miktarı yazılı satır bulunamadı. Boş hücreler atlanır. Satır ekleyebilir veya fotoğrafı yeniden çekebilirsiniz.");
    }
  }

  function update(key: string, patch: Partial<Draft>) {
    setRows((current) => current?.map((row) => (row.key === key ? { ...row, ...patch } : row)) ?? current);
  }

  const invalid = useMemo(() => {
    if (!rows) return true;
    return rows.some((row) => {
      const milli = parseMilli(row.quantity);
      if (!row.name.trim() || !row.unit.trim() || milli == null) return true;
      if (type === "giris" && milli <= 0) return true;
      return false;
    });
  }, [rows, type]);

  async function save() {
    if (!rows || invalid) return;
    setBusy("save");
    setError("");
    setDetail("");
    const result = await api<{ count: number }>("/api/import/save", {
      method: "POST",
      body: JSON.stringify({
        type,
        happenedAt: `${day} ${time || "09:00"}`,
        party,
        note,
        images: images.map((image) => ({ mime: image.mime, data: image.data })),
        rows: rows.map((row) => ({
          name: row.name,
          quantity: row.quantity,
          unit: row.unit,
          productId: row.productId,
          category: row.category,
        })),
      }),
    });
    setBusy("");
    if (!result.ok) {
      setError(result.error);
      setDetail(result.detail ?? "");
      return;
    }
    router.push("/hareketler");
    router.refresh();
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Fotoğraftan liste</h1>
          <p className="page-sub">Fişin fotoğrafını çekin. Basılı adlar ve el yazısı miktarlar tabloya dökülür, kaydetmeden önce düzeltirsiniz.</p>
        </div>
      </div>
      {error ? <Alert title={error} detail={detail} /> : null}
      <section className="form">
        <div className="actions wrap">
          <label className="btn primary file-btn">
            Fotoğraf çek
            <input type="file" accept="image/*" capture="environment" onChange={(event) => void addFiles(event.target.files)} />
          </label>
          <label className="btn ghost file-btn">
            Galeriden seç
            <input type="file" accept="image/*" multiple onChange={(event) => void addFiles(event.target.files)} />
          </label>
        </div>
        {images.length > 0 ? (
          <div className="photo-grid">
            {images.map((image) => (
              <figure key={image.id}>
                <img src={image.preview} alt="Yüklenen fiş" />
                <button
                  type="button"
                  onClick={() => {
                    setImages((current) => current.filter((item) => item.id !== image.id));
                    setRows(null);
                  }}
                >
                  Kaldır
                </button>
              </figure>
            ))}
          </div>
        ) : (
          <p className="muted">Birden fazla sayfa varsa hepsini ekleyin. Miktarı boş satırlar atlanır.</p>
        )}
        <button className="btn primary" type="button" disabled={images.length === 0 || busy === "read"} onClick={() => void readPhotos()}>
          {busy === "read" ? "Okunuyor…" : "Listeyi oku"}
        </button>
      </section>

      {rows ? (
        <section className="section">
          <div className="section-head">
            <h2>Kontrol</h2>
          </div>
          {reader === "local" ? (
            <p className="note">xAI anahtarı tanımlı değil. Bu okuma yerel. Anahtar eklenince el yazısı Grok ile okunur.</p>
          ) : null}
          {reader === "grok" ? <p className="success">Grok listeyi okudu. Kaydetmeden önce kontrol edin.</p> : null}
          <div className="form">
            <div className="type-switch" role="radiogroup" aria-label="Hareket türü">
              <button type="button" role="radio" aria-checked={type === "giris"} className={type === "giris" ? "on giris" : "giris"} onClick={() => setType("giris")}>
                Giriş
              </button>
              <button type="button" role="radio" aria-checked={type === "sayim"} className={type === "sayim" ? "on sayim" : "sayim"} onClick={() => setType("sayim")}>
                Sayım
              </button>
            </div>
            <div className="form-grid">
              <label className="field">
                <span>Tarih</span>
                <input value={day} onChange={(event) => setDay(event.target.value)} inputMode="numeric" placeholder="14.12.2026" />
              </label>
              <label className="field">
                <span>Saat</span>
                <input value={time} onChange={(event) => setTime(event.target.value)} inputMode="numeric" placeholder="09:00" />
              </label>
              <label className="field">
                <span>{type === "giris" ? "Tedarikçi" : "İlgili kişi"}</span>
                <input value={party} onChange={(event) => setParty(event.target.value)} maxLength={200} />
              </label>
              <label className="field">
                <span>Not</span>
                <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={1800} />
              </label>
            </div>
            <div className="list">
              {rows.map((row) => (
                <article key={row.key} className="review-card">
                  <label className="field">
                    <span>Ürün</span>
                    <input value={row.name} onChange={(event) => update(row.key, { name: event.target.value })} maxLength={200} />
                  </label>
                  <div className="review-line">
                    <label className="field">
                      <span>{type === "sayim" ? "Sayılan" : "Miktar"}</span>
                      <input value={row.quantity} onChange={(event) => update(row.key, { quantity: event.target.value })} inputMode="decimal" />
                    </label>
                    <label className="field">
                      <span>Birim</span>
                      <input value={row.unit} list="import-units" onChange={(event) => update(row.key, { unit: event.target.value })} maxLength={32} />
                    </label>
                  </div>
                  <label className="field">
                    <span>Eşleşme</span>
                    <select
                      value={row.productId}
                      onChange={(event) => {
                        const product = products.find((item) => item.id === event.target.value);
                        update(row.key, {
                          productId: event.target.value,
                          category: product?.category || row.category,
                        });
                      }}
                    >
                      <option value="">Yeni ürün olarak ekle</option>
                      {products.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {row.productId !== "" && products.find((item) => item.id === row.productId)?.unit !== row.unit ? (
                    <small>Fişteki birim {row.unit}. Kayıtlı ürün birimi {products.find((item) => item.id === row.productId)?.unit}.</small>
                  ) : null}
                  {row.productId === "" ? (
                    <label className="field">
                      <span>Kategori</span>
                      <input value={row.category} list="import-categories" onChange={(event) => update(row.key, { category: event.target.value })} maxLength={80} />
                    </label>
                  ) : null}
                  <button type="button" className="btn ghost small" onClick={() => setRows((current) => current?.filter((item) => item.key !== row.key) ?? current)}>
                    Satırı sil
                  </button>
                </article>
              ))}
            </div>
            <datalist id="import-units">
              {UNITS.map((unit) => (
                <option key={unit} value={unit} />
              ))}
            </datalist>
            <datalist id="import-categories">
              {CATALOG_CATEGORIES.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
            <button
              type="button"
              className="btn ghost"
              onClick={() =>
                setRows((current) => [
                  ...(current ?? []),
                  { key: crypto.randomUUID(), name: "", quantity: "", unit: "adet", productId: "", category: "Genel" },
                ])
              }
            >
              Satır ekle
            </button>
            <div className="form-actions">
              <Link className="btn ghost" href="/urunler">
                Vazgeç
              </Link>
              <button className="btn primary" type="button" disabled={invalid || rows.length === 0 || busy === "save"} onClick={() => void save()}>
                {busy === "save" ? "Kaydediliyor…" : `${rows.length} satırı kaydet`}
              </button>
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
