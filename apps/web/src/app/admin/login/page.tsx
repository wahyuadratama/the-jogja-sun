"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { adminLogin, saveToken } from "@/lib/admin-api";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await adminLogin(email, password);
      saveToken(result.token);
      router.push("/admin");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Login gagal");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#fff9f2",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "400px",
          backgroundColor: "white",
          borderRadius: "12px",
          padding: "40px 32px",
          boxShadow: "0 8px 24px rgba(41, 26, 13, 0.08)",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: "32px" }}>
          <h1
            style={{
              fontFamily: "var(--font-playfair-display)",
              fontWeight: 900,
              fontSize: "28px",
              color: "#472b12",
              marginBottom: "8px",
            }}
          >
            The Jogja Sun
          </h1>
          <p
            style={{
              fontFamily: "var(--font-plus-jakarta-sans)",
              fontSize: "14px",
              color: "#73695e",
            }}
          >
            Panel Admin
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: "20px" }}>
            <label
              htmlFor="email"
              style={{
                display: "block",
                fontFamily: "var(--font-plus-jakarta-sans)",
                fontSize: "14px",
                fontWeight: 600,
                color: "#472b12",
                marginBottom: "6px",
              }}
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={{
                width: "100%",
                padding: "12px 16px",
                border: "1px solid #e5e0da",
                borderRadius: "8px",
                fontFamily: "var(--font-plus-jakarta-sans)",
                fontSize: "15px",
                color: "#211c17",
                backgroundColor: "#fff9f2",
                outline: "none",
              }}
              placeholder="admin@example.com"
            />
          </div>

          <div style={{ marginBottom: "24px" }}>
            <label
              htmlFor="password"
              style={{
                display: "block",
                fontFamily: "var(--font-plus-jakarta-sans)",
                fontSize: "14px",
                fontWeight: 600,
                color: "#472b12",
                marginBottom: "6px",
              }}
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={{
                width: "100%",
                padding: "12px 16px",
                border: "1px solid #e5e0da",
                borderRadius: "8px",
                fontFamily: "var(--font-plus-jakarta-sans)",
                fontSize: "15px",
                color: "#211c17",
                backgroundColor: "#fff9f2",
                outline: "none",
              }}
              placeholder="••••••••"
            />
          </div>

          {error && (
            <div
              style={{
                padding: "12px 16px",
                backgroundColor: "#ffedde",
                border: "1px solid #f5d9c0",
                borderRadius: "8px",
                marginBottom: "20px",
              }}
            >
              <p
                style={{
                  fontFamily: "var(--font-plus-jakarta-sans)",
                  fontSize: "14px",
                  color: "#e8590d",
                  margin: 0,
                }}
              >
                {error}
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: "100%",
              padding: "14px",
              backgroundColor: "#e8590d",
              color: "white",
              border: "none",
              borderRadius: "8px",
              fontFamily: "var(--font-plus-jakarta-sans)",
              fontSize: "15px",
              fontWeight: 600,
              cursor: loading ? "not-allowed" : "pointer",
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? "Memproses..." : "Masuk"}
          </button>
        </form>

        <div
          style={{
            marginTop: "24px",
            paddingTop: "20px",
            borderTop: "1px solid #f0ebe5",
            textAlign: "center",
          }}
        >
          <Link
            href="/"
            style={{
              fontFamily: "var(--font-plus-jakarta-sans)",
              fontSize: "14px",
              color: "#73695e",
              textDecoration: "none",
            }}
          >
            ← Kembali ke beranda
          </Link>
        </div>
      </div>
    </div>
  );
}
