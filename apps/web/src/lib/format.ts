// Format tanggal/waktu selalu dalam zona Asia/Jakarta, format Bahasa Indonesia.
const TZ = "Asia/Jakarta";

function parse(iso: string): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Contoh: "29 Desember 2026" */
export function formatTanggal(iso: string): string {
  const d = parse(iso);
  if (!d) return "";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: TZ,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

/** Contoh: "09.00 WIB" */
export function formatJam(iso: string): string {
  const d = parse(iso);
  if (!d) return "";
  const time = new Intl.DateTimeFormat("id-ID", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);
  return `${time.replace(":", ".")} WIB`;
}

/** Contoh: "29 Desember 2026 • 09.00 WIB" */
export function formatTanggalWaktu(iso: string): string {
  const tgl = formatTanggal(iso);
  const jam = formatJam(iso);
  return tgl && jam ? `${tgl} • ${jam}` : tgl || jam;
}

/** Tahun berjalan dalam zona Asia/Jakarta, untuk copyright footer. */
export function tahunJakarta(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("id-ID", { timeZone: TZ, year: "numeric" }).format(date);
}
