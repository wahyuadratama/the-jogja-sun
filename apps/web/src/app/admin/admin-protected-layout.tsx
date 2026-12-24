"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { getToken, clearToken, getCurrentRole } from "@/lib/admin-api";

export default function AdminProtectedLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    const token = getToken();
    if (!token) {
      router.push("/admin/login");
    } else {
      setIsAuthenticated(true);
      setRole(getCurrentRole());
    }
  }, [router]);

  const handleLogout = () => {
    clearToken();
    router.push("/admin/login");
  };

  // Don't render anything until we know auth status
  if (!mounted || isAuthenticated === null) {
    return null;
  }

  // If not authenticated, don't render (already redirected)
  if (!isAuthenticated) {
    return null;
  }

  return (
    <div style={{ backgroundColor: "#fff9f2", minHeight: "100vh" }}>
      <header
        style={{
          backgroundColor: "white",
          borderBottom: "2px solid #e8590d",
          padding: "16px 0",
        }}
      >
        <div
          style={{
            maxWidth: "1440px",
            margin: "0 auto",
            paddingLeft: "72px",
            paddingRight: "72px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <h1
              style={{
                fontFamily: "var(--font-playfair-display)",
                fontWeight: 900,
                fontSize: "24px",
                color: "#472b12",
              }}
            >
              The Jogja Sun
            </h1>
            <span
              style={{
                fontFamily: "var(--font-plus-jakarta-sans)",
                fontSize: "12px",
                color: "#73695e",
                backgroundColor: "#ffedde",
                padding: "2px 8px",
                borderRadius: "4px",
              }}
            >
              Admin
            </span>
          </div>
          <nav style={{ display: "flex", alignItems: "center", gap: "20px" }} aria-label="Navigasi admin">
            {[
              { label: "Dashboard", href: "/admin", match: pathname === "/admin" },
              { label: "Berita", href: "/admin/berita", match: pathname.startsWith("/admin/berita") },
              { label: "Kategori", href: "/admin/kategori", match: pathname.startsWith("/admin/kategori") },
              ...(role === "admin"
                ? [{ label: "Pengguna", href: "/admin/pengguna", match: pathname.startsWith("/admin/pengguna") }]
                : []),
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                style={{
                  fontFamily: "var(--font-plus-jakarta-sans)",
                  fontSize: "14px",
                  fontWeight: item.match ? 800 : 600,
                  color: item.match ? "#e8590d" : "#211c17",
                  textDecoration: "none",
                }}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <button
            onClick={handleLogout}
            style={{
              fontFamily: "var(--font-plus-jakarta-sans)",
              fontSize: "14px",
              color: "#e8590d",
              background: "none",
              border: "1px solid #e8590d",
              borderRadius: "6px",
              padding: "6px 12px",
              cursor: "pointer",
            }}
          >
            Keluar
          </button>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
