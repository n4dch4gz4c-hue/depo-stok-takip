"use client";

import Link from "next/link";
import type { MovementJson } from "@/lib/data";
import { useGet } from "./api";
import { MovementForm } from "./MovementForm";

export function EditMovement({ id }: { id: string }) {
  const state = useGet<{ movement: MovementJson }>(`/api/movements/${id}`);
  if (state.loading && !state.data) return <p className="muted">Yükleniyor…</p>;
  if (!state.data) {
    return (
      <div className="empty">
        <h1>Hareket bulunamadı</h1>
        <p>{state.error || "Bu kayıt yok."}</p>
        <Link className="btn primary" href="/hareketler">
          Hareketlere dön
        </Link>
      </div>
    );
  }
  return <MovementForm initial={state.data.movement} />;
}
