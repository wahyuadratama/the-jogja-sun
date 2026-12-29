import Image from "next/image";

export default function Masthead() {
  return (
    <div
      className="w-full bg-white py-4"
      style={{ borderBottom: "1px solid #e5e0da" }}
    >
      <div
        className="flex items-center justify-between"
        style={{ maxWidth: "1440px", margin: "0 auto", paddingLeft: "72px", paddingRight: "72px" }}
      >
        <div className="flex items-center gap-4">
          <Image
            src="/images/logo-icon.png"
            alt="Logo The Jogja Sun"
            width={56}
            height={56}
            priority
          />
          <div>
            <h1
              className="leading-none"
              style={{
                fontFamily: "var(--font-playfair-display)",
                fontWeight: 900,
                fontSize: "42px",
                color: "#472b12",
              }}
            >
              The Jogja Sun
            </h1>
            <p
              className="text-sm mt-1"
              style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}
            >
              Berita Jogja — Terbit Setiap Hari
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
