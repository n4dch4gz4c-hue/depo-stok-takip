import Link from "next/link";

export default function NotFound() {
  return (
    <div className="empty">
      <h1>Sayfa bulunamadı</h1>
      <p>Aradığınız sayfa yok.</p>
      <Link className="btn primary" href="/">
        Özete dön
      </Link>
    </div>
  );
}
