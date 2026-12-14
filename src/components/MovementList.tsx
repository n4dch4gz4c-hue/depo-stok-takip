"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { MoveType } from "@/lib/stock";
import type { MovementJson } from "@/lib/data";
import { useGet } from "./api";
import { MovementRow } from "./Dashboard";

type Payload = { movements: MovementJson[]; total: number };

export function MovementList() {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [type, setType] = useState<"" | MoveType>("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [limit, setLimit] = useState(40);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(q), 250);
    return () => window.clearTimeout(timer);
  }, [q]);

  const params = new URLSearchParams();
  if (debounced) params.set("q", debounced);
  if (type) params.set("type", type);
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  params.set("limit", String(limit));
  const query = params.toString();
  const { loading, error, data } = useGet<Payload>(`/api/movements?${query}`);
  const exportParams = new URLSearchParams(params);
  exportParams.delete("limit");

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Hareketler</h1>
          <p className="page-sub">Giriş, çıkış ve sayım düzeltmeleri.</p>
        </div>
        <div className="actions">
          <a className="btn ghost" href={`/api/export/movements?format=csv&${exportParams.toString()}`}>
            CSV
          </a>
          <a className="btn ghost" href={`/api/export/movements?format=xls&${exportParams.toString()}`}>
            Excel
          </a>
          <Link className="btn primary" href="/hareketler/yeni">
            Yeni hareket
          </Link>
        </div>
      </div>
      <div className="filters">
        <label className="field grow">
          <span>Ara</span>
          <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Ürün, kod, taraf, not" />
        </label>
        <label className="field">
          <span>Tür</span>
          <select value={type} onChange={(event) => setType(event.target.value as "" | MoveType)}>
            <option value="">Tümü</option>
            <option value="giris">Giriş</option>
            <option value="cikis">Çıkış</option>
            <option value="sayim">Sayım düzeltme</option>
          </select>
        </label>
        <label className="field">
          <span>Başlangıç</span>
          <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label className="field">
          <span>Bitiş</span>
          <input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        </label>
      </div>
      {error ? <p className="alert">{error}</p> : null}
      {loading && !data ? <p className="muted">Yükleniyor…</p> : null}
      {data && data.movements.length === 0 ? (
        <div className="empty">
          <h2>Hareket yok</h2>
          <p>Bu filtreye uyan kayıt bulunamadı.</p>
        </div>
      ) : null}
      {data && data.movements.length > 0 ? (
        <>
          <p className="muted count">
            {data.total} hareket{data.movements.length < data.total ? `, ${data.movements.length} tanesi listeleniyor` : ""}
          </p>
          <div className="list">
            {data.movements.map((movement) => (
              <MovementRow key={movement.id} movement={movement} />
            ))}
          </div>
          {data.movements.length < data.total ? (
            <button type="button" className="btn ghost" onClick={() => setLimit((value) => value + 40)}>
              Daha fazla göster
            </button>
          ) : null}
        </>
      ) : null}
    </>
  );
}
