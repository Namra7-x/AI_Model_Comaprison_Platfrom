import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";

const SAVED_KEY = "modelscope.saved";

function getSaved() {
  try {
    return new Set(JSON.parse(localStorage.getItem(SAVED_KEY) || "[]"));
  } catch {
    return new Set();
  }
}

function setSaved(slugs) {
  localStorage.setItem(SAVED_KEY, JSON.stringify([...slugs]));
}

function ModelCard({ slug, onRemove }) {
  return (
    <div className="group relative flex h-full min-h-[140px] flex-col overflow-hidden rounded-xl border border-[#e6e5e0] bg-white p-5 transition-all duration-200 hover:border-[#cfcdc4] fade-in">
      <div className="absolute left-0 top-0 h-1 w-full bg-[#e6e5e0] transition-colors duration-200 group-hover:bg-[#26251e]" />
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#e6e5e0] flex items-center justify-center text-xs font-semibold text-[#5a5852] shrink-0">
            {slug.split("/")[0]?.[0]?.toUpperCase() || "?"}
          </div>
          <div className="min-w-0">
            <h3 className="font-medium text-[#26251e] text-base truncate">{slug.split("/")[1] || slug}</h3>
            <p className="text-xs text-[#5a5852]">{slug.split("/")[0]}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onRemove(slug)}
          className="text-[#807d72] hover:text-[#cf2d56] transition-colors shrink-0"
          aria-label="Remove from favourites"
        >
          <span className="material-symbols-outlined text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>bookmark</span>
        </button>
      </div>
      <div className="mt-auto flex items-center justify-between pt-3 border-t border-[#efeee8]">
        <span className="text-xs text-[#5a5852] truncate max-w-[200px]">{slug}</span>
        <Link
          to={`/models/${encodeURIComponent(slug.split("/")[0])}/${encodeURIComponent(slug.split("/")[1] || slug.split("/")[0])}`}
          className="text-xs font-semibold text-[#26251e] hover:underline flex items-center gap-1"
        >
          View <span className="material-symbols-outlined text-sm">arrow_forward</span>
        </Link>
      </div>
    </div>
  );
}

export default function Favourites() {
  const [saved, setSavedState] = useState(getSaved);

  useEffect(() => {
    const handler = () => setSavedState(getSaved());
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  const slugs = useMemo(() => [...saved].sort(), [saved]);

  function handleRemove(slug) {
    setSavedState((prev) => {
      const next = new Set(prev);
      next.delete(slug);
      setSaved(next);
      return next;
    });
  }

  function handleClear() {
    setSaved(new Set());
    setSavedState(new Set());
  }

  return (
    <main className="flex-grow w-full max-w-[1400px] mx-auto px-4 sm:px-6 md:px-16 py-10">
      <div className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
        <div>
          <div className="inline-block px-2.5 py-1 mb-4 rounded-full bg-[#e6e5e0] text-[#26251e] text-xs font-semibold uppercase tracking-wider">
            Your Collection
          </div>
          <h1 className="text-4xl font-sans font-normal tracking-tight text-[#26251e] mb-3 md:text-5xl">Favourites</h1>
          <p className="text-lg text-[#5a5852]">
            {slugs.length > 0
              ? `You have ${slugs.length} saved model${slugs.length !== 1 ? "s" : ""}.`
              : "Save models from the Models page to see them here."}
          </p>
        </div>
        {slugs.length > 0 && (
          <button
            onClick={handleClear}
            className="h-9 px-3 border border-[#e6e5e0] text-[#5a5852] bg-transparent rounded-lg hover:bg-[#fef2f4] hover:text-[#cf2d56] hover:border-[#cf2d56] transition-colors text-xs font-semibold uppercase flex items-center gap-2"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>delete</span>
            Clear All
          </button>
        )}
      </div>

      {slugs.length === 0 ? (
        <div className="rounded-xl border border-[#e6e5e0] bg-white p-16 text-center">
          <span className="material-symbols-outlined text-5xl text-[#e6e5e0] mb-4 block">bookmark_border</span>
          <h2 className="text-xl font-sans font-normal tracking-tight text-[#26251e] mb-2">No saved models yet</h2>
          <p className="text-[#5a5852] mb-6">Click the bookmark icon on any model card to save it here.</p>
          <Link
            to="/models"
            className="inline-flex items-center gap-2 h-10 px-5 primary-btn rounded-lg text-sm font-medium hover:bg-[#d04200] transition-colors"
          >
            Browse Models <span className="material-symbols-outlined text-sm">arrow_forward</span>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {slugs.map((slug) => (
            <ModelCard key={slug} slug={slug} onRemove={handleRemove} />
          ))}
        </div>
      )}
    </main>
  );
}
