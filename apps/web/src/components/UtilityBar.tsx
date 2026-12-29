"use client";

import { useEffect, useState } from "react";

function weatherLabel(code: number): string {
  if (code === 0) return "Cerah";
  if (code === 1 || code === 2) return "Cerah berawan";
  if (code === 3) return "Berawan";
  if (code === 45 || code === 48) return "Kabut";
  if (code === 51 || code === 53 || code === 55 || code === 56 || code === 57) return "Gerimis";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "Hujan";
  if (code === 95 || code === 96 || code === 99) return "Hujan petir";
  return "—";
}

export default function UtilityBar() {
  const [dateStr, setDateStr] = useState("");
  const [weather, setWeather] = useState<string | null>(null);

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

  useEffect(() => {
    const controller = new AbortController();
    fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=-7.7956&longitude=110.3695&current=temperature_2m,weather_code&timezone=Asia%2FJakarta",
      { signal: controller.signal },
    )
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`Cuaca error ${res.status}`))))
      .then((data: { current?: { temperature_2m?: number; weather_code?: number } }) => {
        const temp = data.current?.temperature_2m;
        const code = data.current?.weather_code;
        if (typeof temp === "number" && typeof code === "number") {
          setWeather(`${weatherLabel(code)} ${Math.round(temp)}°C`);
        }
      })
      .catch(() => {
        // Gagal memuat cuaca: tampilkan tanda strip, jangan nilai dummy.
      });
    return () => controller.abort();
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
            Cuaca:{" "}
            {weather ? (
              <span style={{ color: "#f2a83b" }}>{weather}</span>
            ) : (
              "—"
            )}
          </span>
          <span>Bahasa: Indonesia</span>
        </div>
      </div>
    </div>
  );
}
