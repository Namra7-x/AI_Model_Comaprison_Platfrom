import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { cachedFetch } from "../utils/cache";
import Footer from "./footer";

async function fetchBenchlmData() {
  const res = await fetch("/benchlm/compare");
  if (!res.ok) throw new Error(`BenchLM ${res.status}`);
  const html = await res.text();
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!match) throw new Error("Could not parse BenchLM data");
  const json = JSON.parse(match[1]);
  return json.props?.pageProps || { models: [], popularComparisons: [] };
}

function ScoreRing({ score, size = 48 }) {
  const r = (size - 6) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (score / 100) * circ;
  return (
    <svg width={size} height={size} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e6e5e0" strokeWidth="3" />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#26251e" strokeWidth="3"
        strokeDasharray={circ} strokeDashoffset={offset}
        strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`}
        className="transition-all duration-700 ease-out"
      />
      <text x={size / 2} y={size / 2} textAnchor="middle" dominantBaseline="central"
        className="fill-[#26251e] text-xs font-semibold">{score}</text>
    </svg>
  );
}

export default function Home() {
  const [benchlm, setBenchlm] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    cachedFetch("benchlm-compare", fetchBenchlmData, 10 * 60 * 1000)
      .then((data) => { if (!cancelled) setBenchlm(data); })
      .catch(console.error)
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const topModels = useMemo(() => {
    if (!benchlm?.models) return [];
    return benchlm.models
      .filter((m) => m.overallRank !== null && m.overallRank <= 6)
      .sort((a, b) => a.overallRank - b.overallRank);
  }, [benchlm]);

  const topProviders = useMemo(() => {
    if (!benchlm?.models) return [];
    const counts = {};
    benchlm.models.forEach((m) => {
      if (m.overallRank !== null) counts[m.creator] = (counts[m.creator] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name]) => name);
  }, [benchlm]);

  const popular = useMemo(() => {
    if (!benchlm?.popularComparisons) return [];
    return benchlm.popularComparisons.slice(0, 4);
  }, [benchlm]);

  return (
    <>
      <main className="flex-grow w-full mx-auto px-4 sm:px-6 md:px-16 lg:px-16">
        {/* Hero */}
        <section className="flex flex-col-reverse gap-8 items-center mt-10 sm:mt-16 md:mt-20 md:flex-row md:gap-10 pb-16 md:pb-20 border-b border-[#e6e5e0]">
          <div className="flex-1 text-center md:text-left">
            <h1 className="font-sans font-normal tracking-tight text-[#26251e] text-3xl sm:text-4xl md:text-[56px] max-w-lg mx-auto md:mx-0 leading-[1.1]">
              Explore and Compare the World's Leading AI Models
            </h1>
            <p className="text-[#5a5852] text-base sm:text-lg md:text-[18px] max-w-lg mx-auto md:mx-0 my-6 sm:my-8 md:my-10 leading-relaxed">
              Intellectual precision in model discovery. Evaluate performance, context windows, and pricing across top providers with minimal noise and maximum clarity.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center md:justify-start">
              <Link to="/models" className="inline-flex items-center justify-center h-10 px-5 primary-btn rounded-lg text-sm font-medium hover:bg-[#d04200] transition-colors">
                Browse Models
              </Link>
              <Link to="/leaderboard" className="inline-flex items-center justify-center h-10 px-5 bg-white rounded-lg text-sm font-medium text-[#26251e] border border-[#cfcdc4] hover:bg-[#e6e5e0] transition-colors">
                View Leaderboard
              </Link>
            </div>
          </div>
          <div className="flex-1 w-full max-w-md md:max-w-none">
            <img className="w-full object-cover h-56 sm:h-72 md:h-100 rounded-xl"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuAlNWlG7Og2amHjxqJ78M2_CQz-kbtaMp1sv80yituh9zkTWO8dPbh5gqhRHg0xIbde5AowvFPKlLyX4tQFyiF_2RDFBbLpikEJo_PwxK3CA_xE8zdEGZocWZuSllBDUGXKjE_ZsnR4oK3ziIE91bOPsirZj_JNGmhCpIx_vu4wvSa0HZL3XEIBmv3a0pwL46qbfuLRQXdD9zNYRJnU0aS1K8UgAm4AbC2E5cAiVCu9gj2QJRxzT-vr6RV-ls8Vsl91l1IyovsNL44"
              alt="hero image"
            />
          </div>
        </section>

        {/* Trending Models */}
        <section className="mt-16 sm:mt-20 md:mt-25">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl sm:text-3xl font-sans font-normal tracking-tight text-[#26251e]">Trending Models</h2>
            <Link to="/models" className="text-sm text-[#5a5852] hover:text-[#26251e] transition-colors">View All</Link>
          </div>
          <div className="mt-3 border-b border-[#e6e5e0]" />

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 mt-8 sm:mt-10">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-48 bg-white border border-[#e6e5e0] rounded-xl p-5">
                  <div className="skeleton h-6 w-32 mb-3" />
                  <div className="skeleton h-4 w-24 mb-6" />
                  <div className="flex gap-2 mt-auto">
                    <div className="skeleton h-8 w-20" />
                    <div className="skeleton h-8 w-20" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 mt-8 sm:mt-10">
              {topModels.map((m) => (
                <Link
                  key={m.id}
                  to={`/compare?m1=${m.slug}`}
                  className="flex flex-col justify-between bg-white border border-[#e6e5e0] flex-1 p-4 sm:p-5 rounded-xl hover:border-[#cfcdc4] transition-all group"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-sans font-normal tracking-tight text-[#26251e] text-lg sm:text-xl leading-tight truncate">
                        {m.model}
                      </h3>
                      <p className="mt-1 text-sm text-[#5a5852]">{m.creator}</p>
                    </div>
                    <ScoreRing score={m.displayScore || m.overallScore} size={44} />
                  </div>
                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#efeee8]">
                    <div className="flex flex-wrap gap-1.5">
                      {m.inputPrice != null && (
                        <span className="text-xs bg-[#e6e5e0] rounded-lg px-2 py-1 text-[#26251e]">${m.inputPrice}/1M in</span>
                      )}
                      {m.outputPrice != null && (
                        <span className="text-xs bg-[#e6e5e0] rounded-lg px-2 py-1 text-[#26251e]">${m.outputPrice}/1M out</span>
                      )}
                    </div>
                    <span className="text-[10px] text-[#807d72]">#{m.overallRank}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Popular Comparisons */}
        {popular.length > 0 && (
          <section className="mt-16 sm:mt-20 md:mt-25">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl sm:text-3xl font-sans font-normal tracking-tight text-[#26251e]">Popular Comparisons</h2>
              <Link to="/compare" className="text-sm text-[#5a5852] hover:text-[#26251e] transition-colors">Compare</Link>
            </div>
            <div className="mt-3 border-b border-[#e6e5e0]" />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-8 sm:mt-10">
              {popular.map((c) => (
                <Link
                  key={c.slug}
                  to={`/compare?slug=${c.slug}`}
                  className="flex items-center gap-4 bg-white rounded-xl p-4 sm:p-5 border border-[#e6e5e0] hover:border-[#cfcdc4] transition-all"
                >
                  <div className="flex-1 min-w-0 text-right">
                    <p className="font-medium text-[#26251e] text-sm sm:text-base truncate">{c.nameA}</p>
                    <p className="text-lg sm:text-2xl font-semibold text-[#26251e]">{c.scoreA}</p>
                  </div>
                  <div className="flex flex-col items-center shrink-0">
                    <span className="text-xs text-[#807d72] uppercase tracking-wider font-semibold">vs</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-[#26251e] text-sm sm:text-base truncate">{c.nameB}</p>
                    <p className="text-lg sm:text-2xl font-semibold text-[#26251e]">{c.scoreB}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Top Providers */}
        <section className="mt-16 sm:mt-20 md:mt-25 mb-16 sm:mb-20">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl sm:text-3xl font-sans font-normal tracking-tight text-[#26251e]">Top Providers</h2>
          </div>
          <div className="mt-3 border-b border-[#e6e5e0]" />

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4 mt-8 sm:mt-10">
            {topProviders.map((provider) => (
              <div key={provider} className="border border-[#e6e5e0] rounded-xl py-3 px-4 sm:py-5 sm:px-6 text-sm sm:text-lg font-medium text-center text-[#26251e] hover:border-[#cfcdc4] transition-colors">
                {provider}
              </div>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
