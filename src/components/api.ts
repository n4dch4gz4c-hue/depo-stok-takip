"use client";

import { useCallback, useEffect, useState } from "react";

export type ApiFail = { ok: false; status: number; error: string; detail?: string; code?: string };

export async function api<T>(url: string, init?: RequestInit): Promise<{ ok: true; data: T } | ApiFail> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        accept: "application/json",
        ...(init?.body ? { "content-type": "application/json" } : {}),
        ...init?.headers,
      },
    });
  } catch {
    return { ok: false, status: 0, error: "Bağlantı kurulamadı." };
  }
  const body = (await response.json().catch(() => ({}))) as T & { error?: string; detail?: string; code?: string };
  if (!response.ok) {
    if (response.status === 401) return { ok: false, status: 401, error: "Oturum doğrulanamadı." };
    const message = body.error && body.error !== "unauthorized" && body.error !== "forbidden" ? body.error : "İşlem tamamlanamadı.";
    return { ok: false, status: response.status, error: message, detail: body.detail, code: body.code };
  }
  return { ok: true, data: body };
}

export function useGet<T>(url: string | null) {
  const [loading, setLoading] = useState(Boolean(url));
  const [error, setError] = useState("");
  const [data, setData] = useState<T | null>(null);

  const reload = useCallback(async () => {
    if (!url) return;
    setLoading(true);
    setError("");
    const result = await api<T>(url);
    if (!result.ok) {
      setError(result.detail ? `${result.error} ${result.detail}` : result.error);
      setLoading(false);
      return;
    }
    setData(result.data);
    setLoading(false);
  }, [url]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { loading, error, data, reload, setData };
}
