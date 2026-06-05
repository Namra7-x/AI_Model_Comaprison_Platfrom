import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router";

const NAV_ITEMS = [
  { to: "/", label: "Home" },
  { to: "/models", label: "Models" },
  { to: "/compare", label: "Compare" },
  { to: "/leaderboard", label: "Leaderboards" },
  { to: "/favourites", label: "Favourites" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b border-[#e6e5e0] bg-[#f7f7f4]">
        <div className="mx-auto flex h-[72px] w-full max-w-[1400px] items-center justify-between px-4 sm:px-6 md:px-16">
          <Link to="/" className="inline-flex items-center gap-2 rounded-full primary-btn px-3 py-1.5">
            <span className="text-sm font-semibold tracking-tight">ModelScope</span>
          </Link>

          <nav className="hidden items-center gap-2 md:flex">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  `h-9 inline-flex items-center rounded-full px-3 text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? "active-nav"
                      : "text-[#5a5852] hover:bg-[#e6e5e0] hover:text-[#26251e]"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              aria-label="Account"
              className="hidden h-9 w-9 items-center justify-center rounded-lg bg-[#e6e5e0] text-[#26251e] transition-colors hover:bg-[#cfcdc4] md:inline-flex"
            >
              <span className="material-symbols-outlined text-lg">account_circle</span>
            </button>

            <button
              type="button"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              className="relative z-[60] flex h-9 w-9 items-center justify-center md:hidden"
            >
              <span className="sr-only">Toggle menu</span>
              <div className="flex flex-col items-center justify-center gap-[5px]">
                <span
                  className="block h-[2px] w-5 bg-[#26251e] rounded-full transition-all duration-300 ease-in-out"
                  style={{
                    transform: open ? "translateY(7px) rotate(45deg)" : "none",
                  }}
                />
                <span
                  className="block h-[2px] w-5 bg-[#26251e] rounded-full transition-all duration-300 ease-in-out"
                  style={{
                    opacity: open ? 0 : 1,
                    transform: open ? "scaleX(0)" : "scaleX(1)",
                  }}
                />
                <span
                  className="block h-[2px] w-5 bg-[#26251e] rounded-full transition-all duration-300 ease-in-out"
                  style={{
                    transform: open ? "translateY(-7px) rotate(-45deg)" : "none",
                  }}
                />
              </div>
            </button>
          </div>
        </div>
      </header>

      {/* Overlay */}
      <div
        className="fixed inset-0 z-[55] bg-[#26251e]/30 backdrop-blur-sm transition-opacity duration-300 md:hidden"
        style={{
          opacity: open ? 1 : 0,
          pointerEvents: open ? "auto" : "none",
        }}
        onClick={() => setOpen(false)}
        aria-hidden
      />

      {/* Drawer */}
      <nav
        className="fixed top-0 right-0 z-[56] flex h-full w-72 flex-col bg-white transition-transform duration-300 ease-in-out md:hidden"
        style={{
          transform: open ? "translateX(0)" : "translateX(100%)",
        }}
      >
        <div className="flex h-[72px] items-center border-b border-[#e6e5e0] px-6">
          <span className="text-base font-semibold text-[#26251e]">Navigation</span>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-6">
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item, i) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? "active-nav"
                      : "text-[#5a5852] hover:bg-[#e6e5e0] hover:text-[#26251e]"
                  }`
                }
                style={{
                  transitionDelay: open ? `${i * 40}ms` : "0ms",
                  opacity: open ? 1 : 0,
                  transform: open ? "translateX(0)" : "translateX(16px)",
                }}
              >
                <span className="material-symbols-outlined text-xl">
                  {item.to === "/" ? "home" : item.to === "/models" ? "smart_toy" : item.to === "/compare" ? "compare" : item.to === "/leaderboard" ? "leaderboard" : "bookmark"}
                </span>
                {item.label}
              </NavLink>
            ))}
          </div>

          <div className="my-6 border-t border-[#e6e5e0]" />

          <button
            type="button"
            className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-[#5a5852] hover:bg-[#e6e5e0] hover:text-[#26251e] transition-colors"
          >
            <span className="material-symbols-outlined text-xl">account_circle</span>
            Account
          </button>
        </div>

        <div className="border-t border-[#e6e5e0] px-6 py-4">
          <p className="text-xs text-[#807d72]">ModelScope AI</p>
        </div>
      </nav>
    </>
  );
}
