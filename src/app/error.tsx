"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="empty">
      <h1>Bir şeyler ters gitti</h1>
      <p>Sayfa yüklenemedi. Yeniden deneyin.</p>
      <button type="button" className="btn primary" onClick={() => reset()}>
        Yeniden dene
      </button>
    </div>
  );
}
