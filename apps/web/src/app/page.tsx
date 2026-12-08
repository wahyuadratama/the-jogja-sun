import UtilityBar from "@/components/UtilityBar";
import Masthead from "@/components/Masthead";
import Navbar from "@/components/Navbar";
import NewsTicker from "@/components/NewsTicker";
import HeroSection from "@/components/HeroSection";
import NewsGrid from "@/components/NewsGrid";
import Footer from "@/components/Footer";
import { getArticles } from "@/lib/api";

export default async function HomePage() {
  const { articles } = await getArticles();
  const hero = articles[0];
  const gridArticles = articles.slice(1, 7);

  return (
    <main style={{ backgroundColor: "#fff9f2", minHeight: "100vh" }}>
      <UtilityBar />
      <Masthead />
      <Navbar />
      <NewsTicker />
      <HeroSection article={hero} />
      <NewsGrid articles={gridArticles} />
      <Footer />
    </main>
  );
}
