import UtilityBar from "@/components/UtilityBar";
import Masthead from "@/components/Masthead";
import Navbar from "@/components/Navbar";
import NewsTicker from "@/components/NewsTicker";
import HeroSection from "@/components/HeroSection";
import NewsGrid from "@/components/NewsGrid";
import Footer from "@/components/Footer";
import { seedArticles } from "@/data/seed-articles";

export default function HomePage() {
  const hero = seedArticles[0];
  const gridArticles = seedArticles.slice(1, 7);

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
