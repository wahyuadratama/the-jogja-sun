"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getToken, clearToken } from "@/lib/admin-api";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const token = getToken();
    if (!token) {
      router.push("/admin/login");
    }
  }, [router]);

  const handleLogout = () => {
    clearToken();
    router.push("/admin/login");
  };

  if (!mounted) return null;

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
