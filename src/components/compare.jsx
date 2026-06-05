import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { cachedFetch } from "../utils/cache";

async function fetchBenchlmData() {
  const res = await fetch("/benchlm/compare");
  if (!res.ok) throw new Error(`BenchLM ${res.status}`);
  const html = await res.text();
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!match) throw new Error("Could not parse BenchLM data");
  const json = JSON.parse(match[1]);
  return json.props?.pageProps || { models: [], popularComparisons: [] };
}

function WinnerBadge() {
  return (
    <span className="material-symbols-outlined text-[#1f8a65]" style={{ fontSize: 18 }} title="Winner">verified</span>
  );
}

function formatMoney(v) {
  if (v === null || v === undefined) return "N/A";
  if (v === 0) return "Free";
  return `$${v}`;
}

function ScoreBar({ a, b, label, lowerBetter = false }) {
  const max = Math.max(a || 0, b || 0, 1);
  const aWin = lowerBetter ? (a < b) : (a > b);
  const bWin = lowerBetter ? (b < a) : (b > a);
  const tie = a === b;

  return (
    <div className="comparison-grid row-border py-3 sm:py-4">
      <div className="font-medium text-[#5a5852] text-xs sm:text-sm compare-category-label">{label}</div>
      {[a, b].map((val, idx) => (
        <div key={idx}>
          <div className="md:hidden text-xs text-[#5a5852] mb-1">{idx === 0 ? "Model A" : "Model B"}</div>
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex-grow bg-[#e6e5e0] h-2 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.max(4, ((val || 0) / max) * 100)}%`,
                  backgroundColor: idx === 0 ? "#26251e" : "#807d72",
                }}
              />
            </div>
            <span className="text-xs sm:text-sm text-[#26251e] whitespace-nowrap flex items-center gap-1">
              {val != null ? val : "N/A"}
              {!tie && ((idx === 0 && aWin) || (idx === 1 && bWin)) && <WinnerBadge />}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

function CompareRow({ label, a, b, format = String, lowerBetter = false }) {
  const aWin = a != null && b != null && (lowerBetter ? a < b : a > b) && a !== b;
  const bWin = a != null && b != null && (lowerBetter ? b < a : b > a) && a !== b;

  return (
    <div className="comparison-grid row-border py-3 sm:py-4">
      <div className="font-medium text-[#5a5852] text-xs sm:text-sm compare-category-label">{label}</div>
      {[a, b].map((val, idx) => (
        <div key={idx}>
          <div className="md:hidden text-xs text-[#5a5852] mb-1">{idx === 0 ? "Model A" : "Model B"}</div>
          <div className="flex items-center gap-2">
            <span className="text-[#26251e] text-sm sm:text-base font-medium">{format(val)}</span>
            {(idx === 0 && aWin) || (idx === 1 && bWin) ? <WinnerBadge /> : null}
          </div>
        </div>
      ))}
    </div>
  );
}

function ModelSelector({ models, selected, onChange, label }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const filtered = useMemo(() => {
    const ranked = models.filter((m) => m.overallRank !== null);
    if (!query.trim()) return ranked.slice(0, 60);
    const q = query.toLowerCase();
    return ranked
      .filter((m) => m.model?.toLowerCase().includes(q) || m.slug?.toLowerCase().includes(q) || m.creator?.toLowerCase().includes(q))
      .slice(0, 60);
  }, [models, query]);

  const selectedModel = models.find((m) => m.slug === selected);

  return (
    <div className="relative">
      <label className="block text-xs font-semibold uppercase tracking-wider text-[#5a5852] mb-2">{label}</label>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between gap-2 border-2 border-[#cfcdc4] rounded-lg bg-white px-3 sm:px-4 py-2.5 sm:py-3 text-left hover:border-[#26251e] transition-colors"
      >
        {selectedModel ? (
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#e6e5e0] flex items-center justify-center text-xs font-semibold text-[#5a5852] shrink-0">
              {selectedModel.creator?.[0] || "?"}
            </div>
            <div className="min-w-0">
              <div className="font-medium text-[#26251e] text-sm sm:text-base truncate">{selectedModel.model}</div>
              <div className="text-xs text-[#5a5852]">{selectedModel.creator}</div>
            </div>
          </div>
        ) : (
          <span className="text-[#807d72] text-sm sm:text-base">Select a model...</span>
        )}
        <span className="material-symbols-outlined text-[#5a5852] text-xl shrink-0">
          {open ? "expand_less" : "expand_more"}
        </span>
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full bg-white border border-[#e6e5e0] rounded-xl max-h-80 overflow-hidden">
          <div className="p-2 border-b border-[#efeee8]">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search models..."
              className="w-full px-3 py-2 text-sm border border-[#e6e5e0] rounded-lg bg-white outline-none focus:border focus:border-[#f54e00] placeholder:text-[#807d72]"
              autoFocus
            />
          </div>
          <div className="overflow-y-auto max-h-64">
            {filtered.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => { onChange(m.slug); setOpen(false); setQuery(""); }}
                className={`w-full flex items-center gap-3 px-3 sm:px-4 py-2.5 text-left hover:bg-[#e6e5e0] transition-colors ${m.slug === selected ? "bg-[#fafaf7]" : ""}`}
              >
                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-[#e6e5e0] flex items-center justify-center text-[10px] font-semibold text-[#5a5852] shrink-0">
                  {m.overallRank || "?"}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#26251e] truncate">{m.model}</div>
                  <div className="text-xs text-[#5a5852]">{m.creator} · Score {m.displayScore || m.overallScore}</div>
                </div>
              </button>
            ))}
            {!filtered.length && <div className="px-4 py-6 text-center text-sm text-[#5a5852]">No models found</div>}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Compare() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [benchlm, setBenchlm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selected1, setSelected1] = useState(searchParams.get("m1") || "");
  const [selected2, setSelected2] = useState(searchParams.get("m2") || "");

  useEffect(() => {
    let cancelled = false;
    cachedFetch("benchlm-compare", fetchBenchlmData, 10 * 60 * 1000)
      .then((data) => { if (!cancelled) setBenchlm(data); })
      .catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const models = useMemo(() => benchlm?.models || [], [benchlm]);
  const popular = useMemo(() => benchlm?.popularComparisons || [], [benchlm]);

  const model1 = models.find((m) => m.slug === selected1);
  const model2 = models.find((m) => m.slug === selected2);
  const bothSelected = model1 && model2;

  const slugRef = useRef(searchParams.get("slug"));

  useEffect(() => {
    const slug = slugRef.current;
    if (!slug || selected1 || selected2 || !popular.length || !models.length) return;
    const comp = popular.find((c) => c.slug === slug);
    if (!comp) return;
    const mA = models.find((m) => m.model === comp.nameA);
    const mB = models.find((m) => m.model === comp.nameB);
    if (mA) setSelected1(mA.slug);
    if (mB) setSelected2(mB.slug);
    slugRef.current = null;
  }, [popular, models, selected1, selected2]);

  useEffect(() => {
    const params = {};
    if (selected1) params.m1 = selected1;
    if (selected2) params.m2 = selected2;
    setSearchParams(params, { replace: true });
  }, [selected1, selected2, setSearchParams]);

  return (
    <main className="flex-grow w-full max-w-[1400px] mx-auto px-4 sm:px-6 md:px-16 py-6 sm:py-10">
      <div className="mb-6 sm:mb-10 flex flex-col md:flex-row justify-between items-start md:items-end gap-4 sm:gap-6">
        <div>
          <div className="inline-block px-2.5 py-1 mb-3 sm:mb-4 rounded-full bg-[#e6e5e0] text-[#26251e] text-xs font-semibold uppercase tracking-wider">
            MODEL COMPARISON
          </div>
          <h1 className="text-3xl sm:text-4xl font-sans font-normal tracking-tight text-[#26251e] mb-2 sm:mb-3 md:text-5xl">Compare AI Models</h1>
          <p className="text-sm sm:text-lg text-[#5a5852] max-w-2xl">
            Select two models below for a detailed side-by-side evaluation of scores, pricing, and specifications.
          </p>
        </div>
        <button
          onClick={() => { setSelected1(""); setSelected2(""); }}
          className="h-9 px-3 border border-[#e6e5e0] text-[#26251e] bg-transparent rounded-lg hover:bg-[#e6e5e0] transition-colors text-xs font-semibold uppercase flex items-center gap-2"
        >
          <span className="material-symbols-outlined" style={{ fontSize: 16 }}>restart_alt</span>
          Reset
        </button>
      </div>

      <div className="bg-white rounded-xl p-4 sm:p-6 mb-6 sm:mb-8 border border-[#e6e5e0]">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          <ModelSelector models={models} selected={selected1} onChange={(slug) => setSelected1(slug === selected1 ? "" : slug)} label="Model A" />
          <ModelSelector models={models} selected={selected2} onChange={(slug) => setSelected2(slug === selected2 ? "" : slug)} label="Model B" />
        </div>
        {!bothSelected && !loading && models.length > 0 && (
          <p className="mt-3 sm:mt-4 text-xs sm:text-sm text-center text-[#807d72]">Select two models to start comparing</p>
        )}
      </div>

      {error && <div className="mb-6 border border-[#cf2d56] bg-[#fef2f4] p-3 sm:p-4 text-sm text-[#cf2d56] rounded-lg">{error}</div>}

      {loading && (
        <div className="bg-white rounded-xl p-6 sm:p-8 border border-[#e6e5e0]">
          <div className="skeleton h-8 w-48 mb-6" />
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="comparison-grid row-border py-4">
              <div className="skeleton h-4 w-28" />
              <div className="skeleton h-4 w-20" />
              <div className="skeleton h-4 w-20" />
            </div>
          ))}
        </div>
      )}

      {bothSelected && !loading && (
        <>
          <div className="sticky top-[72px] z-40 bg-[#f7f7f4]/90 backdrop-blur-md py-3 sm:py-4 mb-6 sm:mb-8 border-b border-[#e6e5e0]">
            <div className="comparison-grid items-center">
              <div className="compare-category-label" />
              {[model1, model2].map((m, idx) => (
                <div key={m.id} className="flex items-center gap-2 sm:gap-3">
                  <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-white flex items-center justify-center border border-[#e6e5e0]">
                    <span className="material-symbols-outlined text-[#26251e] text-lg sm:text-xl">{idx === 0 ? "psychology" : "memory"}</span>
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-lg font-semibold text-[#26251e] leading-tight truncate">{m.model}</h2>
                    <span className="text-[10px] sm:text-xs text-[#5a5852]">{m.creator}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 sm:p-6 md:p-8 border border-[#e6e5e0] mb-8 sm:mb-10">
            <div className="mb-8 sm:mb-10">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-[#5a5852] mb-3 sm:mb-4">Overall Scores</h3>
              <ScoreBar label="Overall Score" a={model1.displayScore || model1.overallScore} b={model2.displayScore || model2.overallScore} />
              {model1.verifiedDisplayScore != null && model2.verifiedDisplayScore != null && (
                <ScoreBar label="Verified Score" a={model1.verifiedDisplayScore} b={model2.verifiedDisplayScore} />
              )}
              <CompareRow label="Overall Rank" a={model1.overallRank} b={model2.overallRank} lowerBetter
                format={(v) => v != null ? `#${v}` : "Unranked"} />
            </div>

            <div className="mb-8 sm:mb-10">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-[#5a5852] mb-3 sm:mb-4">Specifications</h3>
              <CompareRow label="Context Window" a={model1.contextTokens} b={model2.contextTokens}
                format={(v) => v != null ? `${(v / 1000).toFixed(0)}K tokens` : "N/A"} />
              <CompareRow label="Reasoning" a={model1.reasoningType} b={model2.reasoningType} />
              <CompareRow label="License" a={model1.licenseType} b={model2.licenseType} />
              <CompareRow label="Release Date" a={model1.releaseDate} b={model2.releaseDate}
                format={(v) => v ? new Date(v).toLocaleDateString(undefined, { month: "short", year: "numeric" }) : "N/A"} />
              <CompareRow label="Confidence" a={model1.scoreConfidence} b={model2.scoreConfidence}
                format={(v) => v != null ? `${v}/3` : "N/A"} />
              <CompareRow label="Benchmarks Used" a={model1.rankableBenchmarkCount} b={model2.rankableBenchmarkCount} />
            </div>

            <div className="mb-8 sm:mb-10">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-[#5a5852] mb-3 sm:mb-4">Pricing (per 1M tokens)</h3>
              <CompareRow label="Input" a={model1.inputPrice} b={model2.inputPrice} format={formatMoney} lowerBetter />
              <CompareRow label="Output" a={model1.outputPrice} b={model2.outputPrice} format={formatMoney} lowerBetter />
              <CompareRow label="Blended" a={model1.blendedPrice} b={model2.blendedPrice} format={formatMoney} lowerBetter />
            </div>

            {(model1.tokensPerSecond != null || model2.tokensPerSecond != null) && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-widest text-[#5a5852] mb-3 sm:mb-4">Performance</h3>
                <CompareRow label="Tokens/sec" a={model1.tokensPerSecond} b={model2.tokensPerSecond}
                  format={(v) => v != null ? `${Math.round(v)} tok/s` : "N/A"} />
                <CompareRow label="Time to First Token" a={model1.ttft} b={model2.ttft} lowerBetter
                  format={(v) => v != null ? `${v.toFixed(2)}s` : "N/A"} />
              </div>
            )}
          </div>
        </>
      )}

      {!bothSelected && !loading && popular.length > 0 && (
        <div className="mt-6 sm:mt-8">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-[#5a5852] mb-3 sm:mb-4">Popular Matchups</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {popular.slice(0, 6).map((c) => (
              <button
                key={c.slug}
                type="button"
                onClick={() => {
                  const mA = models.find((m) => m.model === c.nameA);
                  const mB = models.find((m) => m.model === c.nameB);
                  if (mA) setSelected1(mA.slug);
                  if (mB) setSelected2(mB.slug);
                }}
                className="flex items-center gap-3 bg-white rounded-xl p-3 sm:p-4 border border-[#e6e5e0] hover:border-[#cfcdc4] transition-all text-left"
              >
                <div className="flex-1 min-w-0 text-right">
                  <p className="font-medium text-[#26251e] text-xs sm:text-sm truncate">{c.nameA}</p>
                  <p className="text-base sm:text-lg font-semibold">{c.scoreA}</p>
                </div>
                <span className="text-xs text-[#807d72] shrink-0 font-semibold uppercase tracking-wider">vs</span>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-[#26251e] text-xs sm:text-sm truncate">{c.nameB}</p>
                  <p className="text-base sm:text-lg font-semibold">{c.scoreB}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
