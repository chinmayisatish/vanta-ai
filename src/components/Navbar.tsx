import React, { useState } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import { Menu, X, Settings2 } from "lucide-react";
import { VantaLogo } from "./VantaLogo";

interface NavbarProps {
  onOpenProfile: () => void;
}

const NAV_ITEMS = [
  { label: "Home", to: "/" },
  { label: "Practice", to: "/setup" },
  { label: "Review", to: "/review" },
  { label: "Progress", to: "/progress" },
];

export const Navbar: React.FC<NavbarProps> = ({ onOpenProfile }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const isPracticeActive =
    location.pathname === "/setup" || location.pathname === "/call";

  return (
    <header className="sticky top-0 z-40 border-b border-[#34252B] bg-[#09090B]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
        {/* Zone 1: Brand wordmark */}
        <Link
          to="/"
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D3F] rounded-lg"
          aria-label="VANTA Home"
        >
          <VantaLogo size="md" />
        </Link>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              item.to === "/setup"
                ? isPracticeActive
                : location.pathname === item.to;

            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={`relative py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D3F] rounded ${
                  active
                    ? "text-[#E11D3F]"
                    : "text-[#B8AEB2] hover:text-white"
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#E11D3F]"
                  />
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Zone 3: Profile/Settings & Primary CTA */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Profile and Integration Settings"
            title="Profile & Settings"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#34252B] bg-[#181316] text-[#B8AEB2] transition-colors hover:border-[#B5122B] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D3F]"
          >
            <Settings2 className="h-4 w-4" />
          </button>

          <Link
            to="/setup"
            className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#B5122B] px-4 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#E11D3F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D3F]"
          >
            Start Practicing
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            className="inline-flex md:hidden h-10 w-10 items-center justify-center rounded-lg border border-[#34252B] bg-[#181316] text-[#B8AEB2] hover:text-white"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#34252B] bg-[#110D10] px-4 py-4">
          <nav className="flex flex-col gap-2" aria-label="Mobile navigation">
            {NAV_ITEMS.map((item) => {
              const active =
                item.to === "/setup"
                  ? isPracticeActive
                  : location.pathname === item.to;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-[#650D20]/30 text-[#E11D3F] border border-[#B5122B]/50"
                      : "text-[#B8AEB2] hover:bg-[#181316] hover:text-white"
                  }`}
                >
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
            <Link
              to="/setup"
              onClick={() => setMobileOpen(false)}
              className="mt-2 inline-flex items-center justify-center rounded-lg bg-[#B5122B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#E11D3F]"
            >
              Start Practicing
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
};
