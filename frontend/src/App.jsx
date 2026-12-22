import { Suspense, lazy } from "react";
import { Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import Footer from "./components/Footer.jsx";

const Home = lazy(() => import("./pages/Home.jsx"));
const Verdict = lazy(() => import("./pages/Verdict.jsx"));
const Search = lazy(() => import("./pages/Search.jsx"));
const Compare = lazy(() => import("./pages/Compare.jsx"));
const Analyze = lazy(() => import("./pages/Analyze.jsx"));
const HowItWorks = lazy(() => import("./pages/HowItWorks.jsx"));

function Loading() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <p className="text-muted">Loading…</p>
    </div>
  );
}

export default function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1">
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/verdict/:productId" element={<Verdict />} />
            <Route path="/search" element={<Search />} />
            <Route path="/compare" element={<Compare />} />
            <Route path="/analyze" element={<Analyze />} />
            <Route path="/how-it-works" element={<HowItWorks />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}