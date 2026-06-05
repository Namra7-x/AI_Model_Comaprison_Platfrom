import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { cachedFetch } from "../utils/cache";

const PAGE_SIZE = 12;

const categoryOptions = [
  "All",
  "Large Language Models",
  "Vision Models",
  "Audio Generation",
  "Embeddings",
  "Reasoning",
  "Free",
  "Open Weights",
];

const sortOptions = [
  { value: "relevance", label: "Relevance" },
  { value: "newest", label: "Newest" },
  { value: "context", label: "Parameters: High to Low" },
  { value: "price-low", label: "Price: Low to High" },
  { value: "name", label: "Name" },
];

function cleanModelName(model) {
  return model.short_name || model.name?.replace(/^[^:]+:\s*/, "") || model.slug;
}

function getProvider(model) {
  return model.author_display_name || model.endpoint?.provider_display_name || model.author || "Unknown";
}

function getLicense(model) {
  if (model.hf_slug) return "Open Weights";
  if (model.is_private || model.endpoint?.is_private) return "Private";
  return "Proprietary";
}

function getType(model) {
  const inputs = model.input_modalities || [];
  const outputs = model.output_modalities || [];

  if (outputs.includes("image")) return "Image";
  if (inputs.includes("audio") && !inputs.includes("image")) return "Audio";
  if (inputs.includes("video") || inputs.includes("image")) return "Multimodal";
  return "LLM";
}

function getParameterEstimate(model) {
  const source = `${model.name || ""} ${model.short_name || ""} ${model.slug || ""}`;
  const match = source.match(/(\d+(?:\.\d+)?)\s?([bt])\b/i);
  if (!match) return "Unknown";
  return `${match[1]}${match[2].toUpperCase()}`;
}

function formatTokens(value) {
  if (!value && value !== 0) return "N/A";
  if (value >= 1_000_000) {
    const num = value / 1_000_000;
    return `${Number.isInteger(num) ? num : num.toFixed(1)}M`;
  }
  if (value >= 1_000) {
    const num = value / 1_000;
    return `${Number.isInteger(num) ? num : num.toFixed(0)}k`;
  }
  return String(value);
}

function pricePerMillion(price) {
  const parsed = Number(price);
  if (!Number.isFinite(parsed)) return null;
  return parsed * 1_000_000;
}

function formatMoney(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return "N/A";
  if (value === 0) return "Free";
  if (value < 0.01) return `$${value.toFixed(4)}`;
  if (value < 1) return `$${value.toFixed(2)}`;
  return `$${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

function getInputPrice(model) {
  return pricePerMillion(model.endpoint?.pricing?.prompt);
}

function getOutputPrice(model) {
  return pricePerMillion(model.endpoint?.pricing?.completion);
}

function getDetailPath(model) {
  const [provider, modelId] = model.slug.split("/");
  return `/models/${encodeURIComponent(provider)}/${encodeURIComponent(modelId || provider)}`;
}

function initials(provider) {
  return provider
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
}

function useDebouncedValue(value, delay = 250) {
  const [debounced, setDebounced] = useState(value);
  const timer = useRef(null);

  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer.current);
  }, [value, delay]);

  return debounced;
}

function Models() {
  const { provider, modelId } = useParams();
  const navigate = useNavigate();
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [selectedProvider, setSelectedProvider] = useState("All");
  const [sortBy, setSortBy] = useState("relevance");
  const [page, setPage] = useState(1);
  const [saved, setSaved] = useState(() => new Set(JSON.parse(localStorage.getItem("modelscope.saved") || "[]")));

  const debouncedQuery = useDebouncedValue(query, 250);

  useEffect(() => {
    let ignore = false;

    async function fetchModels() {
      try {
        setLoading(true);
        setError("");
        const data = await cachedFetch(
          "openrouter-models",
          async () => {
            const response = await fetch("/openrouter/api/frontend/models");
            if (!response.ok) throw new Error(`OpenRouter returned ${response.status}`);
            const payload = await response.json();
            return Array.isArray(payload.data) ? payload.data : [];
          },
          5 * 60 * 1000
        );
        if (!ignore) setModels(data);
      } catch (err) {
        if (!ignore) setError(err.message || "Could not load models.");
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    fetchModels();
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    localStorage.setItem("modelscope.saved", JSON.stringify([...saved]));
  }, [saved]);

  const activeSlug = provider && modelId ? `${provider}/${modelId}` : "";
  const activeModel = useMemo(() => models.find((model) => model.slug === activeSlug), [activeSlug, models]);

  const providers = useMemo(() => {
    const unique = new Set(models.map(getProvider).filter(Boolean));
    return ["All", ...Array.from(unique).sort((a, b) => a.localeCompare(b))];
  }, [models]);

  const filteredModels = useMemo(() => {
    const normalizedQuery = debouncedQuery.trim().toLowerCase();
    const filtered = models.filter((model) => {
      const haystack = [
        model.slug,
        model.name,
        model.short_name,
        model.description,
        getProvider(model),
        ...(model.input_modalities || []),
        ...(model.output_modalities || []),
      ].join(" ").toLowerCase();

      const matchesSearch = !normalizedQuery || haystack.includes(normalizedQuery);
      const matchesCategory =
        category === "All" ||
        (category === "Large Language Models" && getType(model) === "LLM") ||
        (category === "Vision Models" && (model.input_modalities || []).includes("image")) ||
        (category === "Audio Generation" && (model.input_modalities || []).includes("audio")) ||
        (category === "Embeddings" && model.slug.includes("embedding")) ||
        (category === "Reasoning" && (model.supports_reasoning || model.endpoint?.supports_reasoning)) ||
        (category === "Free" && model.endpoint?.is_free) ||
        (category === "Open Weights" && getLicense(model) === "Open Weights");
      const matchesProvider = selectedProvider === "All" || getProvider(model) === selectedProvider;

      return matchesSearch && matchesCategory && matchesProvider;
    });

    return filtered.sort((a, b) => {
      if (sortBy === "newest") return new Date(b.updated_at || 0) - new Date(a.updated_at || 0);
      if (sortBy === "context") return (parseFloat(getParameterEstimate(b)) || 0) - (parseFloat(getParameterEstimate(a)) || 0);
      if (sortBy === "price-low") return (getInputPrice(a) ?? Infinity) - (getInputPrice(b) ?? Infinity);
      if (sortBy === "name") return cleanModelName(a).localeCompare(cleanModelName(b));
      return (b.context_length || 0) - (a.context_length || 0);
    });
  }, [models, debouncedQuery, category, selectedProvider, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredModels.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageModels = filteredModels.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function toggleSaved(slug) {
    setSaved((current) => {
      const next = new Set(current);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  }

  if (activeSlug) {
    return (
      <ModelDetail
        model={activeModel}
        loading={loading}
        error={error}
        isSaved={activeModel ? saved.has(activeModel.slug) : false}
        onBack={() => navigate("/models")}
        onToggleSaved={toggleSaved}
      />
    );
  }

  return (
    <main className="min-h-screen flex-grow px-4 py-6 text-[#26251e] sm:px-6 sm:py-8 md:px-16">
      <section className="mx-auto max-w-[1400px]">
        <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:gap-6">
          <div>
          <h1 className="mb-2 text-3xl font-normal tracking-tight text-[#26251e] sm:text-4xl md:text-5xl">Explore Models</h1>
          <p className="max-w-2xl text-sm leading-6 text-[#5a5852] sm:text-base sm:leading-7">
            Discover, compare, and integrate the world's leading open-weight and proprietary AI models.
          </p>
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-[#e6e5e0] bg-white p-3 sm:p-4 md:flex-row md:items-center md:justify-between">
            <label className="relative w-full flex-shrink-0 md:w-96">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[#807d72]">search</span>
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg bg-white py-2 pl-10 pr-4 text-sm text-[#26251e] outline-none placeholder:text-[#807d72] focus:border focus:border-[#f54e00] sm:pl-14 sm:text-base border border-[#e6e5e0]"
                placeholder="Search by name, provider, or capability..."
              />
            </label>

            <div className="flex w-full flex-wrap items-center gap-2 sm:gap-3 md:w-auto md:gap-4">
              <select value={category} onChange={(event) => {
                setCategory(event.target.value);
                setPage(1);
              }} className="flex-1 min-w-0 rounded-lg border border-[#e6e5e0] bg-white py-2 pl-3 pr-8 text-sm text-[#26251e] outline-none focus:border focus:border-[#f54e00] sm:pl-4 sm:pr-10 sm:text-base">
                {categoryOptions.map((option) => <option key={option} value={option}>{option === "All" ? "Category" : option}</option>)}
              </select>
              <select value={selectedProvider} onChange={(event) => {
                setSelectedProvider(event.target.value);
                setPage(1);
              }} className="flex-1 min-w-0 rounded-lg border border-[#e6e5e0] bg-white py-2 pl-3 pr-8 text-sm text-[#26251e] outline-none focus:border focus:border-[#f54e00] sm:pl-4 sm:pr-10 sm:text-base">
                {providers.map((option) => <option key={option} value={option}>{option === "All" ? "Provider" : option}</option>)}
              </select>
              <select value={sortBy} onChange={(event) => {
                setSortBy(event.target.value);
                setPage(1);
              }} className="flex-1 min-w-0 rounded-lg border border-[#e6e5e0] bg-white py-2 pl-3 pr-8 text-sm text-[#26251e] outline-none focus:border focus:border-[#f54e00] sm:pl-4 sm:pr-10 sm:text-base">
                {sortOptions.map((option) => (
                  <option key={option.value} value={option.value}>Sort: {option.label}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {error && <div className="mb-6 border border-[#cf2d56] bg-[#fef2f4] p-3 text-sm text-[#cf2d56] sm:p-4 rounded-lg">{error}</div>}

        {loading ? (
          <CardSkeleton />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 pb-8 sm:gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {pageModels.map((model) => (
                <ModelCard key={model.slug} model={model} isSaved={saved.has(model.slug)} onToggleSaved={toggleSaved} />
              ))}
            </div>

            {!pageModels.length && (
              <div className="rounded-xl border border-[#e6e5e0] bg-white p-8 text-center text-sm text-[#5a5852] sm:p-10">
                No models match the current filters.
              </div>
            )}

            <Pagination page={currentPage} totalPages={totalPages} onPageChange={setPage} />
          </>
        )}
      </section>
    </main>
  );
}

function ModelCard({ model, isSaved, onToggleSaved }) {
  return (
    <article className="group relative flex h-full min-h-[260px] cursor-pointer flex-col overflow-hidden rounded-xl border border-[#e6e5e0] bg-white p-4 transition-all duration-200 hover:border-[#cfcdc4] sm:min-h-[300px] sm:p-6">
      <div className="absolute left-0 top-0 h-1 w-full bg-[#e6e5e0] transition-colors duration-200 group-hover:bg-[#26251e]" />
      <div>
        <div className="mb-3 mt-1 flex items-start justify-between gap-3 sm:mb-4 sm:mt-2 sm:gap-4">
          <span className="rounded-lg bg-[#e6e5e0] px-2 py-1 text-[10px] font-semibold text-[#5a5852] sm:text-xs">{getProvider(model)}</span>
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggleSaved(model.slug); }}
            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-all duration-200 ${
              isSaved ? "ink-surface" : "bg-transparent text-[#807d72] hover:bg-[#fafaf7] hover:text-[#26251e]"
            }`}
            aria-label={isSaved ? "Remove saved model" : "Save model"}
          >
            <span className="material-symbols-outlined text-lg" style={{ fontVariationSettings: isSaved ? "'FILL' 1" : "'FILL' 0" }}>bookmark</span>
          </button>
        </div>

        <Link to={getDetailPath(model)} className="block">
          <h2 className="mb-1 line-clamp-2 min-h-[48px] text-lg font-sans font-normal tracking-tight leading-tight text-[#26251e] transition-colors group-hover:text-[#f54e00] sm:min-h-[64px] sm:text-2xl">{cleanModelName(model)}</h2>
          <p className="mb-4 text-sm text-[#5a5852] sm:mb-6 sm:text-base">{getType(model)} · {getLicense(model)}</p>
        </Link>
      </div>

      <Link to={getDetailPath(model)} className="mt-auto block">
        <div className="mb-4 grid grid-cols-2 gap-3 border-t border-[#efeee8] pt-3 sm:mb-6 sm:gap-4 sm:pt-4">
          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#807d72] sm:text-xs">Parameters</p>
            <p className="text-xs font-semibold text-[#26251e] sm:text-sm">{getParameterEstimate(model)}</p>
          </div>
          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#807d72] sm:text-xs">Context Window</p>
            <p className="text-xs font-semibold text-[#26251e] sm:text-sm">{formatTokens(model.context_length)}</p>
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-[#efeee8] pt-3 sm:pt-4">
          <span className="rounded-lg bg-[#e6e5e0] px-2 py-1 text-xs font-semibold text-[#26251e] sm:text-sm">{formatMoney(getInputPrice(model))} / 1M</span>
          <span className="material-symbols-outlined text-[#807d72] transition-colors group-hover:text-[#26251e] text-base sm:text-lg">arrow_forward</span>
        </div>
      </Link>
    </article>
  );
}

function Pagination({ page, totalPages, onPageChange }) {
  const visiblePages = Array.from({ length: Math.min(totalPages, 3) }, (_, index) => index + 1);

  return (
    <nav className="mt-8 flex items-center justify-center gap-2 text-[#5a5852]">
      <button type="button" onClick={() => onPageChange(Math.max(1, page - 1))} disabled={page === 1} className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#cfcdc4] transition-colors hover:bg-[#e6e5e0] disabled:opacity-40"><span className="material-symbols-outlined text-sm">chevron_left</span></button>
      {visiblePages.map((item) => (
        <button type="button" key={item} onClick={() => onPageChange(item)} className={`flex h-9 w-9 items-center justify-center rounded-lg border border-[#cfcdc4] text-sm font-semibold transition-colors hover:bg-[#e6e5e0] ${page === item ? "active-page" : ""}`}>{item}</button>
      ))}
      {totalPages > 4 && <span className="px-2 text-[#5a5852]">...</span>}
      {totalPages > 3 && (
        <button type="button" onClick={() => onPageChange(totalPages)} className={`flex h-9 min-w-9 items-center justify-center rounded-lg border border-[#cfcdc4] px-2 text-sm font-semibold transition-colors hover:bg-[#e6e5e0] ${page === totalPages ? "active-page" : ""}`}>{totalPages}</button>
      )}
      <button type="button" onClick={() => onPageChange(Math.min(totalPages, page + 1))} disabled={page === totalPages} className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#cfcdc4] transition-colors hover:bg-[#e6e5e0] disabled:opacity-40"><span className="material-symbols-outlined text-sm">chevron_right</span></button>
    </nav>
  );
}

function CardSkeleton() {
  return (
    <div className="grid gap-4 sm:gap-7 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 8 }).map((_, index) => (
        <div key={index} className="h-[280px] border border-[#e6e5e0] bg-white p-5 sm:h-[325px] sm:p-8 rounded-xl">
          <div className="skeleton h-7 w-20 sm:h-9 sm:w-24" />
          <div className="skeleton mt-8 h-8 w-4/5 sm:mt-10 sm:h-10" />
          <div className="skeleton mt-3 h-5 w-2/3 sm:mt-4 sm:h-6" />
          <div className="skeleton mt-10 h-16 w-full sm:mt-14 sm:h-20" />
          <div className="skeleton mt-6 h-7 w-24 sm:mt-8 sm:h-8 sm:w-28" />
        </div>
      ))}
    </div>
  );
}

function ModelDetail({ model, loading, error, isSaved, onBack, onToggleSaved }) {
  if (loading) {
    return (
      <main className="min-h-screen px-5 py-12 md:px-10 lg:px-16">
        <div className="mx-auto max-w-[1500px]">
          <div className="skeleton h-12 w-1/2" />
          <div className="skeleton mt-8 h-40 w-full" />
        </div>
      </main>
    );
  }

  if (error || !model) {
    return (
      <main className="min-h-screen px-5 py-16 md:px-10 lg:px-16">
        <div className="mx-auto max-w-[900px] border border-[#e6e5e0] p-8 rounded-xl">
          <h1 className="text-3xl font-sans font-normal tracking-tight">Model not found</h1>
          <p className="mt-3 text-[#5a5852]">{error || "This model is not available in the current OpenRouter catalog."}</p>
          <button type="button" onClick={onBack} className="mt-6 rounded-lg ink-surface px-6 py-3 text-sm font-medium">Back to models</button>
        </div>
      </main>
    );
  }

  const provider = getProvider(model);
  const inputPrice = getInputPrice(model);
  const outputPrice = getOutputPrice(model);
  const endpoint = model.endpoint || {};
  const caps = [
    {
      title: "Context Capacity",
      detail: `Supports up to ${formatTokens(model.context_length)} tokens in model metadata and ${formatTokens(endpoint.context_length)} tokens on the selected endpoint.`,
    },
    {
      title: "Modal Input",
      detail: `Accepts ${(model.input_modalities || ["text"]).join(", ")} input and returns ${(model.output_modalities || ["text"]).join(", ")} output.`,
    },
    {
      title: "Operational Controls",
      detail: `${(endpoint.supported_parameters || []).slice(0, 8).join(", ") || "Standard chat parameters"} are exposed through this endpoint.`,
    },
  ];

  return (
    <main className="min-h-screen px-4 py-8 text-[#26251e] sm:px-6 sm:py-12 md:px-10 lg:px-16">
      <section className="mx-auto max-w-[1500px]">
        <button type="button" onClick={onBack} className="mb-6 text-xs font-semibold text-[#5a5852] sm:mb-8 sm:text-sm hover:text-[#26251e] transition-colors">← Back to models</button>

        <div className="flex flex-col gap-6 border-b border-[#efeee8] pb-6 sm:gap-8 sm:pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex items-center gap-3 sm:gap-4">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#e6e5e0] text-xs font-semibold text-[#5a5852] sm:h-10 sm:w-10 sm:text-sm">{initials(provider)}</span>
              <span className="text-lg sm:text-xl">{provider}</span>
            </div>
            <h1 className="mt-3 max-w-4xl text-3xl font-sans font-normal tracking-tight leading-tight sm:mt-4 sm:text-5xl md:text-6xl">{cleanModelName(model)}</h1>
            <p className="mt-4 max-w-4xl text-base leading-7 text-[#5a5852] sm:mt-6 sm:text-xl sm:leading-8">{model.description?.split("\n")[0] || "Model metadata from OpenRouter."}</p>
            <div className="mt-5 flex flex-wrap gap-2 sm:mt-7 sm:gap-3">
              {(model.input_modalities || ["text"]).map((item) => (
                <span key={item} className="rounded-full bg-[#e6e5e0] px-3 py-1.5 text-xs font-semibold capitalize sm:px-4 sm:py-2 sm:text-sm">{item}</span>
              ))}
              {(model.supports_reasoning || endpoint.supports_reasoning) && <span className="rounded-full bg-[#e6e5e0] px-3 py-1.5 text-xs font-semibold sm:px-4 sm:py-2 sm:text-sm">Reasoning</span>}
            </div>
          </div>
          <div className="flex gap-3 sm:gap-4">
            <button type="button" onClick={() => onToggleSaved(model.slug)} className={`rounded-lg px-6 py-3 text-base font-medium transition-all sm:px-8 sm:py-4 sm:text-lg ${isSaved ? "ink-surface" : "border border-[#e6e5e0] bg-white text-[#26251e]"}`}>{isSaved ? "Saved" : "Save"}</button>
            <a href={`https://openrouter.ai/${model.slug}`} target="_blank" rel="noreferrer" className="rounded-lg ink-surface px-6 py-3 text-base font-medium sm:px-8 sm:py-4 sm:text-lg">Try Model</a>
          </div>
        </div>

        <div className="mt-10 grid gap-6 sm:mt-14 sm:gap-7 md:grid-cols-2 xl:grid-cols-4">
          <Stat label="Context Window" value={formatTokens(model.context_length)} suffix="tokens" />
          <Stat label="Max Output" value={formatTokens(endpoint.max_completion_tokens)} suffix="tokens" />
          <Stat label="Updated" value={model.updated_at ? new Date(model.updated_at).toLocaleDateString(undefined, { month: "short", year: "2-digit" }) : "N/A"} />
          <Stat label="License" value={getLicense(model)} />
        </div>

        <div className="mt-10 grid gap-6 sm:mt-14 sm:gap-8 lg:grid-cols-[2fr_1fr]">
          <div className="space-y-8">
            <section className="rounded-xl border border-[#e6e5e0] p-5 sm:p-8">
              <h2 className="text-2xl font-sans font-normal tracking-tight sm:text-3xl">Capability Profile</h2>
              <p className="mt-2 max-w-3xl text-base leading-6 text-[#5a5852] sm:mt-3 sm:text-lg sm:leading-7">Practical model limits and endpoint traits normalized from OpenRouter metadata.</p>
              <div className="mt-5 space-y-6 sm:mt-8 sm:space-y-8">
                <Capability label="Context Window" value={model.context_length || 0} max={1_000_000} display={formatTokens(model.context_length)} />
                <Capability label="Max Output" value={endpoint.max_completion_tokens || 0} max={512_000} display={formatTokens(endpoint.max_completion_tokens)} />
                <Capability label="Supported Parameters" value={(endpoint.supported_parameters || []).length} max={12} display={`${(endpoint.supported_parameters || []).length}`} />
              </div>
            </section>

            <section className="rounded-xl border border-[#e6e5e0] p-5 sm:p-8">
              <h2 className="text-2xl font-sans font-normal tracking-tight sm:text-3xl">Core Capabilities</h2>
              <div className="mt-6 divide-y divide-[#efeee8]">
                {caps.map((cap) => (
                  <div key={cap.title} className="flex gap-5 py-5">
                    <span className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-[#1f8a65] text-[#1f8a65]">✓</span>
                    <div>
                      <h3 className="text-2xl font-sans font-normal tracking-tight">{cap.title}</h3>
                      <p className="mt-2 text-lg leading-7 text-[#5a5852]">{cap.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="space-y-7">
            <section className="rounded-xl border border-[#e6e5e0] border-t-4 border-t-[#26251e] p-5 sm:p-7">
              <h2 className="text-2xl font-sans font-normal tracking-tight sm:text-3xl">API Pricing</h2>
              <p className="mt-3 text-lg text-[#5a5852]">Per 1 Million Tokens</p>
              <div className="my-6 border-t border-[#efeee8]" />
              <div className="space-y-5 text-lg">
                <div className="flex justify-between gap-5"><span>Input</span><span className="font-sans">{formatMoney(inputPrice)}</span></div>
                <div className="flex justify-between gap-5"><span>Output</span><span className="font-sans">{formatMoney(outputPrice)}</span></div>
              </div>
              <a href={`https://openrouter.ai/${model.slug}/pricing`} target="_blank" rel="noreferrer" className="mt-8 block rounded-lg bg-[#fafaf7] py-4 text-center text-lg hover:bg-[#e6e5e0] transition-colors">View Full Pricing Tier</a>
            </section>

            <section className="rounded-xl border border-[#26251e] ink-surface p-5 sm:p-7">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wider">Quick Start (Curl)</h2>
                <span className="text-xl">▣</span>
              </div>
              <pre className="mt-7 overflow-x-auto whitespace-pre-wrap text-sm leading-6 font-mono">
{`curl https://openrouter.ai/api/v1/chat/completions \\
  -H "Authorization: Bearer $OPENROUTER_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${model.slug}",
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'`}
              </pre>
            </section>
          </aside>
        </div>
      </section>
    </main>
  );
}

function Stat({ label, value, suffix }) {
  return (
    <div className="rounded-xl border border-[#e6e5e0] p-5 sm:p-8">
      <p className="text-[10px] font-semibold uppercase tracking-wider sm:text-sm text-[#807d72]">{label}</p>
      <p className="mt-1 text-2xl font-semibold sm:mt-2 sm:text-4xl">{value} {suffix && <span className="text-sm font-normal text-[#5a5852] sm:text-lg">{suffix}</span>}</p>
    </div>
  );
}

function Capability({ label, value, max, display }) {
  const width = Math.max(4, Math.min(100, (value / max) * 100));

  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-sm font-semibold uppercase text-[#5a5852]">
        <span>{label}</span>
        <span>{display}</span>
      </div>
      <div className="h-8 bg-[#fafaf7] rounded-lg overflow-hidden">
        <div className="h-full bg-[#26251e] rounded-lg" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

export default Models;
