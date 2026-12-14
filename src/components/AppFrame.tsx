"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Today } from "./Today";

const LINKS = [
  { href: "/", label: "Özet" },
  { href: "/urunler", label: "Ürünler" },
  { href: "/hareketler", label: "Hareketler" },
  { href: "/yukle", label: "Yükle" },
];

function active(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppFrame({
  children,
  viewerLabel,
  stage,
}: {
  children: ReactNode;
  viewerLabel: string;
  stage: "production" | "preview";
}) {
  const pathname = usePathname();
  return (
    <div className="app">
      <aside className="nav">
        <Link href="/" className="nav-brand">
          <Mark />
          <span>
            <strong>Depo Stok</strong>
            <small>Takip</small>
          </span>
        </Link>
        <nav className="nav-links" aria-label="Ana menü">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className={active(pathname, link.href) ? "nav-link active" : "nav-link"}>
              {link.label}
            </Link>
          ))}
        </nav>
        <p className="who">{viewerLabel || "Misafir"}</p>
      </aside>
      <div className="main-col">
        {stage === "preview" ? (
          <p className="preview-banner">Önizleme: buradaki kayıtlar canlı depodan ayrı tutulur.</p>
        ) : null}
        <header className="topbar">
          <Link href="/" className="brand-mobile">
            <Mark />
            <span>Depo Stok</span>
          </Link>
          <p className="top-meta">
            <Today />
          </p>
          <p className="who mobile-who">{viewerLabel || "Misafir"}</p>
        </header>
        <main className="page">{children}</main>
      </div>
    </div>
  );
}

function Mark() {
  return (
    <svg className="mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#1f6b4a" />
      <path d="M8 14.2h16V24H8z" fill="#f4faf6" />
      <path d="M6.5 14.2 16 8l9.5 6.2" fill="none" stroke="#f0b27a" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}
