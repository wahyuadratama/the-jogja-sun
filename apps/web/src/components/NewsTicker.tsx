import Link from "next/link";
import { getArticles } from "@/lib/api";

export default async function NewsTicker() {
  const { articles } = await getArticles({ limit: 5 });
  if (articles.length === 0) return null;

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
            aria-label="Berita terkini"
          >
            {articles.map((article, i) => (
              <span key={article.id}>
                {i > 0 && <>&nbsp;&nbsp;•&nbsp;&nbsp;</>}
                <Link href={`/artikel/${article.slug}`} className="hover:underline">
                  {article.title}
                </Link>
                &nbsp;&nbsp;
              </span>
            ))}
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
