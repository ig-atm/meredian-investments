"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";

interface LandingNavbarProps {
  isAuthenticated: boolean;
  portalHref: string;
}

const NAV_LINKS = [
  { href: "#packages", label: "Packages" },
  { href: "#how-it-works", label: "How It Works" },
  { href: "#calculator", label: "Calculator" },
  { href: "#security", label: "Security" },
] as const;

export function LandingNavbar({
  isAuthenticated,
  portalHref,
}: LandingNavbarProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-zinc-800 bg-zinc-950/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        {/* Left: Minimalist Geometric Vector Logo + Brand Name */}
        <Link
          href="/"
          className="group flex items-center gap-2.5 text-zinc-50 transition-opacity hover:opacity-85"
        >
          <span className="flex size-9 items-center justify-center rounded-xl border border-zinc-800 bg-[#0A0A0A]">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="size-5"
              aria-hidden="true"
            >
              <path
                d="M4 17L9.5 7L14 13.5L20 5"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M15.5 5H20V9.5"
                stroke="#A1A1AA"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="text-base font-semibold tracking-tight text-zinc-50">
            Meridian{" "}
            <span className="font-serif font-normal italic text-zinc-300">
              Capital
            </span>
          </span>
        </Link>

        {/* Center: Clean Navigation Links */}
        <nav className="hidden items-center gap-7 text-sm font-medium text-zinc-400 md:flex">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="transition-colors hover:text-zinc-50"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Right: Investor Login + Solid White Primary CTA */}
        <div className="hidden items-center gap-4 md:flex">
          {isAuthenticated ? (
            <Link
              href={portalHref}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-black transition-colors hover:bg-zinc-200"
            >
              Open Dashboard
              <ArrowRight className="size-4" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm font-medium text-zinc-400 transition-colors hover:text-zinc-50"
              >
                Investor Login
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-black transition-colors hover:bg-zinc-200"
              >
                Start Investing
                <ArrowRight className="size-4" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Menu Trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="inline-flex size-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-200 md:hidden"
        >
          {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
        </button>
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileOpen && (
        <div className="border-t border-zinc-800 bg-zinc-950/95 px-4 py-4 backdrop-blur-xl md:hidden">
          <div className="flex flex-col gap-3">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-2 py-1.5 text-sm font-medium text-zinc-300 hover:bg-zinc-900 hover:text-zinc-50"
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-zinc-800 pt-3">
              {isAuthenticated ? (
                <Link
                  href={portalHref}
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-black hover:bg-zinc-200"
                >
                  Open Dashboard
                  <ArrowRight className="size-4" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg border border-zinc-800 bg-transparent px-4 py-2 text-center text-sm font-medium text-zinc-100 hover:bg-zinc-900"
                  >
                    Investor Login
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-black hover:bg-zinc-200"
                  >
                    Start Investing
                    <ArrowRight className="size-4" />
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
