import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { cachedFetch, getCachedData, isFresh } from "../utils/cache";

const BENCHMARKS = [
  { id: "mmlu-pro", label: "MMLU-Pro" },
  { id: "mmlu", label: "MMLU" },
  { id: "gpqa", label: "GPQA" },
  { id: "aime-2025", label: "AIME 2025" },
  { id: "swe-bench-verified", label: "SWE-Bench" },
  { id: "humanity's-last-exam", label: "HLE" },
  { id: "livecodebench", label: "LiveCodeBench" },
  { id: "math", label: "MATH" },
  { id: "humaneval", label: "HumanEval" },
  { id: "browsecomp", label: "BrowseComp" },
  { id: "terminal-bench-2", label: "TerminalBench" },
  { id: "swe-bench-multilingual", label: "SWE Multi" },
  { id: "swe-bench-pro", label: "SWE-Pro" },
];

const PAGE_SIZE = 25;
const CACHE_TTL = 10 * 60 * 1000;

function cacheKey(id) {
  return `benchmark-${id}`;
}

async function fetchBenchmark(id) {
  return cachedFetch(
    cacheKey(id),
    async () => {
      const res = await fetch(`https://api.zeroeval.com/leaderboard/benchmarks/${id}`);
      if (!res.ok) throw new Error(`${id}: ${res.status}`);
      return res.json();
    },
    CACHE_TTL
  );
}

function ScoreBar({ score, max = 1, color = "#26251e", delay = 0 }) {
  const pct = Math.max(0, Math.min(100, (score / max) * 100));
  return (
    <div className="flex items-center gap-3 w-full">
      <div className="flex-grow h-2 bg-[#e6e5e0] rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700 ease-out"
          style={{ width: `${pct}%`, backgroundColor: color, transitionDelay: `${delay}ms` }}
        />
      </div>
      <span className="text-sm text-[#26251e] w-14 text-right shrink-0 font-medium">
        {(score * 100).toFixed(1)}%
      </span>
    </div>
  );
}

function OrgBadge({ name }) {
  const initial = name?.[0]?.toUpperCase() || "?";
  return (
    <div className="flex items-center gap-2">
      <div className="w-7 h-7 rounded-lg bg-[#e6e5e0] flex items-center justify-center text-xs font-semibold text-[#5a5852] shrink-0">
        {initial}
      </div>
      <span className="text-sm text-[#5a5852] truncate max-w-[160px]">{name}</span>
    </div>
  );
}

function ModelRow({ entry, maxScore, index, expanded, onToggle }) {
  const rank = entry.rank;
  const medal = rank === 1 ? "bg-[#c08532] text-[#26251e]" : rank === 2 ? "bg-[#e6e5e0] text-[#26251e]" : rank === 3 ? "bg-[#cfcdc4] text-[#26251e]" : "bg-[#fafaf7] text-[#5a5852]";

  return (
    <div className="fade-in" style={{ animationDelay: `${Math.min(index * 20, 300)}ms` }}>
      <button
        type="button"
        onClick={onToggle}
        className="w-full grid items-center gap-2 md:gap-4 py-3 px-3 md:px-4 border-b border-[#efeee8] hover:bg-[#fafaf7] transition-colors text-left leaderboard-row"
      >
        <span className={`w-7 h-7 md:w-8 md:h-8 rounded-full flex items-center justify-center text-[10px] md:text-xs font-semibold shrink-0 ${medal}`}>
          {rank}
        </span>
        <div className="min-w-0 overflow-hidden">
          <div className="font-medium text-[#26251e] text-xs md:text-sm leading-snug break-words">{entry.model_name}</div>
          <div className="text-[10px] md:text-xs text-[#807d72] md:hidden leading-tight">{entry.organization_name}</div>
        </div>
        <div className="hidden md:block">
          <OrgBadge name={entry.organization_name} />
        </div>
        <div className="min-w-0">
          <ScoreBar score={entry.benchmark_score} max={maxScore} delay={index * 20} />
        </div>
        <span className="material-symbols-outlined text-[#807d72] text-base md:text-lg shrink-0 transition-transform duration-200" style={{ transform: expanded ? "rotate(180deg)" : "rotate(0deg)" }}>
          expand_more
        </span>
      </button>

      {expanded && (
        <div className="bg-[#fafaf7] border-b border-[#efeee8] px-4 md:px-6 py-4 fade-in">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <DetailCell label="Score" value={`${(entry.benchmark_score * 100).toFixed(2)}%`} />
            <DetailCell label="Context Window" value={entry.context_window ? `${(entry.context_window / 1000).toFixed(0)}K` : "N/A"} />
            <DetailCell label="Input Cost" value={entry.input_cost_per_million ? `$${entry.input_cost_per_million}/1M` : "N/A"} />
            <DetailCell label="Output Cost" value={entry.output_cost_per_million ? `$${entry.output_cost_per_million}/1M` : "N/A"} />
            <DetailCell label="Speed" value={entry.speed_rps ? `${entry.speed_rps} req/s` : "N/A"} />
            <DetailCell label="Multimodal" value={entry.multimodal ? "Yes" : "No"} />
            <DetailCell label="Released" value={entry.release_date ? new Date(entry.release_date).toLocaleDateString(undefined, { month: "short", year: "numeric" }) : "N/A"} />
            <DetailCell label="Verified" value={entry.verified ? "Verified" : entry.self_reported ? "Self-reported" : "N/A"} />
          </div>
        </div>
      )}
    </div>
  );
}

function DetailCell({ label, value }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-[#5a5852] mb-1">{label}</p>
      <p className="text-sm font-medium text-[#26251e]">{value}</p>
    </div>
  );
}

function SkeletonTable() {
  return (
    <div className="divide-y divide-[#efeee8]">
      {Array.from({ length: 10 }).map((_, i) => (
        <div key={i} className="grid items-center gap-4 py-3 px-4 leaderboard-row">
          <div className="skeleton w-8 h-8 rounded-full" />
          <div className="skeleton h-4 w-32" />
          <div className="skeleton h-4 w-24 hidden md:block" />
          <div className="skeleton h-2 w-full" />
          <div />
        </div>
      ))}
    </div>
  );
}

function getInitialData() {
  const initial = {};
  let allCached = true;
  for (const b of BENCHMARKS) {
    const cached = getCachedData(cacheKey(b.id));
    if (cached && isFresh(cacheKey(b.id), CACHE_TTL)) {
      initial[b.id] = cached;
    } else {
      allCached = false;
    }
  }
  return allCached && Object.keys(initial).length === BENCHMARKS.length ? initial : null;
}

export default function Leaderboard() {
  const [active, setActive] = useState(BENCHMARKS[0].id);
  const [data, setData] = useState(() => getInitialData() || {});
  const [loading, setLoading] = useState(() => {
    const cached = getInitialData();
    if (cached) return {};
    const state = {};
    BENCHMARKS.forEach((b) => (state[b.id] = true));
    return state;
  });
  const [errors, setErrors] = useState({});
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState(new Set());
  const [allLoaded, setAllLoaded] = useState(() => !!getInitialData());

  useEffect(() => {
    let cancelled = false;

    const allCached = getInitialData();
    if (allCached) return;

    async function loadAll() {
      const results = await Promise.allSettled(BENCHMARKS.map((b) => fetchBenchmark(b.id)));
      if (cancelled) return;

      const newData = {};
      const newErrors = {};
      const newLoading = {};
      results.forEach((result, i) => {
        const id = BENCHMARKS[i].id;
        newLoading[id] = false;
        if (result.status === "fulfilled") {
          newData[id] = result.value;
        } else {
          newErrors[id] = result.reason?.message || "Failed to load";
        }
      });

      setData(newData);
      setErrors(newErrors);
      setLoading(newLoading);
      setAllLoaded(true);
    }
    loadAll();
    return () => { cancelled = true; };
  }, []);

  const current = data[active];
  const isLoading = loading[active];
  const error = errors[active];

  const entries = useMemo(() => {
    if (!current?.entries) return [];
    const q = query.trim().toLowerCase();
    if (!q) return current.entries;
    return current.entries.filter(
      (e) =>
        e.model_name?.toLowerCase().includes(q) ||
        e.organization_name?.toLowerCase().includes(q) ||
        e.model_id?.toLowerCase().includes(q)
    );
  }, [current, query]);

  const totalPages = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageEntries = entries.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const maxScore = current?.max_score || 1;

  const handleTabChange = useCallback((id) => {
    setActive(id);
    setQuery("");
    setPage(1);
    setExpanded(new Set());
  }, []);

  function toggleExpand(modelId) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(modelId)) next.delete(modelId);
      else next.add(modelId);
      return next;
    });
  }

  const loadedCount = Object.values(data).filter(Boolean).length;

  return (
    <main className="flex-grow w-full max-w-[1400px] mx-auto px-4 sm:px-6 md:px-16 py-10">
      <div className="mb-8">
        <div className="inline-block px-2.5 py-1 mb-4 rounded-full bg-[#e6e5e0] text-[#26251e] text-xs font-semibold uppercase tracking-wider">
          Benchmark Leaderboards
        </div>
        <h1 className="text-4xl font-sans font-normal tracking-tight text-[#26251e] mb-3 md:text-5xl">AI Leaderboards</h1>
        <p className="text-lg text-[#5a5852] max-w-2xl">
          Explore model performance across {BENCHMARKS.length} benchmarks. Click any row to expand details.
        </p>
        {!allLoaded && (
          <div className="mt-4 flex items-center gap-2 text-sm text-[#807d72]">
            <div className="w-4 h-4 border-2 border-[#e6e5e0] border-t-[#26251e] rounded-full animate-spin" />
            Loading benchmarks... ({loadedCount}/{BENCHMARKS.length})
          </div>
        )}
      </div>

      <div className="mb-6 overflow-x-auto scrollbar-hide">
        <div className="flex gap-2 min-w-max pb-2">
          {BENCHMARKS.map((b) => {
            const isActive = active === b.id;
            const hasData = !!data[b.id];
            const hasError = !!errors[b.id];
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => handleTabChange(b.id)}
                className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-all duration-200 border ${
                  isActive
                    ? "active-tab"
                    : hasError
                    ? "bg-[#fef2f4] text-[#cf2d56] hover:bg-[#fde4e9] border-[#cf2d56]/30"
                    : hasData
                    ? "bg-white text-[#5a5852] hover:bg-[#e6e5e0] border-[#cfcdc4]"
                    : "bg-[#fafaf7] text-[#807d72] border-[#e6e5e0]"
                }`}
              >
                {b.label}
                {loading[b.id] && <span className="ml-1 inline-block w-3 h-3 border border-current border-t-transparent rounded-full animate-spin" />}
              </button>
            );
          })}
        </div>
      </div>

      {current && (
        <div className="mb-6 p-4 bg-white rounded-xl border border-[#e6e5e0]">
          <p className="text-sm text-[#5a5852] leading-relaxed">{current.benchmark_description}</p>
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-[#807d72]">
            <span>{current.total_models} models</span>
            <span>Max score: {current.max_score}</span>
            {current.modality && <span>Modality: {current.modality}</span>}
            {current.categories?.length > 0 && <span>Categories: {current.categories.join(", ")}</span>}
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-[#e6e5e0] overflow-hidden">
        <div className="p-4 border-b border-[#efeee8] flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
          <div className="relative w-full sm:w-80">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[#807d72]">search</span>
            <input
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(1); }}
              placeholder="Filter models..."
              className="w-full rounded-lg border border-[#e6e5e0] bg-white py-2 pl-10 pr-4 text-sm text-[#26251e] outline-none placeholder:text-[#807d72] focus:border focus:border-[#f54e00]"
            />
          </div>
          {entries.length > 0 && (
            <span className="text-xs text-[#807d72]">{entries.length} results</span>
          )}
        </div>

        <div className="hidden md:grid items-center gap-4 py-2 px-4 border-b border-[#efeee8] bg-[#e6e5e0] leaderboard-row">
          <span className="text-xs font-semibold uppercase text-[#807d72]">#</span>
          <span className="text-xs font-semibold uppercase text-[#807d72]">Model</span>
          <span className="text-xs font-semibold uppercase text-[#807d72]">Organization</span>
          <span className="text-xs font-semibold uppercase text-[#807d72]">Score</span>
          <span />
        </div>

        {isLoading ? (
          <SkeletonTable />
        ) : error ? (
          <div className="p-10 text-center text-[#cf2d56]">{error}</div>
        ) : !pageEntries.length ? (
          <div className="p-10 text-center text-[#5a5852]">No models match your filter.</div>
        ) : (
          <div>
            {pageEntries.map((entry, i) => (
              <ModelRow
                key={entry.model_id}
                entry={entry}
                maxScore={maxScore}
                index={i}
                expanded={expanded.has(entry.model_id)}
                onToggle={() => toggleExpand(entry.model_id)}
              />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 p-4 border-t border-[#efeee8]">
            <button
              type="button"
              onClick={() => setPage(Math.max(1, safePage - 1))}
              disabled={safePage === 1}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#cfcdc4] hover:bg-[#e6e5e0] disabled:opacity-40 transition-colors"
            >
              <span className="material-symbols-outlined text-sm">chevron_left</span>
            </button>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
              let pageNum;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else if (safePage <= 3) {
                pageNum = i + 1;
              } else if (safePage >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = safePage - 2 + i;
              }
              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setPage(pageNum)}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border text-xs font-semibold transition-colors ${
                    safePage === pageNum
                      ? "active-page"
                      : "border-[#cfcdc4] hover:bg-[#e6e5e0] text-[#5a5852]"
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setPage(Math.min(totalPages, safePage + 1))}
              disabled={safePage === totalPages}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#cfcdc4] hover:bg-[#e6e5e0] disabled:opacity-40 transition-colors"
            >
              <span className="material-symbols-outlined text-sm">chevron_right</span>
            </button>
            <Link to="/models" className="ml-4 text-xs text-[#807d72] hover:text-[#26251e] transition-colors">
              View all models →
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
