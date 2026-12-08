"use client";

import { useEffect, useState } from "react";

export default function UtilityBar() {
  const [dateStr, setDateStr] = useState("");

  useEffect(() => {
    const now = new Date();
    const formatted = now.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    setDateStr(`${formatted} • Yogyakarta, Indonesia`);
  }, []);

  return (
    <div
      className="w-full text-sm"
      style={{ backgroundColor: "#291a0d", color: "#ebdecc" }}
    >
      <div
        className="flex items-center justify-between px-18 py-2"
        style={{ maxWidth: "1440px", margin: "0 auto", paddingLeft: "72px", paddingRight: "72px" }}
      >
        <span>{dateStr}</span>
        <div className="flex items-center gap-4">
          <span>
            Cuaca: Cerah{" "}
            <span style={{ color: "#f2a83b" }}>31°C</span>
          </span>
          <span>Bahasa: ID | EN</span>
          <a href="#" style={{ color: "#ebdecc" }}>
            Aksesibilitas
          </a>
        </div>
      </div>
    </div>
  );
}
