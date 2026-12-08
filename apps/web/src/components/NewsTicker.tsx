export default function NewsTicker() {
  return (
    <div
      className="w-full flex items-center overflow-hidden"
      style={{ backgroundColor: "#ffedde", borderBottom: "1px solid #f5d9c0" }}
    >
      <div
        className="flex items-center gap-4 py-2.5"
        style={{ maxWidth: "1440px", margin: "0 auto", paddingLeft: "72px", paddingRight: "72px", width: "100%" }}
      >
        <span
          className="shrink-0 text-xs font-bold px-2.5 py-1 rounded text-white"
          style={{ backgroundColor: "#e8590d", fontFamily: "var(--font-plus-jakarta-sans)" }}
        >
          TERKINI
        </span>
        <div className="overflow-hidden flex-1">
          <p
            className="text-sm whitespace-nowrap animate-marquee"
            style={{ color: "#472b12", fontFamily: "var(--font-plus-jakarta-sans)" }}
          >
            Pemkot Yogyakarta umumkan revitalisasi kawasan Malioboro tahap dua
            dimulai November 2026 &nbsp;&nbsp;•&nbsp;&nbsp; Grebeg Maulud
            Keraton Yogyakarta dihadiri ribuan warga dari berbagai penjuru
            &nbsp;&nbsp;•&nbsp;&nbsp; UGM raih peringkat 50 besar universitas
            terbaik Asia 2026
          </p>
        </div>
      </div>
      <style>{`
        @keyframes marquee {
          0% { transform: translateX(100%); }
          100% { transform: translateX(-100%); }
        }
        .animate-marquee {
          animation: marquee 30s linear infinite;
        }
      `}</style>
    </div>
  );
}
